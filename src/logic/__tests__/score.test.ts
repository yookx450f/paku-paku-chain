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
  addChainCandidate,
  removeExpiredCandidates,
  createMilestoneState,
  checkMilestone,
  formatMilestone,
  MILESTONE_STEP,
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
    expect(nextChain(state, 1000, 'predator1', 'prey1')).toBe(1)
  })

  it('8秒以内に自然な連鎖があれば連鎖数が増える', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state
    expect(state.chain).toBe(1)

    // 既存のトカゲがカマキリAを食べる（1秒後、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
  })

  it('8秒を過ぎたら1から数え直す', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 既存のトカゲがカマキリAを食べる（1秒後、2連鎖、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
    state = r2.state

    // 8秒後に別のカマキリBがハエを食べる → 1連鎖に戻る（落とした時刻: 9000）
    const r3 = recordEat(state, 1, 1, 10001, 'mantisB', 'fly2', 9000)
    expect(r3.state.chain).toBe(1)
  })

  it('CHAIN.WINDOW_SEC は8秒', () => {
    expect(CHAIN.WINDOW_SEC).toBe(8)
  })
})

describe('点数：連鎖ボーナス（chainBonus）', () => {
  it('1連鎖 = ボーナスなし', () => {
    expect(chainBonus(1)).toBe(0)
  })

  it('2連鎖 = +500点', () => {
    expect(chainBonus(2)).toBe(500)
  })

  it('3連鎖 = +1500点', () => {
    expect(chainBonus(3)).toBe(1500)
  })

  it('4連鎖 = +3000点', () => {
    expect(chainBonus(4)).toBe(3000)
  })

  it('5連鎖以上 = +3000点まで', () => {
    expect(chainBonus(5)).toBe(3000)
    expect(chainBonus(10)).toBe(3000)
  })
})

