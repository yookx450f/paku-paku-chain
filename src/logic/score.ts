import { T3, GOLDEN_EAGLE } from '../game/constants'

/**
 * 点数とコンボの状態。
 */
export interface ScoreState {
  /** 合計点数 */
  score: number
  /** コンボ数（0ならコンボなし） */
  combo: number
  /** 前回食べた時刻（ms、performance.now() ベース。0なら未食） */
  lastEatTime: number
}

/**
 * 点数とコンボの状態を新規作成する。
 */
export function createScoreState(): ScoreState {
  return { score: 0, combo: 0, lastEatTime: 0 }
}

/**
 * コンボ倍率を計算する。
 * 2コンボで2倍、それ以上は2倍で頭打ち。
 * @param combo コンボ数
 * @returns 倍率（1以上、T3.COMBO_MAX_MULTIPLIER 以下）
 */
export function comboMultiplier(combo: number): number {
  if (combo <= 1) return 1
  return Math.min(combo, T3.COMBO_MAX_MULTIPLIER)
}

/**
 * 食べた点数を計算する（コンボ倍率をかける前）。
 * @param preyTier 獲物の種類（1〜4。ハエ〜ヘビ）
 * @param preyGrowthStage 獲物の育ち段階（1〜3）
 * @returns 基本点（種類ごとの基本点 × 育ち段階）
 */
export function eatScore(preyTier: number, preyGrowthStage: number): number {
  // タカ（5段階）は食べられる側いないので、ここには来ない前提
  const base = T3.EAT_SCORE[preyTier - 1] ?? 0
  return base * preyGrowthStage
}

/**
 * 育ったときのボーナスを計算する。
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns ボーナス点
 */
export function growBonus(predatorTier: number): number {
  return T3.GROW_BONUS[predatorTier - 1] ?? 0
}

/**
 * 巣立ちボーナスを計算する（育ちボーナスの2倍）。
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns ボーナス点
 */
export function fledgeBonus(predatorTier: number): number {
  return growBonus(predatorTier) * 2
}

/**
 * 食べたあとの状態を計算する（コンボ含む）。
 *
 * ルール：
 * - 前回食べてから COMBO_WINDOW_SEC 秒以内に次を食べるとコンボ数が1増える。
 * - 3秒を超えたらコンボは1に戻る（＝この食べは1コンボ目）。
 * - 食べた点数にコンボ数ぶんの倍率がかかる（2コンボで2倍、以降2倍で頭打ち）。
 * - 育ちボーナスと巣立ちボーナスにはコンボ倍率をかけない（呼び出し側で）。
 *
 * @param state 現在の点数とコンボの状態
 * @param preyTier 獲物の種類（1〜4）
 * @param preyGrowthStage 獲物の育ち段階（1〜3）
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @returns { state, points } 更新後の状態と、この食べで入った点数（コンボ倍率込み）
 */
export function recordEat(
  state: ScoreState,
  preyTier: number,
  preyGrowthStage: number,
  now: number,
): { state: ScoreState; points: number } {
  // コンボ判定：前回から3秒以内ならコンボ数+1、超えていたら1に戻る
  // 初回（lastEatTime === 0）はコンボ1として扱う
  let combo: number
  if (state.lastEatTime === 0) {
    combo = 1
  } else if (now - state.lastEatTime > T3.COMBO_WINDOW_SEC * 1000) {
    combo = 1
  } else {
    combo = state.combo + 1
  }

  const base = eatScore(preyTier, preyGrowthStage)
  const multiplier = comboMultiplier(combo)
  const points = base * multiplier

  return {
    state: {
      score: state.score + points,
      combo,
      lastEatTime: now,
    },
    points,
  }
}

/**
 * 育ったときのボーナスを加える（コンボ倍率をかけない）。
 * @param state 現在の状態
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns { state, bonus } 更新後の状態と入ったボーナス
 */
export function recordGrow(
  state: ScoreState,
  predatorTier: number,
): { state: ScoreState; bonus: number } {
  const bonus = growBonus(predatorTier)
  return {
    state: { ...state, score: state.score + bonus },
    bonus,
  }
}

/**
 * 巣立ちボーナスを加える（コンボ倍率をかけない）。
 * @param state 現在の状態
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns { state, bonus } 更新後の状態と入ったボーナス
 */
export function recordFledge(
  state: ScoreState,
  predatorTier: number,
): { state: ScoreState; bonus: number } {
  const bonus = fledgeBonus(predatorTier)
  return {
    state: { ...state, score: state.score + bonus },
    bonus,
  }
}

/**
 * 金の鷹ボーナスを加える（コンボ倍率をかけない）。
 * @param state 現在の状態
 * @returns { state, bonus } 更新後の状態と入ったボーナス
 */
export function recordGoldenEagle(
  state: ScoreState,
): { state: ScoreState; bonus: number } {
  const bonus = GOLDEN_EAGLE.BONUS_SCORE
  return {
    state: { ...state, score: state.score + bonus },
    bonus,
  }
}