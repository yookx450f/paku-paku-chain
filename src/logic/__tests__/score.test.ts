import { describe, it, expect } from 'vitest'
import {
  createScoreState,
  recordEat,
  recordGrow,
  recordGolden,
  goldenEatenScore,
  nextChain,
  chainBonus,
  eatScore,
  growBonus,
  goldenBonus,
} from '../score'
import { GOLDEN, CHAIN } from '../../game/constants'

describe('点数：食べた点数（種類×育ち段階）', () => {
  it('ハエ（10点）×育ち段階1 = 10点', () => {
    expect(eatScore(1, 1)).toBe(10)
  })

  it('ハエ（10点）×育ち段階2 = 20点', () => {
    expect(eatScore(1, 2)).toBe(20)
  })

  it('ハエ（10点）×育ち段階3 = 30点', () => {
    expect(eatScore(1, 3)).toBe(30)
  })

  it('カマキリ（30点）×育ち段階1 = 30点', () => {
    expect(eatScore(2, 1)).toBe(30)
  })

  it('トカゲ（60点）×育ち段階2 = 120点', () => {
    expect(eatScore(3, 2)).toBe(120)
  })

  it('ヘビ（100点）×育ち段階3 = 300点', () => {
    expect(eatScore(4, 3)).toBe(300)
  })
})

describe('点数：育ったときのボーナス', () => {
  it('ハエが育った = 50点', () => {
    expect(growBonus(1)).toBe(50)
  })

  it('カマキリが育った = 100点', () => {
    expect(growBonus(2)).toBe(100)
  })

  it('トカゲが育った = 200点', () => {
    expect(growBonus(3)).toBe(200)
  })

  it('ヘビが育った = 400点', () => {
    expect(growBonus(4)).toBe(400)
  })

  it('タカが育った = 800点', () => {
    expect(growBonus(5)).toBe(800)
  })
})

describe('点数：金色ボーナス（育ちボーナスの2倍）', () => {
  it('ハエが金色になった = 100点', () => {
    expect(goldenBonus(1)).toBe(100)
  })

  it('タカが金色になった = 1600点', () => {
    expect(goldenBonus(5)).toBe(1600)
  })
})

describe('点数：金色の動物が食われたときの点数（通常×2）', () => {
  it('金色のハエ（段階1）が食われた = 20点', () => {
    expect(goldenEatenScore(1, 1)).toBe(20)
  })

  it('金色のヘビ（段階3）が食われた = 600点', () => {
    expect(goldenEatenScore(4, 3)).toBe(600)
  })

  it('GOLDEN.EATEN_SCORE_MULTIPLIER は2', () => {
    expect(GOLDEN.EATEN_SCORE_MULTIPLIER).toBe(2)
  })
})

describe('点数：連鎖（nextChain）', () => {
  it('初回は1連鎖', () => {
    const state = createScoreState()
    expect(nextChain(state, 1000)).toBe(1)
  })

  it('2.5秒以内に食べると連鎖数が増える', () => {
    let state = createScoreState()
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    expect(state.chain).toBe(1)

    const r2 = recordEat(state, 1, 1, 2000) // 1秒後
    expect(r2.state.chain).toBe(2)
  })

  it('2.5秒を過ぎたら1から数え直す', () => {
    let state = createScoreState()
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state

    const r2 = recordEat(state, 1, 1, 2000) // 1秒後、2連鎖
    expect(r2.state.chain).toBe(2)
    state = r2.state

    const r3 = recordEat(state, 1, 1, 5000) // 3秒後（2.5秒超過）→ 1連鎖に戻る
    expect(r3.state.chain).toBe(1)
  })

  it('CHAIN.WINDOW_SEC は2.5秒', () => {
    expect(CHAIN.WINDOW_SEC).toBe(2.5)
  })
})

describe('点数：連鎖ボーナス（chainBonus）', () => {
  it('1連鎖 = ボーナスなし', () => {
    expect(chainBonus(1)).toBe(0)
  })

  it('2連鎖 = +100点', () => {
    expect(chainBonus(2)).toBe(100)
  })

  it('3連鎖 = +200点', () => {
    expect(chainBonus(3)).toBe(200)
  })

  it('4連鎖 = +300点', () => {
    expect(chainBonus(4)).toBe(300)
  })

  it('5連鎖以上 = +400点まで', () => {
    expect(chainBonus(5)).toBe(400)
    expect(chainBonus(10)).toBe(400)
  })
})

