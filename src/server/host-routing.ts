/**
 * ランキングの保存先をホスト名で振り分けるロジック（純粋関数）。
 *
 * 許可するホスト名と保存先：
 * - game.digicross.jp → 家族・ママ友用（family）
 * - pakupaku.digicross.jp → 一般公開用（public）
 * - localhost / 127.0.0.1（ローカル開発）→ 家族・ママ友用として扱う
 * - それ以外の知らないホスト名 → 家族・ママ友用に寄せる（新しい保存先は作らない）
 */

/** ランキングの保存先の種類 */
export type RankingBoard = 'family' | 'public'

/** 家族・ママ友用の保存先（既存の ranking.json） */
export const FAMILY_BOARD: RankingBoard = 'family'
/** 一般公開用の保存先（新しい ranking-public.json） */
export const PUBLIC_BOARD: RankingBoard = 'public'

/**
 * ホスト名からランキングの保存先を決める。
 * 保存先は決められた2つ（family / public）から選ぶ。
 * 未知のホスト名は family に寄せる（勝手に新しい保存先を作らない）。
 * @param host リクエストの Host ヘッダー（ポート付きの場合がある）
 * @returns 'family' または 'public'
 */
export function resolveBoard(host: string | undefined): RankingBoard {
  // Host ヘッダーからポートを取り除いて小文字にする
  const hostname = (host || '').split(':')[0].toLowerCase()

  if (hostname === 'pakupaku.digicross.jp') {
    return PUBLIC_BOARD
  }
  // game.digicross.jp、localhost、127.0.0.1、未知のホスト名はすべて家族・ママ友用
  return FAMILY_BOARD
}