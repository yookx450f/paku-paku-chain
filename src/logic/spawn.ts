import { SPECIES, SEA_SPECIES, ANIMAL_FACING, type SpeciesDef, type SeaSpeciesDef } from '../game/constants'
import { type DifficultyLevel } from './difficulty'

/**
 * モード（2026-12-31 追加）。
 * 'land': 陸版（従来どおり）。'sea': 海版（シー）。
 * 海版は種・出現率・大きさ・得点の表が別。遊び・連鎖・終了判定・物理は陸版と同じ。
 */
export type GameMode = 'land' | 'sea'

/**
 * モードごとの出現抽選・救済で使う「種類テーブル」。
 * 陸版は SPECIES（5種類）、海版は SEA_SPECIES（8種類）。
 * 段階はどちらも 1 始まりで、1つ下を食べると育つ仕組みは共通。
 */
export function speciesTable(mode: GameMode): { name: string; tier: number }[] {
  if (mode === 'sea') {
    return SEA_SPECIES.map((s) => ({ name: s.name, tier: s.tier }))
  }
  return SPECIES.map((s) => ({ name: s.name, tier: s.tier }))
}

/**
 * モードごとの出現率テーブル（%）。
 * 陸版は難易度段階ごとの rates（既存のまま）、海版は SEA_SPECIES の ratePercent（Lv1 固定の初期案）。
 * 海版の出現率は表から読める値にしてあり、遊んで調整できる。
 */
export function ratesFor(mode: GameMode, difficulty: DifficultyLevel): number[] {
  if (mode === 'sea') {
    return SEA_SPECIES.map((s) => s.ratePercent)
  }
  return difficulty.rates as unknown as number[]
}

/**
 * 出現抽選（モード対応、2026-12-31 追加）。
 * 陸版は既存の pickSpecies(random, difficulty) と同じ重み付き抽選。
 */
export function pickSpeciesForMode(
  mode: GameMode,
  random: () => number,
  difficulty: DifficultyLevel,
): SpeciesDef | SeaSpeciesDef {
  const rates = ratesFor(mode, difficulty)
  const total = rates.reduce((sum, r) => sum + r, 0)
  let r = random() * total
  if (mode === 'sea') {
    for (let i = 0; i < SEA_SPECIES.length; i++) {
      r -= rates[i]
      if (r < 0) return SEA_SPECIES[i]
    }
    return SEA_SPECIES[SEA_SPECIES.length - 1]
  }
  for (let i = 0; i < SPECIES.length; i++) {
    r -= rates[i]
    if (r < 0) return SPECIES[i]
  }
  return SPECIES[SPECIES.length - 1]
}

/**
 * 救済ルール（モード対応、2026-12-31 追加）。
 * 陸版の findRescue と同じ考え方を、海版は8種類に広げて使う。
 * - ある種類が rescueThreshold 匹以上いて、それを食べる側が0匹なら、次は食べる側。
 * - 対象が複数ある場合は下の段階（小さい動物側）を優先。
 * - 一番上の種類（陸版タカ／海版シャチ）は食べる側がいないので対象外。
 */
export function findRescueForMode(
  mode: GameMode,
  entries: { tier: number; isGolden: boolean }[],
  difficulty: DifficultyLevel,
): number | null {
  const preyCounts = countByTier(entries.map((e) => e.tier))
  const predatorCounts = countByTier(
    entries.filter((e) => !e.isGolden).map((e) => e.tier),
  )
  const table = speciesTable(mode)
  for (const species of table) {
    if (species.tier >= table.length) continue
    const count = preyCounts.get(species.tier) ?? 0
    if (count < difficulty.rescueThreshold) continue
    const predatorCount = predatorCounts.get(species.tier + 1) ?? 0
    if (predatorCount === 0) {
      return species.tier + 1
    }
  }
  return null
}

/**
 * 次の動物を決める（モード対応、2026-12-31 追加）。
 * 救済が働けば抽選せず食べる側、そうでなければ出現率で抽選。
 */
export function pickNextSpeciesForMode(
  mode: GameMode,
  entries: { tier: number; isGolden: boolean }[],
  difficulty: DifficultyLevel,
  random: () => number = Math.random,
): { species: SeaSpeciesDef | SpeciesDef; rescued: boolean } {
  const rescueTier = findRescueForMode(mode, entries, difficulty)
  if (rescueTier !== null) {
    if (mode === 'sea') {
      const species = SEA_SPECIES.find((s) => s.tier === rescueTier)!
      return { species, rescued: true }
    }
    const species = SPECIES.find((s) => s.tier === rescueTier)!
    return { species, rescued: true }
  }
  return { species: pickSpeciesForMode(mode, random, difficulty), rescued: false }
}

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