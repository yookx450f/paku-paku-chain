import { describe, it, expect } from 'vitest'
import { generateSeaweedLayout } from '../seaweed'
import { SEA_BACKGROUND } from '../constants'
import { SEAWEED_KEYS } from '../images'

/**
 * 海草の配置生成のテスト（2027-01-01 追加）。
 * 純粋関数 generateSeaweedLayout のルールを確認する。
 */
describe('generateSeaweedLayout', () => {
  it('本数は SEAWEED_COUNT（7〜9本）の範囲', () => {
    const { min, max } = SEA_BACKGROUND.SEAWEED_COUNT
    for (let i = 0; i < 100; i++) {
      const layout = generateSeaweedLayout(Math.random)
      expect(layout.length).toBeGreaterThanOrEqual(min)
      expect(layout.length).toBeLessThanOrEqual(max)
    }
  })

  it('高さは SEAWEED_HEIGHT_RATIO（0.15〜0.35）の範囲', () => {
    const { min, max } = SEA_BACKGROUND.SEAWEED_HEIGHT_RATIO
    for (let i = 0; i < 100; i++) {
      for (const item of generateSeaweedLayout(Math.random)) {
        expect(item.heightRatio).toBeGreaterThanOrEqual(min)
        expect(item.heightRatio).toBeLessThanOrEqual(max)
      }
    }
  })

  it('位置は 0〜1 の範囲で、種類は3種類すべてが混ざる', () => {
    const layout = generateSeaweedLayout(Math.random)
    const keys = new Set(layout.map((item) => item.key))
    for (const key of SEAWEED_KEYS) {
      expect(keys.has(key)).toBe(true)
    }
    for (const item of layout) {
      expect(item.xRatio).toBeGreaterThanOrEqual(0)
      expect(item.xRatio).toBeLessThan(1)
      expect(typeof item.flipped).toBe('boolean')
      expect(item.phase).toBeGreaterThanOrEqual(0)
      expect(item.phase).toBeLessThan(Math.PI * 2)
    }
  })

  it('同じ乱数なら同じ配置になる（開始時固定の土台）', () => {
    // 乱数を固定する（毎回同じ値を返す）
    let seed = 0.5
    const random = () => seed
    const a = generateSeaweedLayout(random)
    const b = generateSeaweedLayout(random)
    expect(a).toEqual(b)
  })

  it('乱数が違えば配置も違う（リスタートで作り直される）', () => {
    // 複数回試して、少なくとも1回は違う配置になることを確認
    let allSame = true
    for (let i = 0; i < 5; i++) {
      const x = generateSeaweedLayout(Math.random)
      const y = generateSeaweedLayout(Math.random)
      if (JSON.stringify(x) !== JSON.stringify(y)) {
        allSame = false
        break
      }
    }
    expect(allSame).toBe(false)
  })
})