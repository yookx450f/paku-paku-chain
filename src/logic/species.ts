import { SPECIES, type SpeciesDef } from '../game/constants'

/**
 * 出現抽選：出現率の重み付きランダムで1種類を選ぶ。
 * 純粋関数（乱数を渡してテストできるようにする）。
 */
export function pickSpecies(random: () => number = Math.random): SpeciesDef {
  const total = SPECIES.reduce((sum, s) => sum + s.rate, 0)
  let r = random() * total
  for (const s of SPECIES) {
    r -= s.rate
    if (r < 0) return s
  }
  // 浮動小数の端数対策で最後の種類を返す
  return SPECIES[SPECIES.length - 1]
}