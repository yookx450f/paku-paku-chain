import { describe, it, expect } from 'vitest'
import { FLY_FLAP_INTERVAL_MS } from '../constants'

describe('ハエの羽ばたき計算', () => {
  it('flapOffset = 0 の場合、対応表どおりに切り替わる', () => {
    // 0ミリ秒 → flapIndex = 0
    expect(Math.floor((0 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 499ミリ秒 → flapIndex = 0
    expect(Math.floor((499 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 500ミリ秒 → flapIndex = 1
    expect(Math.floor((500 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 999ミリ秒 → flapIndex = 1
    expect(Math.floor((999 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 1000ミリ秒 → flapIndex = 0
    expect(Math.floor((1000 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 1499ミリ秒 → flapIndex = 0
    expect(Math.floor((1499 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 1500ミリ秒 → flapIndex = 1
    expect(Math.floor((1500 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
  })

  it('flapOffset がずれると、切り替えタイミングがずれる', () => {
    // flapOffset = 250 の場合
    // 0ミリ秒 → flapIndex = 0
    expect(Math.floor((0 + 250) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 249ミリ秒 → flapIndex = 0
    expect(Math.floor((249 + 250) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 250ミリ秒 → flapIndex = 1
    expect(Math.floor((250 + 250) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 749ミリ秒 → flapIndex = 1
    expect(Math.floor((749 + 250) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 750ミリ秒 → flapIndex = 0
    expect(Math.floor((750 + 250) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
  })

  it('上→下→上に戻るまで約1秒かかる', () => {
    // flapOffset = 0 の場合
    // 0ミリ秒: flapIndex = 0（上）
    // 500ミリ秒: flapIndex = 1（下）
    // 1000ミリ秒: flapIndex = 0（上）
    const flap0 = Math.floor((0 + 0) / FLY_FLAP_INTERVAL_MS) % 2
    const flap500 = Math.floor((500 + 0) / FLY_FLAP_INTERVAL_MS) % 2
    const flap1000 = Math.floor((1000 + 0) / FLY_FLAP_INTERVAL_MS) % 2
    
    expect(flap0).toBe(0) // 上
    expect(flap500).toBe(1) // 下
    expect(flap1000).toBe(0) // 上（1秒後）
  })
})