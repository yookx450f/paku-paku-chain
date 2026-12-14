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
  /** 更新できたか（自己ベストを更新した場合のみ true） */
  updated?: boolean
  /** その名前の自己ベスト（更新前後を問わず返す） */
  personalBest?: number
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
 * 同じ名前の記録は最高得点の1件だけを残す。
 * @param entries 既存の記録一覧
 * @param request 登録リクエスト
 * @returns { entries, success, message, updated, personalBest } 更新後の一覧と登録結果
 */
export function submitRankingEntry(
  entries: RankingEntry[],
  request: RankingSubmitRequest,
): { entries: RankingEntry[]; success: boolean; message?: string; updated?: boolean; personalBest?: number } {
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

  // 同じ名前の既存記録を探す
  const existingIndex = entries.findIndex((e) => e.name === name)

  // 同じ名前の既存記録がある場合
  if (existingIndex !== -1) {
    const existing = entries[existingIndex]

    // 今回の得点が既存の最高得点より高い場合だけ更新
    if (request.score > existing.score) {
      // 新しい記録を作成して置き換える
      const entry: RankingEntry = {
        name,
        score: request.score,
        goldenCount: request.goldenCount,
        level: request.level,
        timestamp: new Date().toISOString(),
      }

      // 同じ名前の記録を削除し、新しい記録を追加
      const newEntries = entries.filter((e) => e.name !== name)
      newEntries.push(entry)

      return {
        entries: newEntries.sort((a, b) => b.score - a.score),
        success: true,
        updated: true,
        personalBest: request.score,
      }
    } else {
      // 同点以下の場合は既存記録を変えず、新しい記録も追加しない
      return {
        entries,
        success: true,
        updated: false,
        personalBest: existing.score,
      }
    }
  }

  // 同じ名前の既存記録がない場合は新規登録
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
    updated: true,
    personalBest: request.score,
  }
}

/**
 * ランキング一覧を取得する（上位20件、得点の高い順）。
 * 同じ名前の記録が複数ある場合も、最高得点の1件だけを返す。
 * @param entries 記録一覧
 * @returns 上位20件
 */
export function getRankingList(entries: RankingEntry[]): RankingEntry[] {
  // 同じ名前の記録を最高得点の1件にまとめる
  const nameMap = new Map<string, RankingEntry>()
  for (const entry of entries) {
    const existing = nameMap.get(entry.name)
    if (!existing || entry.score > existing.score) {
      nameMap.set(entry.name, entry)
    }
  }

  // 得点の高い順にソートして上位20件を返す
  return Array.from(nameMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
}

/**
 * 名前の自己ベストを取得する。
 * @param entries 記録一覧
 * @param name 名前
 * @returns 自己ベスト（記録がない場合は undefined）
 */
export function getPersonalBest(entries: RankingEntry[], name: string): number | undefined {
  const normalizedName = normalizeName(name)
  const nameEntries = entries.filter((e) => e.name === normalizedName)
  if (nameEntries.length === 0) {
    return undefined
  }
  return Math.max(...nameEntries.map((e) => e.score))
}