describe('点数：recordEat（連鎖含む）', () => {
  it('1回だけ食べたら連鎖表示とボーナスなし', () => {
    let state = createScoreState()
    const r1 = recordEat(state, 1, 1, 1000)
    expect(r1.state.chain).toBe(1)
    expect(r1.bonus).toBe(0)
    expect(r1.points).toBe(10) // 基本点のみ
  })

  it('2.5秒以内に2回食べたら2連鎖、+100点', () => {
    let state = createScoreState()
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state

    const r2 = recordEat(state, 1, 1, 2000) // 1秒後
    expect(r2.state.chain).toBe(2)
    expect(r2.bonus).toBe(100)
    expect(r2.points).toBe(110) // 基本点10 + ボーナス100
  })

  it('2.5秒を過ぎてから食べたら1から数え直す', () => {
    let state = createScoreState()
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state

    const r2 = recordEat(state, 1, 1, 2000) // 1秒後、2連鎖
    expect(r2.state.chain).toBe(2)
    state = r2.state

    const r3 = recordEat(state, 1, 1, 5000) // 3秒後（2.5秒超過）→ 1連鎖
    expect(r3.state.chain).toBe(1)
    expect(r3.bonus).toBe(0)
    expect(r3.points).toBe(10)
  })

  it('3連鎖、4連鎖、5連鎖以上のボーナスが決まりどおり', () => {
    let state = createScoreState()
    // 1連鎖目
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state

    // 2連鎖目（+100）
    const r2 = recordEat(state, 1, 1, 2000)
    expect(r2.state.chain).toBe(2)
    expect(r2.bonus).toBe(100)
    state = r2.state

    // 3連鎖目（+200）
    const r3 = recordEat(state, 1, 1, 3000)
    expect(r3.state.chain).toBe(3)
    expect(r3.bonus).toBe(200)
    state = r3.state

    // 4連鎖目（+300）
    const r4 = recordEat(state, 1, 1, 4000)
    expect(r4.state.chain).toBe(4)
    expect(r4.bonus).toBe(300)
    state = r4.state

    // 5連鎖目（+400）
    const r5 = recordEat(state, 1, 1, 5000)
    expect(r5.state.chain).toBe(5)
    expect(r5.bonus).toBe(400)
    state = r5.state

    // 6連鎖目（+400、頭打ち）
    const r6 = recordEat(state, 1, 1, 6000)
    expect(r6.state.chain).toBe(6)
    expect(r6.bonus).toBe(400)
  })

  it('合計点数が正しく加算される', () => {
    let state = createScoreState()
    // 1回目：10点（1連鎖、ボーナスなし）
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    expect(state.score).toBe(10)

    // 2回目：110点（2連鎖、基本点10 + ボーナス100）
    const r2 = recordEat(state, 1, 1, 2000)
    state = r2.state
    expect(state.score).toBe(120)

    // 3回目：210点（3連鎖、基本点10 + ボーナス200）
    const r3 = recordEat(state, 1, 1, 3000)
    state = r3.state
    expect(state.score).toBe(330)
  })
})

describe('点数：recordGrow（育ちボーナス、連鎖ボーナスをかけない）', () => {
  it('育ちボーナスは連鎖ボーナスをかけない', () => {
    let state = createScoreState()
    // 2連鎖の状態にする
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    const r2 = recordEat(state, 1, 1, 2000)
    state = r2.state
    expect(state.chain).toBe(2)

    // 育ちボーナス：ハエ = 50点（連鎖ボーナスをかけない）
    const r3 = recordGrow(state, 1)
    expect(r3.bonus).toBe(50)
    expect(r3.state.score).toBe(state.score + 50)
  })
})

describe('点数：recordGolden（金色ボーナス、連鎖ボーナスをかけない）', () => {
  it('金色ボーナスは連鎖ボーナスをかけない', () => {
    let state = createScoreState()
    // 2連鎖の状態にする
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    const r2 = recordEat(state, 1, 1, 2000)
    state = r2.state
    expect(state.chain).toBe(2)

    // 金色ボーナス：ハエ = 100点（連鎖ボーナスをかけない）
    const r3 = recordGolden(state, 1)
    expect(r3.bonus).toBe(100)
    expect(r3.state.score).toBe(state.score + 100)
  })
})