describe('点数：recordEat（連鎖含む）', () => {
  it('1回だけ食べたら連鎖表示とボーナスなし', () => {
    let state = createScoreState()
    const r1 = recordEat(state, 1, 1, 1000, 'predator1', 'prey1', 500)
    expect(r1.state.chain).toBe(1)
    expect(r1.bonus).toBe(0)
    expect(r1.points).toBe(10) // 基本点のみ
  })

  it('8秒以内に自然な連鎖があれば2連鎖、+500点', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（基本点30、落とした時刻: 500）
    const r1 = recordEat(state, 2, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 既存のトカゲがカマキリAを食べる（1秒後、基本点60、落とした時刻: 300）
    const r2 = recordEat(state, 3, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
    expect(r2.bonus).toBe(500)
    expect(r2.points).toBe(560) // 基本点60 + ボーナス500
  })

  it('8秒を過ぎてから食べたら1から数え直す', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（基本点30、落とした時刻: 500）
    const r1 = recordEat(state, 2, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 既存のトカゲがカマキリAを食べる（1秒後、2連鎖、落とした時刻: 300）
    const r2 = recordEat(state, 3, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
    state = r2.state

    // 8秒後に別のカマキリBがハエを食べる → 1連鎖（基本点30、落とした時刻: 9000）
    const r3 = recordEat(state, 2, 1, 10001, 'mantisB', 'fly2', 9000)
    expect(r3.state.chain).toBe(1)
    expect(r3.bonus).toBe(0)
    expect(r3.points).toBe(30)
  })

  it('3連鎖、4連鎖のボーナスが決まりどおり', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（1連鎖、基本点30、落とした時刻: 500）
    const r1 = recordEat(state, 2, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 既存のトカゲがカマキリAを食べる（2連鎖、基本点60 + ボーナス500、落とした時刻: 300）
    const r2 = recordEat(state, 3, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
    expect(r2.bonus).toBe(500)
    state = r2.state

    // 既存のヘビがトカゲを食べる（3連鎖、基本点100 + ボーナス1500、落とした時刻: 100）
    const r3 = recordEat(state, 4, 1, 3000, 'snake1', 'lizard1', 100)
    expect(r3.state.chain).toBe(3)
    expect(r3.bonus).toBe(1500)
    state = r3.state

    // 既存のタカがヘビを食べる（4連鎖、基本点100 + ボーナス3000、落とした時刻: 50）
    const r4 = recordEat(state, 5, 1, 4000, 'hawk1', 'snake1', 50)
    expect(r4.state.chain).toBe(4)
    expect(r4.bonus).toBe(3000)
    state = r4.state

    // 別のカマキリCがハエを食べる（5連鎖、基本点30 + ボーナス3000、頭打ち）
    // 注：このテストでは5連鎖目を確認するため、候補を追加する
    // 実際には、タカがヘビを食べた後に、そのヘビを別の動物が食べる必要がある
    // ここではテストの簡略化のため、直接状態を設定する
    state.chainCandidates = [{ predatorId: 'hawk1', preyId: 'snake1', createdAt: 4000, predatorDroppedAt: 50 }]
    const r5 = recordEat(state, 5, 1, 5000, 'eagle1', 'hawk1', 10)
    expect(r5.state.chain).toBe(5)
    expect(r5.bonus).toBe(3000)
  })

  it('合計点数が正しく加算される', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（1連鎖、基本点30、落とした時刻: 500）
    const r1 = recordEat(state, 2, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state
    expect(state.score).toBe(30)

    // 既存のトカゲがカマキリAを食べる（2連鎖、基本点60 + ボーナス500、落とした時刻: 300）
    const r2 = recordEat(state, 3, 1, 2000, 'lizard1', 'mantisA', 300)
    state = r2.state
    expect(state.score).toBe(590)

    // 既存のヘビがトカゲを食べる（3連鎖、基本点100 + ボーナス1500、落とした時刻: 100）
    const r3 = recordEat(state, 4, 1, 3000, 'snake1', 'lizard1', 100)
    state = r3.state
    expect(state.score).toBe(2190)
  })
})

describe('点数：recordGrow（育ちボーナス、連鎖ボーナスをかけない）', () => {
  it('育ちボーナスは連鎖ボーナスをかけない', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state
    // 既存のトカゲがカマキリAを食べる（2連鎖、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    state = r2.state
    expect(state.chain).toBe(2)

    // 育ちボーナス：トカゲ = 200点（連鎖ボーナスをかけない）
    const r3 = recordGrow(state, 3)
    expect(r3.bonus).toBe(200)
    expect(r3.state.score).toBe(state.score + 200)
  })
})

describe('点数：recordGolden（金色ボーナス、連鎖ボーナスをかけない）', () => {
  it('金色ボーナスは連鎖ボーナスをかけない', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state
    // 既存のトカゲがカマキリAを食べる（2連鎖、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    state = r2.state
    expect(state.chain).toBe(2)

    // 金色ボーナス：トカゲ = 400点（連鎖ボーナスをかけない）
    const r3 = recordGolden(state, 3)
    expect(r3.bonus).toBe(400)
    expect(r3.state.score).toBe(state.score + 400)
  })
})

describe('点数：連鎖候補（addChainCandidate, removeExpiredCandidates）', () => {
  it('候補を追加できる', () => {
    const candidates = addChainCandidate([], 'predator1', 'prey1', 1000, 500)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].predatorId).toBe('predator1')
    expect(candidates[0].preyId).toBe('prey1')
    expect(candidates[0].createdAt).toBe(1000)
    expect(candidates[0].predatorDroppedAt).toBe(500)
  })

  it('同じ組み合わせの候補は置き換わる', () => {
    let candidates = addChainCandidate([], 'predator1', 'prey1', 1000, 500)
    candidates = addChainCandidate(candidates, 'predator1', 'prey1', 2000, 1500)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].createdAt).toBe(2000)
    expect(candidates[0].predatorDroppedAt).toBe(1500)
  })

  it('異なる組み合わせの候補は残る', () => {
    let candidates = addChainCandidate([], 'predator1', 'prey1', 1000, 500)
    candidates = addChainCandidate(candidates, 'predator2', 'prey2', 2000, 1500)
    expect(candidates).toHaveLength(2)
  })

  it('期限切れの候補を除去できる', () => {
    let candidates = addChainCandidate([], 'predator1', 'prey1', 1000, 500)
    candidates = addChainCandidate(candidates, 'predator2', 'prey2', 2000, 1500)
    // 8秒後：1000の候補は期限切れ、2000の候補は有効
    const valid = removeExpiredCandidates(candidates, 9001)
    expect(valid).toHaveLength(1)
    expect(valid[0].predatorId).toBe('predator2')
  })

  it('8秒以内の候補は残る', () => {
    const candidates = addChainCandidate([], 'predator1', 'prey1', 1000, 500)
    const valid = removeExpiredCandidates(candidates, 8999)
    expect(valid).toHaveLength(1)
  })
})

