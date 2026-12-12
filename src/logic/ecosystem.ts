import type Matter from 'matter-js'
import { ECOSYSTEM, EAT_CONTACT_SECONDS, GOLDEN_EAGLE, type SpeciesDef } from '../game/constants'
import type { AnimalBody } from '../game/physics'

/**
 * 動物の状態（ロジック側で管理する状態）
 */
export interface AnimalState {
  /** 種類 */
  species: SpeciesDef
  /** 育ち段階（1〜3） */
  growthStage: number
  /** 消化中かどうか */
  isDigesting: boolean
  /** 消化終了時刻（performance.now() ベース、0なら消化中ではない） */
  digestionEndTime: number
  /** 金の鷹かどうか（タカが最大段階で食べると true になる） */
  isGolden: boolean
}

/**
 * 食べる関係を判定する。
 * @param predatorTier 食べる側の段階（1〜5）
 * @param preyTier 食べられる側の段階（1〜5）
 * @returns 食べる側が食べられる側を食べられるなら true
 */
export function canEat(predatorTier: number, preyTier: number): boolean {
  // 「ちょうど1つ下の段階」だけを食べる
  return predatorTier === preyTier + 1
}

/**
 * 食べた後の状態を計算する。
 * 1回食べるごとに一段育つ。最大段階（3）でもう1回食べると巣立ち。
 * @param state 食べる側の現在の状態
 * @param preyGrowthStage 獲物の育ち段階（消化時間の計算に使用）
 * @param now 現在の時刻（performance.now() ベース）
 * @returns { newState, grew, fledged }  newState: 新しい状態、grew: 一段育ったか、fledged: 巣立ったか
 */
export function processEating(
  state: AnimalState,
  preyGrowthStage: number,
  now: number,
): { newState: AnimalState; grew: boolean; fledged: boolean; turnedGolden: boolean } {
  // 金の鷹は食べない（食べる側・獲物どちらの判定でも除外する前提。
  // 呼び出し側で除外されているが、防御的に true を返さない）
  if (state.isGolden) {
    return {
      newState: state,
      grew: false,
      fledged: false,
      turnedGolden: false,
    }
  }

  // 最大段階（3）で食べる場合は巣立ち
  if (state.growthStage >= ECOSYSTEM.MAX_GROWTH_STAGE) {
    // タカは巣立ちずみに「金の鷹」になって盤面に残る
    if (state.species.tier === 5) {
      return {
        newState: { ...state, isGolden: true },
        grew: false,
        fledged: false,
        turnedGolden: true,
      }
    }
    return {
      newState: state,
      grew: false,
      fledged: true,
      turnedGolden: false,
    }
  }

  // 1回食べるごとに一段育つ
  const newGrowthStage = state.growthStage + 1
  const grew = true

  const digestionTime =
    ECOSYSTEM.DIGESTION_TIME_SEC[preyGrowthStage - 1] * 1000 // ミリ秒

  return {
    newState: {
      species: state.species,
      growthStage: newGrowthStage,
      isDigesting: true,
      digestionEndTime: now + digestionTime,
      isGolden: false,
    },
    grew,
    fledged: false,
    turnedGolden: false,
  }
}

/**
 * 消化が完了しているか判定する。
 * @param state 動物の状態
 * @param now 現在の時刻（performance.now() ベース）
 * @returns 消化が完了していれば true
 */
export function isDigestionComplete(state: AnimalState, now: number): boolean {
  if (!state.isDigesting) return true
  return now >= state.digestionEndTime
}

/**
 * 消化状態を更新する（消化が完了していれば isDigesting を false にする）。
 * @param state 動物の状態
 * @param now 現在の時刻（performance.now() ベース）
 * @returns 更新された状態
 */
export function updateDigestion(state: AnimalState, now: number): AnimalState {
  if (state.isDigesting && isDigestionComplete(state, now)) {
    return {
      ...state,
      isDigesting: false,
      digestionEndTime: 0,
    }
  }
  return state
}

/**
 * 半径を計算する。
 * @param species 種類
 * @param growthStage 育ち段階（1〜3）
 * @param isGolden 金の鷹かどうか（true なら一段大きくする）
 * @returns 半径
 */
export function calculateRadius(species: SpeciesDef, growthStage: number, isGolden: boolean = false): number {
  let radius = species.radius
  for (let i = 1; i < growthStage; i++) {
    radius *= ECOSYSTEM.GROWTH_MULTIPLIER
  }
  // 金の鷹は最大段階のタカより一段大きくする
  if (isGolden) {
    radius *= GOLDEN_EAGLE.RADIUS_MULTIPLIER
  }
  return radius
}

/**
 * 2つの円が触れているか判定する。
 * 中心間距離が半径の和以下（COLLISION_TOLERANCE の余裕を持たせる）なら触れている。
 * @param a 動物A
 * @param b 動物B
 * @returns 触れていれば true
 */
