import { T3, GOLDEN, CHAIN, SEA_SCORE } from '../game/constants'
import type { GameMode } from './spawn'

/**
 * 連鎖候補（2026-12-19 追加）。
 * 動物が食べるたびに、その個体を候補として残す。
 * 関係のない場所で別の動物が食べても、前の候補は消さない。
 * 候補は CHAIN.WINDOW_SEC（8秒）で期限切れ。
 */
export interface ChainCandidate {
  /** 食べた動物（捕食者）の個体ID */
  predatorId: string
  /** 食べられた動物（獲物）の個体ID */
  preyId: string
  /** 候補を作った時刻（ms、performance.now() ベース） */
  createdAt: number
  /** 捕食者が落とされた時刻（ms、performance.now() ベース）。自然な連鎖判定に使う */
  predatorDroppedAt: number
}

/**
 * 点数と連鎖の状態。
 *
 * 2026-12-19: 既存の「コンボ」を「連鎖」に整理した。
 * - 受付時間を 3秒 → 2.5秒（CHAIN.WINDOW_SEC）に変更。
 * - コンボ倍率（2コンボで2倍、以降2倍頭打ち）は廃止し、
 *   代わりに連鎖ボーナス（2連鎖+100、3連鎖+300、4連鎖+600）を
 *   食べた得点に「加算」する形へ寄せた。倍率とボーナスの二重計上をなくすため。
 * - 金色になる食べ方も連鎖の1回として数える。
 *
 * 2026-12-19: 連鎖の条件を緩和した。
 * - 連鎖候補を複数持てるようにした（chainCandidates）。
 * - 関係のない食べることでは候補を消さない。
 * - 候補は8秒（CHAIN.WINDOW_SEC）で期限切れ。
 * - 着地判定では候補から外さない（前の食べることの前に落とされていればよい）。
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
  /** 連鎖候補のリスト（2026-12-19 追加）。複数持てる */
  chainCandidates: ChainCandidate[]
}

/**
 * 点数と連鎖の状態を新規作成する。
 */
export function createScoreState(): ScoreState {
  return { score: 0, chain: 0, lastEatTime: 0, lastEatenAnimalId: null, lastPredatorId: null, chainCandidates: [] }
}

/**
 * 連鎖候補を追加する（純粋関数）。
 * 動物が食べるたびに、その個体を候補として残す。
 * 既存の候補と同じ捕食者・獲物の組み合わせがある場合は、新しい候補で置き換える。
 *
 * @param candidates 現在の候補リスト
 * @param predatorId 食べた動物の個体ID
 * @param preyId 食べられた動物の個体ID
 * @param now 現在の時刻（ms）
 * @returns 更新後の候補リスト
 */
export function addChainCandidate(
  candidates: ChainCandidate[],
  predatorId: string,
  preyId: string,
  now: number,
  predatorDroppedAt: number,
): ChainCandidate[] {
  // 同じ組み合わせの候補がある場合は置き換える
  const filtered = candidates.filter(
    (c) => !(c.predatorId === predatorId && c.preyId === preyId),
  )
  return [...filtered, { predatorId, preyId, createdAt: now, predatorDroppedAt }]
}

/**
 * 期限切れの候補を除去する（純粋関数）。
 *
 * @param candidates 現在の候補リスト
 * @param now 現在の時刻（ms）
 * @returns 期限切れでない候補だけのリスト
 */
export function removeExpiredCandidates(
  candidates: ChainCandidate[],
  now: number,
): ChainCandidate[] {
  return candidates.filter((c) => now - c.createdAt <= CHAIN.WINDOW_SEC * 1000)
}

/**
 * 連鎖数を計算する。
 *
 * ルール：
 * - 動物が食べたら連鎖の数え始め（1連鎖）。
 * - 前の食べることが起きた時点で、すでに盤面にいて落としていた動物が今食べられる場合のみ連鎖。
 * - 候補が複数ある場合、成立する候補があれば連鎖になる。
 * - 候補は8秒で期限切れ。
 *
 * @param state 現在の状態
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @returns 更新後の連鎖数
 */
