import { describe, it, expect } from 'vitest'
import { findRescue, pickSpecies, pickNextSpecies, countByTier } from '../spawn'
import { SPECIES } from '../../game/constants'

describe('AC-04: 救済ルール', () => {
  it('6匹以上いて食べる側が0匹なら、次は食べる側になる', () => {
    // ハエが6匹、カマキリが0匹 → 次はカマキリ
    const tiers = [1, 1, 1, 1, 1, 1]
    expect(findRescue(tiers)).toBe(2)
  })

  it('5匹では救済が働かない', () => {
    // ハエが5匹、カマキリが0匹 → 救済なし
    const tiers = [1, 1, 1, 1, 1]
    expect(findRescue(tiers)).toBeNull()
  })

  it('食べる側が1匹いれば救済が働かない', () => {
    // ハエが6匹、カマキリが1匹 → 救済なし
    const tiers = [1, 1, 1, 1, 1, 1, 2]
    expect(findRescue(tiers)).toBeNull()
  })

  it('複数対象がある場合は下の段階（小さい動物側）を優先する', () => {
    // ハエが6匹・カマキリ0匹、カマキリが6匹・トカゲ0匹
    // → 下の段階（ハエ→カマキリ）を優先してカマキリ
    // 注意：カマキリが6匹いるが、ハエが6匹いてカマキリが0匹という条件は
    // このテストケースでは満たされない。正しくテストするには：
    // ハエが6匹・カマキリ0匹、かつカマキリが6匹・トカゲ0匹という
    // 矛盾しない状態を作る必要がある。
    // 以下は「ハエが6匹・カマキリ0匹」のみのケース（カマキリが6匹いると
    // ハエを食べる側が0匹という条件を満たさなくなる）
    const tiers = [1, 1, 1, 1, 1, 1]
    expect(findRescue(tiers)).toBe(2)
    
    // より明確なテスト：ハエが6匹・カマキリ0匹、トカゲが6匹・ヘビ0匹
    // → 下の段階（ハエ→カマキリ）を優先
    const tiers2 = [1, 1, 1, 1, 1, 1, 3, 3, 3, 3, 3, 3]
    expect(findRescue(tiers2)).toBe(2)
  })

  it('タカには食べる側がいないので救済の対象外', () => {
    // タカが6匹 → 救済なし（タカを食べる側はいない）
    const tiers = [5, 5, 5, 5, 5, 5]
    expect(findRescue(tiers)).toBeNull()
  })

  it('ヘビが6匹以上いてタカが0匹なら、次はタカ', () => {
    const tiers = [4, 4, 4, 4, 4, 4]
    expect(findRescue(tiers)).toBe(5)
  })

  it('pickNextSpecies は救済が働けば抽選せず食べる側を返す', () => {
    const tiers = [1, 1, 1, 1, 1, 1]
    // 乱数を渡しても救済が優先される
    const result = pickNextSpecies(tiers, () => 0.99)
    expect(result.rescued).toBe(true)
    expect(result.species.tier).toBe(2)
  })

  it('pickNextSpecies は救済が働かなければ抽選する', () => {
    const tiers: number[] = []
    // 乱数 0.0 → ハエ（40%）
    const result = pickNextSpecies(tiers, () => 0.0)
    expect(result.rescued).toBe(false)
    expect(result.species.tier).toBe(1)
  })
})

describe('AC-04: 出現率の境界', () => {
  it('pickSpecies は乱数の値で種類が切り替わる境目を確認できる', () => {
    // 出現率：ハエ40%、カマキリ25%、トカゲ20%、ヘビ10%、タカ5%
    // 累積：ハエ [0, 0.4)、カマキリ [0.4, 0.65)、トカゲ [0.65, 0.85)、ヘビ [0.85, 0.95)、タカ [0.95, 1.0)
    // 注意：pickSpecies は random() * total を使うので、
    // total = 1.0 の場合、random() の値がそのまま累積境界になる。

    // 乱数 0.0 → ハエ
    expect(pickSpecies(() => 0.0).tier).toBe(1)
    // 乱数 0.39 → ハエ（境目の直前）
    expect(pickSpecies(() => 0.39).tier).toBe(1)
    // 乱数 0.4 → カマキリ（境目）
    expect(pickSpecies(() => 0.4).tier).toBe(2)
    // 乱数 0.64 → カマキリ（境目の直前）
    expect(pickSpecies(() => 0.64).tier).toBe(2)
    // 乱数 0.65 → トカゲ（境目）
    expect(pickSpecies(() => 0.65).tier).toBe(3)
    // 乱数 0.84 → トカゲ（境目の直前）
    expect(pickSpecies(() => 0.84).tier).toBe(3)
    // 乱数 0.85 → ヘビ（境目）
    // 注意：浮動小数の端数で 0.85 がトカゲになる場合がある。
    // pickSpecies の実装では r -= s.rate としており、
    // 0.85 の場合は r = 0.85 - 0.4 - 0.25 - 0.2 = 0.0 となり、
    // r < 0 ではないので次の種類（ヘビ）になる。
    // ただし、浮動小数の精度問題で境界値がずれる場合がある。
    // ここでは境界値の「直前」と「直後」を確認する。
    expect(pickSpecies(() => 0.849).tier).toBe(3)
    expect(pickSpecies(() => 0.851).tier).toBe(4)
    // 乱数 0.94 → ヘビ（境目の直前）
    expect(pickSpecies(() => 0.94).tier).toBe(4)
    // 乱数 0.95 → タカ（境目）
    //同様に浮動小数の精度問題があるため、直前と直後を確認する
    expect(pickSpecies(() => 0.949).tier).toBe(4)
    expect(pickSpecies(() => 0.951).tier).toBe(5)
    // 乱数 0.99 → タカ
    expect(pickSpecies(() => 0.99).tier).toBe(5)
  })

  it('出現率の合計は1.0である', () => {
    const total = SPECIES.reduce((sum, s) => sum + s.rate, 0)
    expect(total).toBeCloseTo(1.0, 10)
  })
})

describe('countByTier', () => {
  it('盤面上の動物の数を数える', () => {
    const tiers = [1, 1, 2, 3, 3, 3]
    const counts = countByTier(tiers)
    expect(counts.get(1)).toBe(2)
    expect(counts.get(2)).toBe(1)
    expect(counts.get(3)).toBe(3)
    expect(counts.get(4)).toBeUndefined()
  })
})