export function areTouching(a: AnimalBody, b: AnimalBody): boolean {
  const dx = a.body.position.x - b.body.position.x
  const dy = a.body.position.y - b.body.position.y
  const distance = Math.sqrt(dx * dx + dy * dy)
  const sumRadii = a.radius + b.radius
  return distance <= sumRadii + ECOSYSTEM.COLLISION_TOLERANCE
}

/**
 * 食べる側が食べられる獲物を探す。
 * 触れている獲物が複数いる場合、最も近い1匹を返す。
 * @param predator 食べる側の動物
 * * @param preyList 獲物の候補リスト
 * @returns 食べるべき獲物（見つからなければ null）
 */
export function findNearestPrey(predator: AnimalBody, preyList: AnimalBody[]): AnimalBody | null {
  // 金の鷹は食べる側にも獲物にもならない
  if (predator.state.isGolden) return null

  let nearest: AnimalBody | null = null
  let minDistance = Infinity

  for (const prey of preyList) {
    // 同じ動物は食べない
    if (predator.body === prey.body) continue

    // 金の鷹は食べられない
    if (prey.state.isGolden) continue

    // 食べられる関係かチェック
    if (!canEat(predator.state.species.tier, prey.state.species.tier)) continue
    
    // 触れているかチェック
    if (!areTouching(predator, prey)) continue
    
    // 距離を計算
    const dx = predator.body.position.x - prey.body.position.x
    const dy = predator.body.position.y - prey.body.position.y
    const distance = Math.sqrt(dx * dx + dy * dy)
    
    // 最も近い獲物を選ぶ
    if (distance < minDistance) {
      minDistance = distance
      nearest = prey
    }
  }

  return nearest
}

/**
 * 新しい動物の状態を作成する。
 * @param species 種類
 * @returns 動物の状態
 */
export function createAnimalState(species: SpeciesDef): AnimalState {
  return {
    species,
    growthStage: 1,
    isDigesting: false,
    digestionEndTime: 0,
    isGolden: false,
  }
}

/**
 * 食べる側ごとの「獲物への接触計測」の状態。
 * 0.2秒続けて触れていないと食べない、という手触り作りのために使う。
 */
export interface ContactTracker {
  /** 今触れている獲物の Body（いなければ null） */
  preyBody: Matter.Body | null
  /** その獲物に触れ始めた時刻（performance.now() ベース、ms） */
  since: number
}

/**
 * 接触計測の状態を新規作成する。
 */
export function createContactTracker(): ContactTracker {
  return { preyBody: null, since: 0 }
}

/**
 * 接触計測を更新する。純粋関数（新しいオブジェクトを返す）。
 *
 * ルール:
 * - 今触れている獲物（prey）が前と変わったら、計測をリセットして anew にし直す。
 * - 前と同じ獲物に触れ続けているなら、経過時間を積み上げる。
 * - 離れていたら（prey が null）計測をリセットする。
 *
 * @param tracker 現在の計測状態
 * @param prey 今フレームで触れている獲物（いなければ null）
 * @param now 現在の時刻（performance.now() ベース、ms）
 * @returns { tracker, elapsedMs } 更新後の計測状態と経過時間（ms）
 */
export function updateContact(
  tracker: ContactTracker,
  prey: AnimalBody | null,
  now: number,
): { tracker: ContactTracker; elapsedMs: number } {
  if (prey === null) {
    // 離れたらリセット
    return { tracker: createContactTracker(), elapsedMs: 0 }
  }

  if (tracker.preyBody === prey.body) {
    // 同じ獲物に触れ続けている
    return { tracker, elapsedMs: now - tracker.since }
  }

  // 別の獲物（または初回）に触れた → 計測し直す
  return {
    tracker: { preyBody: prey.body, since: now },
    elapsedMs: 0,
  }
}

/**
 * 接触が EAT_CONTACT_SECONDS 続いたかどうかを判定する。
 * @param elapsedMs 経過時間（ms）
 * @returns 0.2秒以上続いていれば true
 */
export function isContactLongEnough(elapsedMs: number): boolean {
  return elapsedMs >= EAT_CONTACT_SECONDS * 1000
}

/**
 * 食べる側が「今触れている」獲物を探す。
 * findNearestPrey と同じく、食べられる関係かつ触れている獲物のうち最も近い1匹を返す。
 * 消化中かどうかはここでは判定しない（呼び出し側で isDigesting を見る）。
 *
 * @param predator 食べる側の動物
 * @param preyList 獲物の候補リスト
 * @returns 今触れている最も近い獲物（見つからなければ null）
 */
export function findTouchingPrey(predator: AnimalBody, preyList: AnimalBody[]): AnimalBody | null {
  return findNearestPrey(predator, preyList)
}