export function nextChain(state: ScoreState, now: number, predatorId: string, preyId: string): number {
  if (state.lastEatTime === 0) return 1

  // 候補から今食べられる動物を探す
  const matched = state.chainCandidates.find((c) => c.preyId === preyId)

  if (!matched) {
    // 候補がない、または候補の獲物が今食べられる動物ではない
    return 1
  }

  // 候補の捕食者が今食べる動物と一致するかチェック
  if (matched.predatorId !== predatorId) {
    // 別のカマキリBをトカゲが食べた場合は連鎖にしない
    return 1
  }

  // 候補が期限切れでないかチェック
  if (now - matched.createdAt > CHAIN.WINDOW_SEC * 1000) {
    // 8秒を過ぎたら連鎖にしない
    return 1
  }

  // 連鎖成立：現在の連鎖数+1
  return state.chain + 1
}

/**
 * 連鎖ボーナスを計算する。
 *
 * - 1連鎖：0点（ボーナスなし）
 * - 2連鎖：+500点
 * - 3連鎖：+1500点
 * - 4連鎖：+3000点
 * - 5連鎖以上：+3000点まで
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
export function eatScore(preyTier: number, preyGrowthStage: number, mode: GameMode = 'land'): number {
  // タカ（5段階）は食べられる側いないので、ここには来ない前提
  // 海版は8種類の基本点表（SEA_SCORE.EAT_SCORE）を読む（2026-12-31 追加）
  const base = mode === 'sea'
    ? (SEA_SCORE.EAT_SCORE[preyTier - 1] ?? 0)
    : (T3.EAT_SCORE[preyTier - 1] ?? 0)
  return base * preyGrowthStage
}

/**
 * 育ったときのボーナスを計算する。
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns ボーナス点
 */
export function growBonus(predatorTier: number, mode: GameMode = 'land'): number {
  // 海版は育つボーナス表（SEA_SCORE.GROW_BONUS）を読む（2026-12-31 追加）
  if (mode === 'sea') {
    return SEA_SCORE.GROW_BONUS[predatorTier - 1] ?? 0
  }
  return T3.GROW_BONUS[predatorTier - 1] ?? 0
}

/**
 * 金色になったときのボーナスを計算する（巣立ちボーナスと同じ）。
 * @param predatorTier 食べる側の種類（1〜5）
 * @returns ボーナス点
 */
export function goldenBonus(predatorTier: number, mode: GameMode = 'land'): number {
  return growBonus(predatorTier, mode) * 2
}

/**
 * 食べたあとの状態を計算する（連鎖含む）。
 *
 * ルール：
 * - 動物が食べたら連鎖の数え始め（1連鎖）。
 * - 前の食べることが起きた時点で、すでに盤面にいて落としていた動物が今食べられる場合のみ連鎖。
 * - 候補が複数ある場合、成立する候補があれば連鎖になる。
 * - 候補は8秒で期限切れ。
 * - 食べた得点に連鎖ボーナス（2連鎖+500、3連鎖+1500、4連鎖+3000）を加算する。
 * - 育ちボーナスと金色ボーナスには連鎖ボーナスをかけない（呼び出し側で）。
 * - 獲物が金色の場合（preyIsGolden=true）、食べた点は基本点×GOLDEN.EATEN_SCORE_MULTIPLIER（2倍）。
 *   金色の獲物でも連鎖判定・連鎖候補の追加は通常と同じ流れで行う（2026-12-25 修正）。
 *
 * @param state 現在の点数と連鎖の状態
 * @param preyTier 獲物の種類（1〜4）
 * @param preyGrowthStage 獲物の育ち段階（1〜3）
 * @param now 現在の時刻（ms、performance.now() ベース）
 * @param predatorId 食べる側の個体ID
 * @param preyId 食べられる側の個体ID
 * @param predatorDroppedAt 食べる側の落とした時刻（ms）
 * @param preyIsGolden 獲物が金色かどうか（省略時 false）
 * @returns { state, points, bonus } 更新後の状態と、この食べで入った点数（基本点＋連鎖ボーナス）と連鎖ボーナス
 */
