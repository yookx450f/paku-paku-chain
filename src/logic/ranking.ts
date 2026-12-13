/**
 * ランキングのロジック（純粋関数）。
 * 得点の登録と一覧の取得を扱う。
 */

/**
 * ランキングの記録1件。
 */
export interface RankingEntry {
  /** 名前（ニックネーム、最大12文字） */
  name: string
  /** 得点 */
  score: number
  /** 金色の匹数 */
  goldenCount: number
  /** 到達レベル */
  level: number
  /** 登録日時（ISO 8601） */
  timestamp: string
}

/**
 * ランキングの登録リクエスト。
 */
export interface RankingSubmitRequest {
  name: string
  score: number
  goldenCount: number
  level: number
}

/**
 * ランキングの登録レスポンス。
 */
export interface RankingSubmitResponse {
  success: boolean
  message?: string
}

/**
 * ランキング一覧のレスポンス。
 */
export interface RankingListResponse {
  entries: RankingEntry[]
}

/**
 * 名前の最大文字数。
 */
export const MAX_NAME_LENGTH = 12

/**
 * 得点の上限（明らかにおかしい得点を拒否するため）。
 */
export const MAX_SCORE = 10000000

/**
 * 名前のデフォルト値（未入力の場合）。
 */
export const DEFAULT_NAME = 'なまえなし'

/**
 * 名前を正規化する。
 * - 未入力なら「なまえなし」
 * - 最大12文字に切り詰め
 * @param name 名前
 * @returns 正規化後の名前
 */
export function normalizeName(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') {
    return DEFAULT_NAME
  }
  return trimmed.slice(0, MAX_NAME_LENGTH)
}

/**
 * 得点が有効かチェックする。
 * - 負の数は不可
 * - 上限を超える数は不可
 * @param score 得点
 * @returns 有効なら true
 */
export function isValidScore(score: number): boolean {
  return Number.isFinite(score) && score >= 0 && score <= MAX_SCORE
}

/**
 * ランキング記録を登録する。
 * @param entries 既存の記録一覧
 * @param request 登録リクエスト
 * @returns { entries, success, message } 更新後の一覧と登録結果
 */
export function submitRankingEntry(
  entries: RankingEntry[],
  request: RankingSubmitRequest,
): { entries: RankingEntry[]; success: boolean; message?: string } {
  // 得点の検証
  if (!isValidScore(request.score)) {
    return {
      entries,
      success: false,
      message: '得点が正しくありません',
    }
  }

  // 名前の正規化
  const name = normalizeName(request.name)

  // 新しい記録を作成
  const entry: RankingEntry = {
    name,
    score: request.score,
    goldenCount: request.goldenCount,
    level: request.level,
    timestamp: new Date().toISOString(),
  }

  // 一覧に追加して、得点の高い順にソート
  const newEntries = [...entries, entry].sort((a, b) => b.score - a.score)

  return {
    entries: newEntries,
    success: true,
  }
}

/**
 * ランキング一覧を取得する（上位20件、得点の高い順）。
 * @param entries 記録一覧
 * @returns 上位20件
 */
export function getRankingList(entries: RankingEntry[]): RankingEntry[] {
  return entries
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
}

/**
 * 同点の場合の扱い：登録が早い方が上位。
 * （この関数ではソートのみ。同点の扱いについては getRankingList のソート順で決まる）
 */