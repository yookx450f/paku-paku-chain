import { describe, it, expect } from 'vitest'
import {
  createScoreState,
  recordEat,
  recordGrow,
  recordGolden,
  goldenEatenScore,
  comboMultiplier,
  eatScore,
  growBonus,
  goldenBonus,
} from '../score'
import { GOLDEN } from '../../game/constants'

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

describe('点数：コンボ倍率', () => {
  it('1コンボ = 1倍', () => {
    expect(comboMultiplier(1)).toBe(1)
  })

  it('2コンボ = 2倍', () => {
    expect(comboMultiplier(2)).toBe(2)
  })

  it('3コンボ以上 = 2倍で頭打ち', () => {
    expect(comboMultiplier(3)).toBe(2)
    expect(comboMultiplier(10)).toBe(2)
  })
})

describe('点数：recordEat（コンボ含む）', () => {
  it('3秒以内に食べるとコンボ数が増え、倍率がかかる', () => {
    let state = createScoreState()
    // 1回目：1000ms、ハエ段階1 → 10点 × 1倍 = 10点
    const r1 = recordEat(state, 1, 1, 1000)
    expect(r1.points).toBe(10)
    expect(r1.state.combo).toBe(1)
    state = r1.state

    // 2回目：2000ms後（1秒後）、ハエ段階1 → 10点 × 2倍 = 20点
    const r2 = recordEat(state, 1, 1, 2000)
    expect(r2.points).toBe(20)
    expect(r2.state.combo).toBe(2)
    state = r2.state

    // 3回目：3000ms後（2秒後）、ハエ段階1 → 10点 × 2倍（頭打ち）= 20点
    const r3 = recordEat(state, 1, 1, 3000)
    expect(r3.points).toBe(20)
    expect(r3.state.combo).toBe(3)
    state = r3.state
  })

  it('3秒を超えたらコンボは1に戻る', () => {
    let state = createScoreState()
    // 1回目：1000ms
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state

    // 2回目：2000ms後（コンボ2）
    const r2 = recordEat(state, 1, 1, 2000)
    expect(r2.state.combo).toBe(2)
    state = r2.state

    // 3回目：6000ms後（3秒超過）→ コンボ1に戻る
    const r3 = recordEat(state, 1, 1, 6000)
    expect(r3.state.combo).toBe(1)
    expect(r3.points).toBe(10) // 10点 × 1倍
  })

  it('合計点数が正しく加算される', () => {
    let state = createScoreState()
    // 1回目：10点
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    expect(state.score).toBe(10)

    // 2回目：20点（コンボ2倍）
    const r2 = recordEat(state, 1, 1, 2000)
    state = r2.state
    expect(state.score).toBe(30)

    // 3回目：20点（コンボ2倍、頭打ち）
    const r3 = recordEat(state, 1, 1, 3000)
    state = r3.state
    expect(state.score).toBe(50)
  })
})

describe('点数：recordGrow（育ちボーナス、コンボ倍率をかけない）', () => {
  it('育ちボーナスはコンボ倍率をかけない', () => {
    let state = createScoreState()
    // コンボ2の状態にする
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    const r2 = recordEat(state, 1, 1, 2000)
    state = r2.state
    expect(state.combo).toBe(2)

    // 育ちボーナス：ハエ = 50点（コンボ倍率をかけない）
    const r3 = recordGrow(state, 1)
    expect(r3.bonus).toBe(50)
    expect(r3.state.score).toBe(state.score + 50)
  })
})

describe('点数：recordGolden（金色ボーナス、コンボ倍率をかけない）', () => {
  it('金色ボーナスはコンボ倍率をかけない', () => {
    let state = createScoreState()
    // コンボ2の状態にする
    const r1 = recordEat(state, 1, 1, 1000)
    state = r1.state
    const r2 = recordEat(state, 1, 1, 2000)
    state = r2.state
    expect(state.combo).toBe(2)

    // 金色ボーナス：ハエ = 100点（コンボ倍率をかけない）
    const r3 = recordGolden(state, 1)
    expect(r3.bonus).toBe(100)
    expect(r3.state.score).toBe(state.score + 100)
  })
})