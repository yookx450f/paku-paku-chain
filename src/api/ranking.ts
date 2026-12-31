/**
 * ランキングAPIクライアント。
 * サーバーとの通信を扱う。
 */

import type { RankingSubmitRequest, RankingSubmitResponse, RankingListResponse, RankingMode } from '../logic/ranking'

const API_BASE = '/api/ranking'

/**
 * ランキング記録を登録する。
 * @param request 登録リクエスト
 * @returns 登録結果
 */
export async function submitScore(request: RankingSubmitRequest): Promise<RankingSubmitResponse> {
  try {
    const response = await fetch(`${API_BASE}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    })

    if (!response.ok) {
      return {
        success: false,
        message: 'サーバーエラーが発生しました',
      }
    }

    return await response.json()
  } catch (error) {
    console.error('ランキング登録エラー:', error)
    return {
      success: false,
      message: '通信に失敗しました',
    }
  }
}

/**
 * ランキング一覧を取得する。
 * @param mode 表示するモード（land / sea）。指定なしは陸版（2026-12-31 追加）
 * @returns 一覧データ
 */
export async function fetchRankingList(mode: RankingMode = 'land'): Promise<RankingListResponse> {
  try {
    const params = new URLSearchParams({ mode })
    const response = await fetch(`${API_BASE}/list?${params.toString()}`)

    if (!response.ok) {
      return {
        entries: [],
      }
    }

    return await response.json()
  } catch (error) {
    console.error('ランキング取得エラー:', error)
    return {
      entries: [],
    }
  }
}