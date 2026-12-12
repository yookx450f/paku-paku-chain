import { describe, it, expect } from 'vitest'
import { createStockState, depositOrSwap, afterDrop } from '../stock'
import { SPECIES } from '../../game/constants'

describe('AC-05: ストックの入れ替え', () => {
  it('預け場所が空のときは、今の動物を預けてNextを今の動物にする', () => {
    const stock = createStockState()
    const current = SPECIES[0] // ハエ
    const result = depositOrSwap(stock, current, { isLeft: false })
    expect(result.stock.stored).toBe(current)
    expect(result.swapped).toBe(false)
  })

  it('預け場所が埋まっているときは、入れ替えができる（1回目）', () => {
    let stock = createStockState()
    const current1 = SPECIES[0] // ハエ
    // 1回目の預け入れ
    stock = depositOrSwap(stock, current1, { isLeft: false }).stock
    expect(stock.stored).toBe(current1)
    expect(stock.canSwap).toBe(true)

    // 入れ替え（2匹目を預ける）
    const current2 = SPECIES[1] // カマキリ
    const result = depositOrSwap(stock, current2, { isLeft: false })
    expect(result.swapped).toBe(true)
    expect(result.stock.stored).toBe(current2)
    expect(result.stock.canSwap).toBe(false)
  })

  it('入れ替えは1回落とすごとに1回まで（2回目はできない）', () => {
    let stock = createStockState()
    const current1 = SPECIES[0] // ハエ
    stock = depositOrSwap(stock, current1, { isLeft: false }).stock

    // 1回目の入れ替え
    const current2 = SPECIES[1] // カマキリ
    const result1 = depositOrSwap(stock, current2, { isLeft: false })
    expect(result1.swapped).toBe(true)
    stock = result1.stock

    // 2回目の入れ替えはできない
    const current3 = SPECIES[2] // トカゲ
    const result2 = depositOrSwap(stock, current3, { isLeft: false })
    expect(result2.swapped).toBe(false)
    expect(result2.stock.stored).toBe(current2) // 変わらない
  })

  it('落としたら入れ替え可能になる（canSwap が true に戻る）', () => {
    let stock = createStockState()
    const current1 = SPECIES[0] // ハエ
    stock = depositOrSwap(stock, current1, { isLeft: false }).stock

    // 入れ替え
    const current2 = SPECIES[1] // カマキリ
    stock = depositOrSwap(stock, current2, { isLeft: false }).stock
    expect(stock.canSwap).toBe(false)

    // 落とした → canSwap が true に戻る
    stock = afterDrop(stock)
    expect(stock.canSwap).toBe(true)

    // 再度入れ替えできる
    const current3 = SPECIES[2] // トカゲ
    const result = depositOrSwap(stock, current3, { isLeft: false })
    expect(result.swapped).toBe(true)
  })

  it('預け場所が空のときは入れ替えではない（swapped=false）', () => {
    const stock = createStockState()
    const current = SPECIES[0] // ハエ
    const result = depositOrSwap(stock, current, { isLeft: false })
    expect(result.swapped).toBe(false)
    expect(result.stock.stored).toBe(current)
  })
})