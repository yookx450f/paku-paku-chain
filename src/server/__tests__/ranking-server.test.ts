import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import express from 'express'
import request from 'supertest'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { resolveBoard, FAMILY_BOARD, PUBLIC_BOARD } from '../host-routing'
import { submitRankingEntry, getRankingList, filterEntriesByMode, type RankingEntry } from '../../logic/ranking'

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
    // mode クエリで絞り込む（2026-12-31 追加）。指定なしは陸版
    const modeParam = req.query.mode
    const mode = typeof modeParam === 'string' ? (modeParam === 'sea' ? 'sea' : 'land') : 'land'
    const entries = filterEntriesByMode(loadEntries(dataFile), mode)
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

describe('ランキングAPI：モード（陸／海）の分離（2026-12-31 追加）', () => {
  const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'ranking-mode-test-'))
  const FILE = path.join(tmpDir2, 'ranking.json')

  function createTestApp() {
    const app = express()
    app.use(express.json())

    app.post('/api/ranking/submit', (req, res) => {
      const entries = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf-8')) : []
      const result = submitRankingEntry(entries, req.body)
      if (result.success) {
        fs.writeFileSync(FILE, JSON.stringify(result.entries, null, 2), 'utf-8')
        res.json({ success: true, updated: result.updated, personalBest: result.personalBest })
      } else {
        res.status(400).json({ success: false, message: result.message })
      }
    })

    app.get('/api/ranking/list', (req, res) => {
      const entries = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf-8')) : []
      const modeParam = req.query.mode
      const mode = typeof modeParam === 'string' ? (modeParam === 'sea' ? 'sea' : 'land') : 'land'
      const list = getRankingList(filterEntriesByMode(entries, mode))
      res.json({ entries: list })
    })

    return app
  }

  let app: express.Express

  beforeAll(() => {
    app = createTestApp()
    // 既存形式（mode の項目なし）の陸版テスト記録
    fs.writeFileSync(
      FILE,
      JSON.stringify([
        { name: '既存陆', score: 5000, goldenCount: 1, level: 2, timestamp: '2026-12-13T00:00:00Z' },
      ]),
      'utf-8',
    )
  })

  afterAll(() => {
    fs.rmSync(tmpDir2, { recursive: true, force: true })
  })

  it('mode 指定なしの一覧は陸版として既存記録をそのまま返す', async () => {
    const res = await request(app).get('/api/ranking/list').set('Host', 'localhost')
    expect(res.status).toBe(200)
    expect(res.body.entries).toHaveLength(1)
    expect(res.body.entries[0].name).toBe('既存陆')
  })

  it('mode=land の一覧は mode のない既存記録も含めて陸版だけを返す', async () => {
    const res = await request(app).get('/api/ranking/list?mode=land').set('Host', 'localhost')
    expect(res.status).toBe(200)
    const names = res.body.entries.map((e: RankingEntry) => e.name)
    expect(names).toContain('既存陆')
    expect(names).not.toContain('海テスト')
  })

  it('海版の登録は陸版の記録に影響しない', async () => {
    const res = await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'localhost')
      .send({ name: '海テスト', score: 999999, goldenCount: 0, level: 1, mode: 'sea' })
    expect(res.status).toBe(200)

    // 陸版の一覧には海版の記録が出ない
    const landRes = await request(app).get('/api/ranking/list?mode=land').set('Host', 'localhost')
    const landNames = landRes.body.entries.map((e: RankingEntry) => e.name)
    expect(landNames).toContain('既存陆')
    expect(landNames).not.toContain('海テスト')

    // 海版の一覧には陸版の記録が出ない
    const seaRes = await request(app).get('/api/ranking/list?mode=sea').set('Host', 'localhost')
    const seaNames = seaRes.body.entries.map((e: RankingEntry) => e.name)
    expect(seaNames).toContain('海テスト')
    expect(seaNames).not.toContain('既存陆')
  })

  it('同じ名前の陸版と海版は別々に自己ベストを更新する', async () => {
    // 陸版の「たろう」を登録（mode 指定なし）
    await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'localhost')
      .send({ name: 'たろう', score: 100, goldenCount: 0, level: 1 })
    // 海版の「たろう」を登録
    await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'localhost')
      .send({ name: 'たろう', score: 200, goldenCount: 0, level: 1, mode: 'sea' })
    // 陸版で自己ベスト更新
    const landUpdate = await request(app)
      .post('/api/ranking/submit')
      .set('Host', 'localhost')
      .send({ name: 'たろう', score: 300, goldenCount: 0, level: 1 })
    expect(landUpdate.body.updated).toBe(true)

    const landRes = await request(app).get('/api/ranking/list?mode=land').set('Host', 'localhost')
    const seaRes = await request(app).get('/api/ranking/list?mode=sea').set('Host', 'localhost')
    const landTaro = landRes.body.entries.find((e: RankingEntry) => e.name === 'たろう')
    const seaTaro = seaRes.body.entries.find((e: RankingEntry) => e.name === 'たろう')
    expect(landTaro.score).toBe(300)
    expect(seaTaro.score).toBe(200)
  })
})
