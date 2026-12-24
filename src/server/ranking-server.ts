/**
 * ランキングAPIサーバー。
 * Express で簡単なREST APIを提供する。
 *
 * ランキングはホスト名ごとに分けて保存する（host-routing.ts の resolveBoard を参照）：
 * - game.digicross.jp（家族・ママ友用）: /app/data/ranking.json（既存のまま）
 * - pakupaku.digicross.jp（一般公開用）: /app/data/ranking-public.json（空から開始）
 * - localhost / 127.0.0.1（ローカル開発）: 家族・ママ友用として扱う
 * - それ以外のホスト名: 家族・ママ友用に寄せる（新しい保存先は作らない）
 */

import express from 'express'
import fs from 'fs'
import path from 'path'
import { submitRankingEntry, getRankingList, type RankingEntry, type RankingSubmitRequest } from './logic/ranking.js'
import { resolveBoard, FAMILY_BOARD, PUBLIC_BOARD } from './host-routing.js'

const app = express()
const PORT = process.env.PORT || 3000

// JSON パーサー
app.use(express.json())

// データファイルのパス（Docker ボリュームに保存）
const DATA_DIR = path.join('/app', 'data')
/** 保存先の種類ごとのデータファイル名（決められた2つだけ） */
const DATA_FILES: Record<string, string> = {
  [FAMILY_BOARD]: path.join(DATA_DIR, 'ranking.json'),
  [PUBLIC_BOARD]: path.join(DATA_DIR, 'ranking-public.json'),
}

/**
 * ホスト名からデータファイルのパスを決める。
 * @param host リクエストの Host ヘッダー
 * @returns データファイルのパス
 */
function resolveDataFile(host: string | undefined): string {
  return DATA_FILES[resolveBoard(host)]
}

// レート制限：短時間に大量登録できないよう、緩い制限を入れる
const rateLimitMap = new Map<string, number[]>()
const RATE_LIMIT_WINDOW_MS = 60000 // 1分
const RATE_LIMIT_MAX_REQUESTS = 10 // 10回まで

// レート制限チェック
function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const requests = rateLimitMap.get(ip) || []
  
  // 1分より前のリクエストを削除
  const validRequests = requests.filter(time => now - time < RATE_LIMIT_WINDOW_MS)
  
  if (validRequests.length >= RATE_LIMIT_MAX_REQUESTS) {
    return false
  }
  
  validRequests.push(now)
  rateLimitMap.set(ip, validRequests)
  return true
}

// データの読み込み
function loadEntries(dataFile: string): RankingEntry[] {
  try {
    if (fs.existsSync(dataFile)) {
      const data = fs.readFileSync(dataFile, 'utf-8')
      return JSON.parse(data)
    }
  } catch (error) {
    console.error('データ読み込みエラー:', error)
  }
  return []
}

// データの保存
function saveEntries(dataFile: string, entries: RankingEntry[]): void {
  try {
    const dir = path.dirname(dataFile)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(dataFile, JSON.stringify(entries, null, 2), 'utf-8')
  } catch (error) {
    console.error('データ保存エラー:', error)
  }
}

// ランキング登録
app.post('/api/ranking/submit', (req, res) => {
  // IPアドレスを保存しない（個人情報保護）
  // レート制限のみ行い、IPアドレスは保存しない
  const ip = req.ip || 'unknown'
  
  if (!checkRateLimit(ip)) {
    res.status(429).json({ success: false, message: '短時間に大量の登録はできません' })
    return
  }
  
  const request: RankingSubmitRequest = req.body
  const dataFile = resolveDataFile(req.get('host'))
  
  const entries = loadEntries(dataFile)
  const result = submitRankingEntry(entries, request)
  
  if (result.success) {
    saveEntries(dataFile, result.entries)
    res.json({
      success: true,
      updated: result.updated,
      personalBest: result.personalBest
    })
  } else {
    res.status(400).json({ success: false, message: result.message })
  }
})

// ランキング一覧取得
app.get('/api/ranking/list', (req, res) => {
  const dataFile = resolveDataFile(req.get('host'))
  const entries = loadEntries(dataFile)
  const list = getRankingList(entries)
  res.json({ entries: list })
})

// テスト記録の削除（確認用）
app.delete('/api/ranking/test-entry', (req, res) => {
  const { name } = req.body
  if (name !== 'テスト太郎') {
    res.status(400).json({ success: false, message: 'テスト太郎のみ削除できます' })
    return
  }
  
  const dataFile = resolveDataFile(req.get('host'))
  const entries = loadEntries(dataFile)
  const filtered = entries.filter(e => e.name !== 'テスト太郎')
  saveEntries(dataFile, filtered)
  res.json({ success: true, deleted: entries.length - filtered.length })
})

// サーバー起動
app.listen(PORT, () => {
  console.log(`ランキングAPIサーバー起動: http://localhost:${PORT}`)
})