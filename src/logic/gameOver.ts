import { BOX_HEIGHT, LIMIT_LINE_FROM_BOTTOM_RATIO, T3 } from '../game/constants'

/**
 * 終了判定の状態。
 */
export interface GameOverState {
  /** 上限の線を超えた状態が続いた時刻（ms）。線より下に戻ったら 0 にリセット。 */
  overSince: number
  /** 落とした時刻（ms）。落とした直後 GAME_OVER_GRACE_SEC 秒間は判定しない。 */
  lastDropTime: number
  /** 終了したか */
  gameOver: boolean
}

/**
 * 終了判定の状態を新規作成する。
 */
export function createGameOverState(): GameOverState {
  return { overSince: 0, lastDropTime: 0, gameOver: false }
}

/**
 * 上限の線の y 座標（ゲーム内単位）。
 * 箱の高さの下から75%（上から25%）の位置。
 * @returns y 座標（上端が 0、下端が BOX_HEIGHT）
 */
export function limitLineY(): number {
  return BOX_HEIGHT * (1 - LIMIT_LINE_FROM_BOTTOM_RATIO)
}

/**
 * 終了判定を更新する。
 *
 * ルール：
 * - 判定対象は、落下が終わって盤面にいる動物の中心が上限の線より上にある状態。
 *   落下中（落としてから0.5秒の待ち時間中）の動物は対象外。
 * - その状態が GAME_OVER_SECONDS 秒続いたら終了。
 * - 途中で線より下に戻ったら、2秒の計測はリセット。
 * - 落とした直後 GAME_OVER_GRACE_SEC 秒間は終了判定をしない。
 *
 * @param state 現在の終了判定の状態
 * @param animals 盤面上の動物（{ y: 中心のy座標, droppedAt: 落とした時刻(ms) }）
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @returns { state, blinking } 更新後の状態と、点滅させるべきか（線を超えた状態が続いている間）
 */
export function updateGameOver(
  state: GameOverState,
  animals: { y: number; droppedAt: number }[],
  now: number,
): { state: GameOverState; blinking: boolean } {
  if (state.gameOver) {
    return { state, blinking: false }
  }

  // 落とした直後 GAME_OVER_GRACE_SEC 秒間は終了判定をしない
  if (now - state.lastDropTime < T3.GAME_OVER_GRACE_SEC * 1000) {
    return { state, blinking: false }
  }

  // 落下が終わって盤面にいる動物（落としてから0.5秒以上経っている）で、
  // 中心が上限の線より上にあるか判定する
  const lineY = limitLineY()
  const anyOver = animals.some(
    (a) => now - a.droppedAt >= 500 && a.y < lineY,
  )

  if (!anyOver) {
    // 線より下に戻ったら計測をリセット
    return { state: { ...state, overSince: 0 }, blinking: false }
  }

  // 線を超えた状態が続いている
  if (state.overSince === 0) {
    // 超え始めたばかり
    return { state: { ...state, overSince: now }, blinking: true }
  }

  // 超え始めてから GAME_OVER_SECONDS 秒続いたか
  if (now - state.overSince >= T3.GAME_OVER_SECONDS * 1000) {
    return { state: { ...state, gameOver: true }, blinking: false }
  }

  return { state, blinking: true }
}

/**
 * 落としたあとの状態を返す（終了判定の猶予をリセット）。
 * @param state 現在の状態
 * @param now 現在の時刻（ms）
 * @returns 更新後の状態
 */
export function afterDropGameOver(state: GameOverState, now: number): GameOverState {
  return { ...state, lastDropTime: now }
}