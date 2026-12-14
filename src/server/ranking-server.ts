/**
 * ランキングAPIサーバー。
 * Express で簡単なREST APIを提供する。
 */

import express from 'express'
import fs from 'fs'
import path from 'path'
import { submitRankingEntry, getRankingList, type RankingEntry, type RankingSubmitRequest } from './logic/ranking.js'

const app = express()
const PORT = process.env.PORT || 3000

// JSON パーサー
app.use(express.json())

// データファイルのパス（Docker ボリュームに保存）
const DATA_FILE = path.join('/app', 'data', 'ranking.json')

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
function loadEntries(): RankingEntry[] {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8')
      return JSON.parse(data)
    }
  } catch (error) {
    console.error('データ読み込みエラー:', error)
  }
  return []
}

// データの保存
function saveEntries(entries: RankingEntry[]): void {
  try {
    const dir = path.dirname(DATA_FILE)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(entries, null, 2), 'utf-8')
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
  
  const entries = loadEntries()
  const result = submitRankingEntry(entries, request)
  
  if (result.success) {
    saveEntries(result.entries)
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
app.get('/api/ranking/list', (_req, res) => {
  const entries = loadEntries()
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
  
  const entries = loadEntries()
  const filtered = entries.filter(e => e.name !== 'テスト太郎')
  saveEntries(filtered)
  res.json({ success: true, deleted: entries.length - filtered.length })
})

// サーバー起動
app.listen(PORT, () => {
  console.log(`ランキングAPIサーバー起動: http://localhost:${PORT}`)
})