export function recordEat(
  state: ScoreState,
  preyTier: number,
  preyGrowthStage: number,
  now: number,
  predatorId: string,
  preyId: string,
  predatorDroppedAt: number,
  preyIsGolden = false,
  mode: GameMode = 'land',
): { state: ScoreState; points: number; bonus: number } {
  // 期限切れの候補を除去
  const validCandidates = removeExpiredCandidates(state.chainCandidates, now)

  // 今食べられる動物（preyId）が、候補の捕食者（predatorId）と一致するかチェック
  // 例：カマキリAがハエを食べた後、トカゲがカマキリAを食べる
  // 候補：捕食者＝カマキリA、獲物＝ハエ
  // 今回：捕食者＝トカゲ、獲物＝カマキリA
  // 候補の捕食者（カマキリA）と今回の獲物（カマキリA）が一致 → 2連鎖
  const matched = validCandidates.find((c) => c.predatorId === preyId)

  let chain = 1

  if (matched) {
    // 自然な連鎖の条件：次に食べる動物（捕食者）が、食べられる動物（獲物）が落とされる前から盤面にいた場合
    // matched.predatorDroppedAt は「前の食べること」の捕食者（＝今回の獲物）が落とされた時刻
    // predatorDroppedAt は「今回の食べる動物」が落とされた時刻
    // 条件：predatorDroppedAt < matched.predatorDroppedAt（今回の捕食者が前の獲物より前に落とされている）
    if (predatorDroppedAt < matched.predatorDroppedAt) {
      chain = state.chain + 1
    }
  }

  // 基本点。金色の獲物なら2倍（GOLDEN.EATEN_SCORE_MULTIPLIER）
  // 2026-12-31: mode='sea' のときは海版の基本点表（SEA_SCORE）を読む。陸版の点は従来どおり。
  const base = eatScore(preyTier, preyGrowthStage, mode) * (preyIsGolden ? GOLDEN.EATEN_SCORE_MULTIPLIER : 1)
  const bonus = chainBonus(chain)
  const points = base + bonus

  // 新しい候補を追加（今食べた動物の個体を候補として残す）
  const newCandidates = addChainCandidate(validCandidates, predatorId, preyId, now, predatorDroppedAt)

  return {
    state: {
      score: state.score + points,
      chain,
      lastEatTime: now,
      lastEatenAnimalId: preyId,
      lastPredatorId: predatorId,
      chainCandidates: newCandidates,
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
  mode: GameMode = 'land',
): { state: ScoreState; bonus: number } {
  // 2026-12-31: モード対応。海版は SEA_SCORE.GROW_BONUS を読む。陸版は従来どおり。
  const bonus = growBonus(predatorTier, mode)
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
  mode: GameMode = 'land',
): { state: ScoreState; bonus: number } {
  // 2026-12-31: モード対応。海版は育つボーナスの2倍。陸版は従来どおり。
  const bonus = goldenBonus(predatorTier, mode)
  return {
    state: { ...state, score: state.score + bonus },
    bonus,
  }
}

/**
 * 節目の点数（2026-12-24 追加）。
 * 10,000点ごとの節目表示で使う。
 */
export const MILESTONE_STEP = 10000

/**
 * 節目表示の状態（2026-12-24 追加）。
 * 1回のプレイで、各節目は1回だけ表示する。
 */
export interface MilestoneState {
  /** 表示済みの最大の節目（0ならまだ何も表示していない） */
  shown: number
}

/**
 * 節目表示の状態を新規作成する。
 */
export function createMilestoneState(): MilestoneState {
  return { shown: 0 }
}

/**
 * 節目表示の判定（純粋関数、2026-12-24 追加）。
 *
 * ルール：
 * - スコアが節目未満から節目以上へ変わったときだけ表示する。
 * - 1回の加算で複数の節目を越えた場合は、越えた中で一番大きい節目だけを1回表示する。
 * - 各節目は1回のプレイで1回だけ表示する。
 * - 節目表示そのものでは点数を加えない。
 *
 * @param state 現在の節目表示の状態
 * @param prevScore 加算前のスコア
 * @param newScore 加算後のスコア
 * @returns { state, milestone } 更新後の状態と、表示する節目（表示しない場合は null）
 */
export function checkMilestone(
  state: MilestoneState,
  prevScore: number,
  newScore: number,
): { state: MilestoneState; milestone: number | null } {
  // 越えた中で一番大きい節目を求める
  const highest = Math.floor(newScore / MILESTONE_STEP) * MILESTONE_STEP
  // 表示済み以上の節目は表示しない（各節目は1回だけ）
  if (highest <= state.shown) {
    return { state, milestone: null }
  }
  // 節目未満から節目以上へ変わったときだけ表示する
  if (prevScore < highest) {
    return { state: { shown: highest }, milestone: highest }
  }
  return { state, milestone: null }
}

/**
 * 節目の点数を3桁ごとにカンマ区切りの文字列にする（2026-12-24 追加）。
 * 例：10000 → "10,000"
 * @param milestone 節目の点数
 * @returns カンマ区切りの文字列
 */
export function formatMilestone(milestone: number): string {
  return milestone.toLocaleString('en-US')
}