import { BOX_HEIGHT, LIMIT_LINE_FROM_BOTTOM_RATIO, GAME_OVER } from '../game/constants'

/**
 * 終了判定の状態（2026-12-26 変更：危険時間ベース）。
 */
export interface GameOverState {
  /** 危険時間（秒）。判定対象がいる間、実時間と同じ速さで増える */
  dangerTime: number
  /** 前回更新時刻（ms）。deltaTime の計算に使う。null は未更新 */
  lastUpdateTime: number | null
  /** 終了したか */
  gameOver: boolean
}

/**
 * 終了判定の状態を新規作成する。
 */
export function createGameOverState(): GameOverState {
  return { dangerTime: 0, lastUpdateTime: null, gameOver: false }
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
 * 終了判定を更新する（2026-12-26 変更：危険時間ベース）。
 *
 * ルール：
 * - 判定対象：落としてから DROP_GRACE_SEC 秒以上たった動物の中心が上限の線より上。
 * - 判定対象がいれば、危険時間は実時間と同じ速さで増える。
 * - 判定対象がいなければ、危険時間は実時間の RECOVERY_SPEED_MULTIPLIER 倍の速さで減り、0秒未満にならない。
 * - 危険時間が GAME_OVER_DANGER_TIME_SEC 秒に達したらゲームオーバー。
 * - 新しく動物を落としても、危険時間は止まらず、減らず、リセットされない。
 * - 1回の更新で加算・減算する実時間は最大 MAX_DELTA_TIME_SEC 秒。
 *
 * @param state 現在の終了判定の状態
 * @param animals 盤面上の動物（{ y: 中心のy座標, droppedAt: 落とした時刻(ms) }）
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @returns { state, blinking } 更新後の状態と、点滅させるべきか（危険時間がある間）
 */
export function updateGameOver(
  state: GameOverState,
  animals: { y: number; droppedAt: number }[],
  now: number,
): { state: GameOverState; blinking: boolean } {
  if (state.gameOver) {
    return { state, blinking: false }
  }

  // 前回更新からの実時間差を計算（最大 MAX_DELTA_TIME_SEC 秒にクランプ）
  // lastUpdateTime が null の場合は初回更新なので、deltaTime は 0
  const deltaTime = state.lastUpdateTime === null
    ? 0
    : Math.min((now - state.lastUpdateTime) / 1000, GAME_OVER.MAX_DELTA_TIME_SEC)
  
  // 初回更新かどうか（lastUpdateTime が null の場合）
  // 時刻0で更新した次回が、再び初回として扱われてはいけない
  const isFirstUpdate = state.lastUpdateTime === null

  // 判定対象：落としてから DROP_GRACE_SEC 秒以上たった動物で、中心が上限の線より上
  const lineY = limitLineY()
  const anyOver = animals.some(
    (a) => now - a.droppedAt >= GAME_OVER.DROP_GRACE_SEC * 1000 && a.y < lineY,
  )

  let dangerTime = state.dangerTime
  if (!isFirstUpdate) {
    if (anyOver) {
      // 判定対象がいる：実時間と同じ速さで増える
      dangerTime += deltaTime
    } else {
      // 判定対象がいない：実時間の RECOVERY_SPEED_MULTIPLIER 倍の速さで減る
      dangerTime -= deltaTime * GAME_OVER.RECOVERY_SPEED_MULTIPLIER
      if (dangerTime < 0) dangerTime = 0
    }
  }

  // 危険時間が GAME_OVER_DANGER_TIME_SEC 秒に達したらゲームオーバー
  if (dangerTime >= GAME_OVER.DANGER_TIME_SEC) {
    return {
      state: { dangerTime, lastUpdateTime: now, gameOver: true },
      blinking: false,
    }
  }

  return {
    state: { dangerTime, lastUpdateTime: now, gameOver: false },
    blinking: dangerTime > 0,
  }
}