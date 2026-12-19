import { T3, GOLDEN, CHAIN } from '../game/constants'

/**
 * 点数と連鎖の状態。
 *
 * 2026-12-19: 既存の「コンボ」を「連鎖」に整理した。
 * - 受付時間を 3秒 → 2.5秒（CHAIN.WINDOW_SEC）に変更。
 * - コンボ倍率（2コンボで2倍、以降2倍頭打ち）は廃止し、
 *   代わりに連鎖ボーナス（2連鎖+100、3連鎖+200、4連鎖+300、5連鎖以上+400）を
 *   食べた得点に「加算」する形へ寄せた。倍率とボーナスの二重計上をなくすため。
 * - 金色になる食べ方も連鎖の1回として数える。
 */
export interface ScoreState {
  /** 合計点数 */
  score: number
  /** 連鎖数（0なら連鎖なし。1回食べたら1） */
  chain: number
  /** 前回食べた時刻（ms、performance.now() ベース。0なら未食） */
  lastEatTime: number
  /** 前回食べた動物の個体ID（2026-12-19 追加）。自然な連鎖判定に使う */
  lastEatenAnimalId: string | null
  /** 前回食べた動物の1つ上の動物の個体ID（2026-12-19 追加）。自然な連鎖判定に使う */
  lastPredatorId: string | null
}

/**
 * 点数と連鎖の状態を新規作成する。
 */
export function createScoreState(): ScoreState {
  return { score: 0, chain: 0, lastEatTime: 0, lastEatenAnimalId: null, lastPredatorId: null }
}

/**
 * 連鎖数を計算する。
 *
 * ルール：
 * - 動物が食べたら連鎖の数え始め（1連鎖）。
 * - 前回食べてから CHAIN.WINDOW_SEC 秒以内に別の動物が食べたら連鎖数+1。
 * - CHAIN.WINDOW_SEC 秒を過ぎたら連鎖は終わり、次に食べたときは1から数え直す。
 * - 初回（lastEatTime === 0）は1として扱う。
 *
 * @param state 現在の状態
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @returns 更新後の連鎖数
 */
export function nextChain(state: ScoreState, now: number, predatorId: string, preyId: string): number {
  if (state.lastEatTime === 0) return 1
  if (now - state.lastEatTime > CHAIN.WINDOW_SEC * 1000) return 1
  
  // 自然な連鎖判定：前の食べることが起きた時点で、すでに盤面にいて着地していた、1つ上の動物が今食べられる場合のみ連鎖
  if (state.lastEatenAnimalId === preyId && state.lastPredatorId === predatorId) {
    return state.chain + 1
  }
  
  return 1
}

/**
 * 連鎖ボーナスを計算する。
 *
 * - 1連鎖：0点（ボーナスなし）
 * - 2連鎖：+100点
 * - 3連鎖：+200点
 * - 4連鎖：+300点
 * - 5連鎖以上：+400点まで
 *
 * @param chain 連鎖数
 * @returns ボーナス点
 */
export function chainBonus(chain: number): number {
  if (chain < 2) return 0
  if (chain >= 4) return CHAIN.BONUS_SCORE[4]
  return CHAIN.BONUS_SCORE[chain]
}

/**
 * 食べた点数を計算する（連鎖ボーナスをかける前）。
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
 * 金色になったときのボーナスを計算する（巣立ちボーナスと同じ）。
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns ボーナス点
 */
export function goldenBonus(predatorTier: number): number {
  return growBonus(predatorTier) * 2
}

/**
 * 食べたあとの状態を計算する（連鎖含む）。
 *
 * ルール：
 * - 動物が食べたら連鎖の数え始め（1連鎖）。
 * - 前回食べてから CHAIN.WINDOW_SEC 秒以内に別の動物が食べたら連鎖数+1。
 * - CHAIN.WINDOW_SEC 秒を過ぎたら連鎖は終わり、次に食べたときは1から数え直す。
 * - 食べた得点に連鎖ボーナス（2連鎖+100〜5連鎖以上+400）を加算する。
 *   既存のコンボ倍率（2コンボで2倍）は廃止し、ボーナスへ寄せた。
 * - 育ちボーナスと金色ボーナスには連鎖ボーナスをかけない（呼び出し側で）。
 *
 * @param state 現在の点数と連鎖の状態
 * @param preyTier 獲物の種類（1〜4）
 * @param preyGrowthStage 獲物の育ち段階（1〜3）
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @returns { state, points, bonus } 更新後の状態と、この食べで入った点数（基本点）と連鎖ボーナス
 */
export function recordEat(
  state: ScoreState,
  preyTier: number,
  preyGrowthStage: number,
  now: number,
  predatorId: string,
  preyId: string,
): { state: ScoreState; points: number; bonus: number } {
  const chain = nextChain(state, now, predatorId, preyId)
  const base = eatScore(preyTier, preyGrowthStage)
  const bonus = chainBonus(chain)
  const points = base + bonus

  return {
    state: {
      score: state.score + points,
      chain,
      lastEatTime: now,
      lastEatenAnimalId: preyId,
      lastPredatorId: predatorId,
    },
    points,
    bonus,
  }
}

/**
 * 育ったときのボーナスを加える（連鎖ボーナスをかけない）。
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
 * 金色になったときのボーナスを加える（連鎖ボーナスをかけない）。
 * @param state 現在の状態
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns { state, bonus } 更新後の状態と入ったボーナス
 */
export function recordGolden(
  state: ScoreState,
  predatorTier: number,
): { state: ScoreState; bonus: number } {
  const bonus = goldenBonus(predatorTier)
  return {
    state: { ...state, score: state.score + bonus },
    bonus,
  }
}

/**
 * 金色の動物が食われたときの点数を計算する（通常より高くする）。
 * @param preyTier 獲物の種類（1〜4）
 * @param preyGrowthStage 獲物の育ち段階（1〜3）
 * @returns 点数（通常 × GOLDEN.EATEN_SCORE_MULTIPLIER）
 */
export function goldenEatenScore(preyTier: number, preyGrowthStage: number): number {
  return eatScore(preyTier, preyGrowthStage) * GOLDEN.EATEN_SCORE_MULTIPLIER
}