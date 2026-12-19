import { ECOSYSTEM, EAT_FACING, GOLDEN, EAT_GRACE_SEC, HAWK_PHYSICS_RADIUS_RATIO, type SpeciesDef } from '../game/constants'
import type { AnimalBody } from '../game/physics'
import type { AnimalFacing } from './spawn'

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
  /** 口向き（ラジアン）。正面（向かって右）は 0 */
  mouthAngle: number
  /** 落とした時刻（performance.now() ベース）。猶予判定に使う */
  droppedAt: number
  /** 向き（2026-12-12 追加）。左向きなら絵を左右反転して表示する */
  facing: AnimalFacing
  /** 個体ID（2026-12-19 追加）。連鎖判定で同じ個体かを識別するために使う */
  id: string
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
 * 1回食べるごとに一段育つ。最大段階（3）でもう1回食べると金色になる。
 * @param state 食べる側の現在の状態
 * @param preyGrowthStage 獲物の育ち段階（消化時間の計算に使用）
 * @param now 現在の時刻（performance.now() ベース）
 * @returns { newState, grew, turnedGolden }  newState: 新しい状態、grew: 一段育ったか、turnedGolden: 金色になったか
 */
export function processEating(
  state: AnimalState,
  preyGrowthStage: number,
  now: number,
): { newState: AnimalState; grew: boolean; turnedGolden: boolean } {
  // 金色の動物は食べない（食べる側・獲物どちらの判定でも除外する前提。
  // 呼び出し側で除外されているが、防御的に true を返さない）
  if (state.isGolden) {
    return {
      newState: state,
      grew: false,
      turnedGolden: false,
    }
  }

  // 最大段階（3）で食べる場合は金色になる
  if (state.growthStage >= ECOSYSTEM.MAX_GROWTH_STAGE) {
    return {
      newState: { ...state, isGolden: true },
      grew: false,
      turnedGolden: true,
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
      mouthAngle: state.mouthAngle,
      droppedAt: state.droppedAt,
      facing: state.facing,
      id: state.id,
    },
    grew,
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
 * @param isGolden 金色かどうか（true なら一段大きくする）
 * @returns 半径
 */
export function calculateRadius(species: SpeciesDef, growthStage: number, isGolden: boolean = false): number {
  let radius = species.radius
  for (let i = 1; i < growthStage; i++) {
    radius *= ECOSYSTEM.GROWTH_MULTIPLIER
  }
  // 金色の動物は最大段階より一段大きくする
  if (isGolden) {
    radius *= GOLDEN.RADIUS_MULTIPLIER
  }
  // タカは物理判定の半径を85%にする（2026-12-17 追加、0.9→0.85に変更）
  if (species.name === 'タカ') {
    radius *= HAWK_PHYSICS_RADIUS_RATIO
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
 *
 * 金色の動物の扱い（2026-12-12 修正）：
 * - 金色の動物は「食べる側」にならない（食べるのは止める）。
 * - 金色の動物も「獲物」になる。ただし金の鷹だけは食われない。
 *
 * @param predator 食べる側の動物
 * @param preyList 獲物の候補リスト
 * @returns 食べるべき獲物（見つからなければ null）
 */
export function findNearestPrey(predator: AnimalBody, preyList: AnimalBody[]): AnimalBody | null {
  // 金色の動物は食べる側にならない（食べるのは止める）
  if (predator.state.isGolden) return null

  let nearest: AnimalBody | null = null
  let minDistance = Infinity

  for (const prey of preyList) {
    // 同じ動物は食べない
    if (predator.body === prey.body) continue

    // 金の鷹だけは食われない（他の金色の動物は食われる）
    if (prey.name === '金の鷹') continue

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
export function createAnimalState(
  species: SpeciesDef,
  droppedAt: number = 0,
  facing: AnimalFacing = { isLeft: false },
): AnimalState {
  // 左向きの動物は、口が左を向いた状態から回り始める（2026-12-12 追加）
  const initialMouthAngle = facing.isLeft
    ? EAT_FACING.FRONT_ANGLE + Math.PI
    : EAT_FACING.FRONT_ANGLE
  return {
    species,
    growthStage: 1,
    isDigesting: false,
    digestionEndTime: 0,
    isGolden: false,
    mouthAngle: initialMouthAngle,
    droppedAt,
    facing,
    id: `${species.name}-${Math.random().toString(36).substring(2, 15)}`,
  }
}

/**
 * 落とした直後の猶予中かどうかを判定する。
 * @param state 動物の状態
 * @param now 現在の時刻（performance.now() ベース）
 * @returns 猶予中なら true
 */
export function isInGracePeriod(state: AnimalState, now: number): boolean {
  return now - state.droppedAt < EAT_GRACE_SEC * 1000
}

/**
 * 角度を -π〜π の範囲に正規化する。
 * @param angle ラジアン
 * @returns -π 以上 π 未満の角度
 */
export function normalizeAngle(angle: number): number {
  let a = angle
  while (a >= Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

/**
 * 食べる側から獲物への方向（ラジアン）を計算する。
 * 正面は向かって右（0 ラジアン）。Canvas 座標は y が下向きなので、
 * atan2(dy, dx) の dy 反転なしでそのまま角度になる。
 * @param predator 食べる側の位置
 * @param prey 獲物の位置
 * @returns 食べる側から見た獲物の方向（ラジアン、-π〜π）
 */
export function angleToPrey(
  predator: { x: number; y: number },
  prey: { x: number; y: number },
): number {
  return normalizeAngle(Math.atan2(prey.y - predator.y, prey.x - predator.x))
}

/**
 * 現在の口向きから目標角度へ向かって1ステップ回ったあとの角度を返す。
 * 回転方向は「差が短い方」（最短回転）。
 * @param currentAngle 現在の口向き（ラジアン）
 * @param targetAngle 目標角度（ラジアン）
 * @param maxStep 1ステップで回れる最大角度（ラジアン）
 * @returns 回ったあとの角度（-π〜π に正規化）
 */
export function stepTowardAngle(
  currentAngle: number,
  targetAngle: number,
  maxStep: number,
): number {
  const diff = normalizeAngle(targetAngle - currentAngle)
  if (Math.abs(diff) <= maxStep) return normalizeAngle(targetAngle)
  return normalizeAngle(currentAngle + Math.sign(diff) * maxStep)
}

/**
 * 口が相手の方向を向いているか判定する。
 * 角度の差が FACE_TOLERANCE（15度）以内なら true。
 * @param mouthAngle 口向き（ラジアン）
 * @param preyAngle 獲物の方向（ラジアン）
 * @returns 向き合っていれば true
 */
export function isFacingPrey(mouthAngle: number, preyAngle: number): boolean {
  const diff = Math.abs(normalizeAngle(preyAngle - mouthAngle))
  return diff <= EAT_FACING.FACE_TOLERANCE
}

/**
 * 食べる側ごとの「口向き」の状態。
 * 接触時間ではなく口の向きで食べる判定を行うために使う。
 */
export interface MouthFacing {
  /** 現在の口向き（ラジアン）。正面（向かって右）は 0 */
  angle: number
}

/**
 * 口向きの状態を新規作成する（正面＝右を向く）。
 */
export function createMouthFacing(): MouthFacing {
  return { angle: EAT_FACING.FRONT_ANGLE }
}

/**
 * 口向きを更新する。純粋関数（新しいオブジェクトを返す）。
 *
 * ルール:
 * - 消化中は正面（右）を向く。
 * - 狙っている獲物がいれば、その方向へ毎秒 TURN_SPEED で回る。
 * - 獲物がいなければ正面（右）へ戻る。
 *
 * @param facing 現在の口向き
 * @param preyAngle 狙っている獲物の方向（ラジアン、いなければ null）
 * @param isDigesting 消化中かどうか
 * @param dtSec フレーム時間（秒）
 * @returns 更新後の口向き
 */
export function updateMouthFacing(
  facing: MouthFacing,
  preyAngle: number | null,
  isDigesting: boolean,
  dtSec: number,
  isLeftFacing: boolean = false,
): MouthFacing {
  // 左向きの動物は正面が左（π）、右向きの動物は正面が右（0）
  const frontAngle = isLeftFacing ? EAT_FACING.FRONT_ANGLE + Math.PI : EAT_FACING.FRONT_ANGLE
  const target = isDigesting || preyAngle === null
    ? frontAngle
    : preyAngle
  const maxStep = EAT_FACING.TURN_SPEED * dtSec
  return { angle: stepTowardAngle(facing.angle, target, maxStep) }
}

/**
 * 食べる側が「今狙っている」獲物を探す。
 * 食べられる関係で触れている獲物のうち、最も近い1匹を返す。
 * 消化中かどうかはここでは判定しない（呼び出し側で isDigesting を見る）。
 *
 * @param predator 食べる側の動物
 * @param preyList 獲物の候補リスト
 * @returns 今触れている最も近い獲物（見つからなければ null）
 */
export function findTouchingPrey(predator: AnimalBody, preyList: AnimalBody[]): AnimalBody | null {
  return findNearestPrey(predator, preyList)
}

/**
 * 口向き（mouthAngle）から絵の表示回転角を計算する純粋関数（2026-12-13 追加）。
 *
 * 背景：
 * - 判定側の mouthAngle は「向かって右 = 0」の世界角度。
 * - 絵の元画像は口が右向き。左向き表示は左右反転（scaleX(-1)）で作る。
 * - 左右反転した絵を回転角 φ で回すと、口の向きは φ + π になる。
 *   口を mouthAngle の方向へ向けたいので、φ = mouthAngle + π とする。
 *   （φ = mouthAngle - π でも同じ向き。2π の差。）
 *
 * 変換ルール：
 * - 右向き（isLeft=false）：rotation = mouthAngle（今までどおり）
 * - 左向き（isLeft=true）：rotation = mouthAngle + π
 *
 * @param mouthAngle 口向き（ラジアン、向かって右 = 0）
 * @param isLeft 左向きかどうか
 * @returns 絵の回転角（ラジアン）
 */
export function calculateDisplayRotation(mouthAngle: number, isLeft: boolean): number {
  return isLeft ? mouthAngle + Math.PI : mouthAngle
}