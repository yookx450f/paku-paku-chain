import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import express from 'express'
import request from 'supertest'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { resolveBoard, FAMILY_BOARD, PUBLIC_BOARD } from '../host-routing'
import { submitRankingEntry, getRankingList, type RankingEntry } from '../../logic/ranking'

// テスト用の一時ディレクトリにデータファイルを作る
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ranking-test-'))
const FAMILY_FILE = path.join(tmpDir, 'ranking.json')
const PUBLIC_FILE = path.join(tmpDir, 'ranking-public.json')

const DATA_FILES: Record<string, string> = {
  [FAMILY_BOARD]: FAMILY_FILE,
  [PUBLIC_BOARD]: PUBLIC_FILE,
}

function resolveDataFile(host: string | undefined): string | null {
  const board = resolveBoard(host)
  if (board === null) return null
  return DATA_FILES[board]
}

function loadEntries(dataFile: string): RankingEntry[] {
  try {
    if (fs.existsSync(dataFile)) {
      return JSON.parse(fs.readFileSync(dataFile, 'utf-8'))
    }
  } catch {
    // ignore
  }
  return []
}

function saveEntries(dataFile: string, entries: RankingEntry[]): void {
  fs.writeFileSync(dataFile, JSON.stringify(entries, null, 2), 'utf-8')
}

// テスト用のExpressアプリを作る
function createTestApp() {
  const app = express()
  app.use(express.json())

  app.post('/api/ranking/submit', (req, res) => {
    const dataFile = resolveDataFile(req.get('host'))
    if (dataFile === null) {
      res.status(400).json({ success: false, message: 'このホスト名ではランキングを使えません' })
      return
    }
    const request = req.body
    const entries = loadEntries(dataFile)
    const result = submitRankingEntry(entries, request)
    if (result.success) {
      saveEntries(dataFile, result.entries)
      res.json({ success: true, updated: result.updated, personalBest: result.personalBest })
    } else {
      res.status(400).json({ success: false, message: result.message })
    }
  })

  app.get('/api/ranking/list', (req, res) => {
    const dataFile = resolveDataFile(req.get('host'))
    if (dataFile === null) {
      res.status(400).json({ success: false, message: 'このホスト名ではランキングを使えません' })
      return
    }
    const entries = loadEntries(dataFile)
    const list = getRankingList(entries)
    res.json({ entries: list })
  })

  return app
}

describe('ランキングAPI：ホスト名による振り分け', () => {
  let app: express.Express

  beforeAll(() => {
    app = createTestApp()
    // テスト用の初期データ
    saveEntries(FAMILY_FILE, [
      { name: '家族テスト', score: 1000, goldenCount: 1, level: 2, timestamp: new Date().toISOString() },
    ])
    saveEntries(PUBLIC_FILE, [
      { name: '公開テスト', score: 2000, goldenCount: 2, level: 3, timestamp: new Date().toISOString() },
    ])
  })

  afterAll(() => {
    // 一時ディレクトリを削除
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('家族側（game.digicross.jp）に登録できる', async () => {
    const res = await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'game.digicross.jp')
      .send({ name: '新規家族', score: 500, goldenCount: 0, level: 1 })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
  })

  it('公開側（pakupaku.digicross.jp）に登録できる', async () => {
    const res = await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'pakupaku.digicross.jp')
      .send({ name: '新規公開', score: 600, goldenCount: 0, level: 1 })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
  })

  it('家族側の一覧に公開側の記録が混ざらない', async () => {
    const res = await request(app)
      .get('/api/ranking/list')
      .set('Host', 'game.digicross.jp')
    expect(res.status).toBe(200)
    const names = res.body.entries.map((e: RankingEntry) => e.name)
    expect(names).toContain('家族テスト')
    expect(names).not.toContain('公開テスト')
  })

  it('公開側の一覧に家族側の記録が混ざらない', async () => {
    const res = await request(app)
      .get('/api/ranking/list')
      .set('Host', 'pakupaku.digicross.jp')
    expect(res.status).toBe(200)
    const names = res.body.entries.map((e: RankingEntry) => e.name)
    expect(names).toContain('公開テスト')
    expect(names).not.toContain('家族テスト')
  })

  it('知らないホスト名では家族側に登録されない', async () => {
    const before = loadEntries(FAMILY_FILE)
    const res = await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'example.com')
      .send({ name: '不正登録', score: 9999, goldenCount: 0, level: 1 })
    expect(res.status).toBe(400)
    const after = loadEntries(FAMILY_FILE)
    expect(after.length).toBe(before.length)
    expect(after.map(e => e.name)).not.toContain('不正登録')
  })

  it('知らないホスト名では公開側に登録されない', async () => {
    const before = loadEntries(PUBLIC_FILE)
    const res = await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'example.com')
      .send({ name: '不正登録', score: 9999, goldenCount: 0, level: 1 })
    expect(res.status).toBe(400)
    const after = loadEntries(PUBLIC_FILE)
    expect(after.length).toBe(before.length)
    expect(after.map(e => e.name)).not.toContain('不正登録')
  })

  it('知らないホスト名では家族側の一覧が返らない', async () => {
    const res = await request(app)
      .get('/api/ranking/list')
      .set('Host', 'example.com')
    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
  })

  it('知らないホスト名では公開側の一覧が返らない', async () => {
    const res = await request(app)
      .get('/api/ranking/list')
      .set('Host', 'example.com')
    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
  })

  it('削除用の入口は存在しない（DELETE /api/ranking/test-entry は404）', async () => {
    // どのホスト名でも削除用の入口は存在しない
    const res1 = await request(app)
      .delete('/api/ranking/test-entry')
      .set('Host', 'game.digicross.jp')
      .send({ name: 'テスト太郎' })
    expect(res1.status).toBe(404)

    const res2 = await request(app)
      .delete('/api/ranking/test-entry')
      .set('Host', 'pakupaku.digicross.jp')
      .send({ name: 'テスト太郎' })
    expect(res2.status).toBe(404)

    const res3 = await request(app)
      .delete('/api/ranking/test-entry')
      .set('Host', 'localhost')
      .send({ name: 'テスト太郎' })
    expect(res3.status).toBe(404)

    const res4 = await request(app)
      .delete('/api/ranking/test-entry')
      .set('Host', '127.0.0.1')
      .send({ name: 'テスト太郎' })
    expect(res4.status).toBe(404)
  })
})
