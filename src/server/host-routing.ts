/**
 * ランキングの保存先をホスト名で振り分けるロジック（純粋関数）。
 *
 * 許可するホスト名と保存先：
 * - game.digicross.jp → 家族・ママ友用（family）
 * - pakupaku.digicross.jp → 一般公開用（public）
 * - localhost / 127.0.0.1（ローカル開発）→ 家族・ママ友用として扱う
 * - それ以外の知らないホスト名 → エラー（null）。家族側にも公開側にも寄せない。
 *   知らないホスト名から来た登録・一覧で、家族側のランキングに触れないようにするため。
 */

/** ランキングの保存先の種類 */
export type RankingBoard = 'family' | 'public'

/** 家族・ママ友用の保存先（既存の ranking.json） */
export const FAMILY_BOARD: RankingBoard = 'family'
/** 一般公開用の保存先（新しい ranking-public.json） */
export const PUBLIC_BOARD: RankingBoard = 'public'

/** ローカル開発として扱うホスト名（家族・ママ友用として扱う） */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

/**
 * ホスト名からランキングの保存先を決める。
 * 保存先は決められた2つ（family / public）から選ぶ。
 * 未知のホスト名は null を返し、家族側にも公開側にも寄せない（エラーにする）。
 * @param host リクエストの Host ヘッダー（ポート付きの場合がある）
 * @returns 'family'、'public'、または未知のホスト名のときは null
 */
export function resolveBoard(host: string | undefined): RankingBoard | null {
  // Host ヘッダーからポートを取り除いて小文字にする
  const hostname = (host || '').split(':')[0].toLowerCase()

  if (hostname === 'pakupaku.digicross.jp') {
    return PUBLIC_BOARD
  }
  if (hostname === 'game.digicross.jp' || LOCAL_HOSTS.has(hostname)) {
    return FAMILY_BOARD
  }
  // それ以外の知らないホスト名はエラー（保存先を決めない）
  return null
}