describe('点数：連鎖判定（recordEat）', () => {
  it('カマキリAがハエを食べ、そのカマキリAを既存のトカゲが食べたら2連鎖', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state
    expect(state.chain).toBe(1)

    // 既存のトカゲがカマキリAを食べる（1秒後、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
    expect(r2.bonus).toBe(500)
  })

  it('次に食べるトカゲが落下中でも、前の食べることの前に落とされていたら2連鎖', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 既存のトカゲがカマキリAを食べる（1秒後、落下中でもOK、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
  })

  it('関係のない場所で別の動物が食べても、候補が消えずに2連鎖になる', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 関係のない場所で別の動物が食べる（落とした時刻: 400）
    const r2 = recordEat(state, 1, 1, 1500, 'mantisB', 'fly2', 400)
    state = r2.state
    expect(state.chain).toBe(1) // 関係のない食べることなので連鎖しない

    // 既存のトカゲがカマキリAを食べる（2秒後、落とした時刻: 300）
    const r3 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r3.state.chain).toBe(2) // 候補が残っているので2連鎖
  })

  it('7秒後に食べられても2連鎖になる', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 7秒後に既存のトカゲがカマキリAを食べる（落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 8000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
  })

  it('8秒を過ぎたら連鎖なし', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 8秒後に既存のトカゲがカマキリAを食べる（落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 9001, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(1) // 8秒を過ぎたので連鎖しない
  })

  it('2匹続けて落としてそれぞれが食べたら連鎖なし', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 別のカマキリBがハエを食べる（落とした時刻: 400）
    const r2 = recordEat(state, 1, 1, 1500, 'mantisB', 'fly2', 400)
    state = r2.state
    expect(state.chain).toBe(1) // 関係のない食べることなので連鎖しない
  })

  it('別のカマキリBをトカゲが食べたら連鎖なし', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 別のカマキリBをトカゲが食べる（落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisB', 300)
    expect(r2.state.chain).toBe(1) // 別のカマキリなので連鎖しない
  })

  it('カマキリAがハエを食べた後、別のカマキリBをトカゲが食べた場合は連鎖なし', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 別のカマキリBをトカゲが食べる（カマキリAではない、落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisB', 300)
    // 候補の捕食者（カマキリA）と今回の獲物（カマキリB）が一致しないので連鎖しない
    expect(r2.state.chain).toBe(1)
  })

  it('3連鎖、4連鎖も同じ考え方で成立する', () => {
    let state = createScoreState()
    // カマキリAがハエを食べる（落とした時刻: 500）
    const r1 = recordEat(state, 1, 1, 1000, 'mantisA', 'fly1', 500)
    state = r1.state

    // 既存のトカゲがカマキリAを食べる（落とした時刻: 300）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 300)
    expect(r2.state.chain).toBe(2)
    state = r2.state

    // 既存のヘビがトカゲを食べる（落とした時刻: 100）
    const r3 = recordEat(state, 3, 1, 3000, 'snake1', 'lizard1', 100)
    expect(r3.state.chain).toBe(3)
    state = r3.state

    // 既存のタカがヘビを食べる（落とした時刻: 50）
    const r4 = recordEat(state, 4, 1, 4000, 'hawk1', 'snake1', 50)
    expect(r4.state.chain).toBe(4)
    expect(r4.bonus).toBe(3000)
  })

  it('カマキリ、トカゲの順に落としてその順に食べたら連鎖なし', () => {
    let state = createScoreState()
    // カマキリを落とす（落とした時刻: 1000）
    // カマキリがハエを食べる（落とした時刻: 1000）
    const r1 = recordEat(state, 1, 1, 1500, 'mantisA', 'fly1', 1000)
    state = r1.state
    expect(state.chain).toBe(1)

    // トカゲを落とす（落とした時刻: 1200）
    // トカゲがカマキリAを食べる（落とした時刻: 1200）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 1200)
    // カマキリ（1000）より後にトカゲ（1200）を落としたので連鎖しない
    expect(r2.state.chain).toBe(1)
  })

  it('トカゲが先にいて、カマキリがハエを食べ、そのカマキリをトカゲが食べたら2連鎖', () => {
    let state = createScoreState()
    // トカゲを落とす（落とした時刻: 500）
    // カマキリを落とす（落とした時刻: 800）
    // カマキリがハエを食べる（落とした時刻: 800）
    const r1 = recordEat(state, 1, 1, 1500, 'mantisA', 'fly1', 800)
    state = r1.state
    expect(state.chain).toBe(1)

    // トカゲがカマキリAを食べる（落とした時刻: 500）
    const r2 = recordEat(state, 2, 1, 2000, 'lizard1', 'mantisA', 500)
    // トカゲ（500）はカマキリ（800）より前に落としたので2連鎖
    expect(r2.state.chain).toBe(2)
    expect(r2.bonus).toBe(500)
  })
})

