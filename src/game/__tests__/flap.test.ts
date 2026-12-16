import { describe, it, expect } from 'vitest'
import { FLY_FLAP_INTERVAL_MS } from '../constants'

describe('ハエの羽ばたき計算', () => {
  it('flapOffset = 0 の場合、対応表どおりに切り替わる', () => {
    // 0ミリ秒 → flapIndex = 0
    expect(Math.floor((0 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 299ミリ秒 → flapIndex = 0
    expect(Math.floor((299 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 300ミリ秒 → flapIndex = 1
    expect(Math.floor((300 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 599ミリ秒 → flapIndex = 1
    expect(Math.floor((599 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 600ミリ秒 → flapIndex = 0
    expect(Math.floor((600 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 899ミリ秒 → flapIndex = 0
    expect(Math.floor((899 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 900ミリ秒 → flapIndex = 1
    expect(Math.floor((900 + 0) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
  })

  it('flapOffset がずれると、切り替えタイミングがずれる', () => {
    // flapOffset = 150 の場合
    // 0ミリ秒 → flapIndex = 0
    expect(Math.floor((0 + 150) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 149ミリ秒 → flapIndex = 0
    expect(Math.floor((149 + 150) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
    // 150ミリ秒 → flapIndex = 1
    expect(Math.floor((150 + 150) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 449ミリ秒 → flapIndex = 1
    expect(Math.floor((449 + 150) / FLY_FLAP_INTERVAL_MS) % 2).toBe(1)
    // 450ミリ秒 → flapIndex = 0
    expect(Math.floor((450 + 150) / FLY_FLAP_INTERVAL_MS) % 2).toBe(0)
  })

  it('上→下→上に戻るまで約600ミリ秒かかる', () => {
    // flapOffset = 0 の場合
    // 0ミリ秒: flapIndex = 0（上）
    // 300ミリ秒: flapIndex = 1（下）
    // 600ミリ秒: flapIndex = 0（上）
    const flap0 = Math.floor((0 + 0) / FLY_FLAP_INTERVAL_MS) % 2
    const flap300 = Math.floor((300 + 0) / FLY_FLAP_INTERVAL_MS) % 2
    const flap600 = Math.floor((600 + 0) / FLY_FLAP_INTERVAL_MS) % 2
    
    expect(flap0).toBe(0) // 上
    expect(flap300).toBe(1) // 下
    expect(flap600).toBe(0) // 上（600ms後）
  })
})