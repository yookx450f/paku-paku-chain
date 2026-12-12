import { SPECIES, ANIMAL_FACING, type SpeciesDef } from '../game/constants'
import { type DifficultyLevel } from './difficulty'

/**
 * 動物の向き（2026-12-12 追加）。
 * 右向き（false）と左向き（true）をランダムに決める。
 */
export interface AnimalFacing {
  /** 左向きかどうか */
  isLeft: boolean
}

/**
 * 動物の向きをランダムに決める（純粋関数）。
 * @param random 0以上1未満の乱数を返す関数
 * @returns 向き（左向きなら isLeft: true）
 */
export function pickFacing(random: () => number = Math.random): AnimalFacing {
  return { isLeft: random() < ANIMAL_FACING.LEFT_FACING_PROBABILITY }
}

/**
 * 盤面上の動物の数を数える（種類ごとの匹数）。
 * @param tiers 盤面上の動物の段階の配列
 * @returns 段階 → 匹数の Map
 */
export function countByTier(tiers: number[]): Map<number, number> {
  const counts = new Map<number, number>()
  for (const tier of tiers) {
    counts.set(tier, (counts.get(tier) ?? 0) + 1)
  }
  return counts
}

/**
 * 救済ルール：次の出現は抽選せず食べる側の動物にするべきか、
 * すべきなら食べる側の段階を返す。
 *
 * ルール：
 * - ある種類が RESCUE_THRESHOLD 匹以上いて、それを食べる側が0匹なら、
 *   次の出現は食べる側の動物にする。
 * - 対象が複数ある場合は、食物連鎖の下の段階（小さい動物側）を優先する。
 * - タカ（5段階）には食べる側がいないので救済の対象外。
 * - 数え方（2026-12-12 修正）：獲物側と食べる側で数え方が違う。
 *   - 獲物側（対象の種類）：金色も含めて数える。
 *     金色の獲物が溜まっているなら救済は働くべき。
 *   - 食べる側（1つ上の段階）：金色を除いて数える。
 *     金色は食べないので、掃除する役にはならない。
 *
 * @param entries 盤面上の動物（段階と金色かどうか）
 * @returns 救済が働くなら食べる側の段階（2〜5）、働かなければ null
 */
export function findRescue(
  entries: { tier: number; isGolden: boolean }[],
  difficulty: DifficultyLevel,
): number | null {
  // 獲物側：金色も含めて数える（金色の獲物が溜まっていれば救済が働く）
  const preyCounts = countByTier(entries.map((e) => e.tier))
  // 食べる側：金色を除いて数える（金色は食べるので掃除する役にならない）
  const predatorCounts = countByTier(
    entries.filter((e) => !e.isGolden).map((e) => e.tier),
  )
  // 下の段階（小さい動物側）から順にチェックする（優先順位）
  for (const species of SPECIES) {
    // タカ（5段階）は食べる側がいないので救済の対象外
    if (species.tier >= SPECIES.length) continue
    const count = preyCounts.get(species.tier) ?? 0
    if (count < difficulty.rescueThreshold) continue
    // それを食べる側（1つ上の段階）の匹数（金色を除いて数える）
    const predatorCount = predatorCounts.get(species.tier + 1) ?? 0
    if (predatorCount === 0) {
      return species.tier + 1
    }
  }
  return null
}

/**
 * 出現抽選：出現率の重み付きランダムで1種類を選ぶ。
 * 純粋関数（乱数を渡してテストできるようにする）。
 *
 * @param random 0以上1未満の乱数を返す関数
 * @returns 選ばれた種類
 */
export function pickSpecies(random: () => number = Math.random, difficulty: DifficultyLevel): SpeciesDef {
  const total = difficulty.rates.reduce((sum, r) => sum + r, 0)
  let r = random() * total
  for (let i = 0; i < SPECIES.length; i++) {
    r -= difficulty.rates[i]
    if (r < 0) return SPECIES[i]
  }
  // 浮動小数の端数対策で最後の種類を返す
  return SPECIES[SPECIES.length - 1]
}

/**
 * 次の動物を決める（救済ルールを適用）。
 *
 * ルール：
 * - 救済が働くなら、抽選せず食べる側の動物にする。
 * - 救済が働かなければ、出現率で抽選する。
 *
 * @param tiers 盤面上の動物の段階の配列
 * @param random 0以上1未満の乱数を返す関数
 * @returns { species, rescued } 選ばれた種類と、救済で決まったか
 */
export function pickNextSpecies(
  entries: { tier: number; isGolden: boolean }[],
  difficulty: DifficultyLevel,
  random: () => number = Math.random,
): { species: SpeciesDef; rescued: boolean } {
  const rescueTier = findRescue(entries, difficulty)
  if (rescueTier !== null) {
    const species = SPECIES.find((s) => s.tier === rescueTier)!
    return { species, rescued: true }
  }
  return { species: pickSpecies(random, difficulty), rescued: false }
}