describe('点数：節目表示（checkMilestone, formatMilestone）', () => {
  it('MILESTONE_STEP は10000', () => {
    expect(MILESTONE_STEP).toBe(10000)
  })

  it('9,900 → 9,999 は表示しない', () => {
    const state = createMilestoneState()
    const result = checkMilestone(state, 9900, 9999)
    expect(result.milestone).toBeNull()
    expect(result.state.shown).toBe(0)
  })

  it('9,900 → 10,000 は「10,000点突破」を表示する', () => {
    const state = createMilestoneState()
    const result = checkMilestone(state, 9900, 10000)
    expect(result.milestone).toBe(10000)
    expect(result.state.shown).toBe(10000)
  })

  it('10,000 → 10,100 は表示しない', () => {
    let state = createMilestoneState()
    // まず10,000点突破を表示する
    const r1 = checkMilestone(state, 9900, 10000)
    expect(r1.milestone).toBe(10000)
    state = r1.state
    // 10,000 → 10,100 は表示しない
    const r2 = checkMilestone(state, 10000, 10100)
    expect(r2.milestone).toBeNull()
    expect(r2.state.shown).toBe(10000)
  })

  it('19,900 → 20,050 は「20,000点突破」を表示する', () => {
    const state = createMilestoneState()
    const result = checkMilestone(state, 19900, 20050)
    expect(result.milestone).toBe(20000)
    expect(result.state.shown).toBe(20000)
  })

  it('9,000 → 31,000 は「30,000点突破」だけを表示する', () => {
    const state = createMilestoneState()
    const result = checkMilestone(state, 9000, 31000)
    expect(result.milestone).toBe(30000)
    expect(result.state.shown).toBe(30000)
  })

  it('リスタート後の0 → 10,000 は「10,000点突破」を表示する', () => {
    const state = createMilestoneState()
    const result = checkMilestone(state, 0, 10000)
    expect(result.milestone).toBe(10000)
    expect(result.state.shown).toBe(10000)
  })

  it('formatMilestone は3桁ごとにカンマを入れる', () => {
    expect(formatMilestone(10000)).toBe('10,000')
    expect(formatMilestone(20000)).toBe('20,000')
    expect(formatMilestone(30000)).toBe('30,000')
    expect(formatMilestone(100000)).toBe('100,000')
  })

  it('同じ節目は2回表示しない', () => {
    let state = createMilestoneState()
    const r1 = checkMilestone(state, 9900, 10000)
    expect(r1.milestone).toBe(10000)
    state = r1.state
    const r2 = checkMilestone(state, 10000, 10100)
    expect(r2.milestone).toBeNull()
  })

  it('節目未満から節目以上へ変わったときだけ表示する', () => {
    const state = createMilestoneState()
    // 9,999 → 10,000 は表示する
    const r1 = checkMilestone(state, 9999, 10000)
    expect(r1.milestone).toBe(10000)
    // 10,000 → 10,000 は表示しない
    const r2 = checkMilestone(state, 10000, 10000)
    expect(r2.milestone).toBeNull()
  })
})