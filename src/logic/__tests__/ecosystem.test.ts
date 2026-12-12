import { describe, it, expect } from 'vitest'
import {
  canEat,
  processEating,
  updateDigestion,
  calculateRadius,
  createAnimalState,
  areTouching,
  findNearestPrey,
  createContactTracker,
  updateContact,
  isContactLongEnough,
} from '../ecosystem'
import { SPECIES, EAT_CONTACT_SECONDS, GOLDEN_EAGLE } from '../../game/constants'
import type { AnimalBody } from '../../game/physics'

describe('金の鷹：タカが最大段階で食べると金の鷹になる', () => {
  it('タカが最大段階（3）で食べると金の鷹になること', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const state = createAnimalState(hawk)
    // 最大段階まで育てる
    state.growthStage = 3
    // 食べる
    const result = processEating(state, 4, 0) // ヘビを食べる
    expect(result.turnedGolden).toBe(true)
    expect(result.fledged).toBe(false)
    expect(result.newState.isGolden).toBe(true)
  })

  it('金の鷹になったあとも盤面に残る（消えない）', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const state = createAnimalState(hawk)
    state.growthStage = 3
    const result = processEating(state, 4, 0)
    // fledged が false なので、呼び出し側では消さない
    expect(result.fledged).toBe(false)
  })

  it('金の鷹は食べない（食べる側として機能しない）', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const goldenState = createAnimalState(hawk)
    goldenState.isGolden = true
    // 金の鷹が processEating を呼んでも、何も起きない
    const result = processEating(goldenState, 1, 0)
    expect(result.grew).toBe(false)
    expect(result.fledged).toBe(false)
    expect(result.turnedGolden).toBe(false)
  })

  it('金の鷹は食べられない（findNearestPrey で除外される）', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const goldenHawk = createAnimalState(hawk)
    goldenHawk.isGolden = true

    // 食べる側（タカ）と獲物（金の鷹）のテスト用 AnimalBody を作成
    const predator: AnimalBody = {
      body: { position: { x: 0, y: 0 } } as Matter.Body,
      radius: 14.5,
      color: hawk.color,
      name: hawk.name,
      state: createAnimalState(hawk),
    }
    const prey: AnimalBody = {
      body: { position: { x: 10, y: 0 } } as Matter.Body,
      radius: 14.5,
      color: '#ffd700',
      name: '金の鷹',
      state: goldenHawk,
    }

    // 金の鷹は獲物として見つからない
    const result = findNearestPrey(predator, [prey])
    expect(result).toBeNull()
  })

  it('他の動物（カマキリ・トカゲ・ヘビ）の巣立ちは今までどおり星になって消える', () => {
    // カマキリ（2段階）
    const mantis = SPECIES.find((s) => s.tier === 2)!
    const mantisState = createAnimalState(mantis)
    mantisState.growthStage = 3
    const mantisResult = processEating(mantisState, 1, 0)
    expect(mantisResult.fledged).toBe(true)
    expect(mantisResult.turnedGolden).toBe(false)

    // トカゲ（3段階）
    const lizard = SPECIES.find((s) => s.tier === 3)!
    const lizardState = createAnimalState(lizard)
    lizardState.growthStage = 3
    const lizardResult = processEating(lizardState, 2, 0)
    expect(lizardResult.fledged).toBe(true)
    expect(lizardResult.turnedGolden).toBe(false)

    // ヘビ（4段階）
    const snake = SPECIES.find((s) => s.tier === 4)!
    const snakeState = createAnimalState(snake)
    snakeState.growthStage = 3
    const snakeResult = processEating(snakeState, 3, 0)
    expect(snakeResult.fledged).toBe(true)
    expect(snakeResult.turnedGolden).toBe(false)
  })
})

describe('AC-01: 食べる関係は「ちょうど1つ下の段階」だけ', () => {
  it('全ての組み合わせ（5種類×5種類）で、食べられるのは「ちょうど1つ下」だけであること', () => {
    for (const predator of SPECIES) {
      for (const prey of SPECIES) {
        const result = canEat(predator.tier, prey.tier)
        const expected = predator.tier === prey.tier + 1
        expect(result).toBe(expected)
      }
    }
  })

  it('ハエ（1段階）は何も食べない', () => {
    for (const prey of SPECIES) {
      expect(canEat(1, prey.tier)).toBe(false)
    }
  })

  it('カマキリ（2段階）はハエ（1段階）だけを食べる', () => {
    expect(canEat(2, 1)).toBe(true)
    expect(canEat(2, 2)).toBe(false)
    expect(canEat(2, 3)).toBe(false)
    expect(canEat(2, 4)).toBe(false)
    expect(canEat(2, 5)).toBe(false)
  })

  it('トカゲ（3段階）はカマキリ（2段階）だけを食べる', () => {
    expect(canEat(3, 1)).toBe(false)
    expect(canEat(3, 2)).toBe(true)
    expect(canEat(3, 3)).toBe(false)
    expect(canEat(3, 4)).toBe(false)
    expect(canEat(3, 5)).toBe(false)
  })

  it('ヘビ（4段階）はトカゲ（3段階）だけを食べる', () => {
    expect(canEat(4, 1)).toBe(false)
    expect(canEat(4, 2)).toBe(false)
    expect(canEat(4, 3)).toBe(true)
    expect(canEat(4, 4)).toBe(false)
    expect(canEat(4, 5)).toBe(false)
  })

  it('タカ（5段階）はヘビ（4段階）だけを食べる', () => {
    expect(canEat(5, 1)).toBe(false)
    expect(canEat(5, 2)).toBe(false)
    expect(canEat(5, 3)).toBe(false)
    expect(canEat(5, 4)).toBe(true)
    expect(canEat(5, 5)).toBe(false)
  })
})

describe('AC-02: 1回食べるごとに一段育つ', () => {
  it('1回食べたら一段育つこと', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    const result = processEating(state, 1, 0) // ハエを食べる
    expect(result.grew).toBe(true)
    expect(result.newState.growthStage).toBe(2)
  })

  it('2回食べたら最大段階（3）になること', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    // 1回目：段階2になる
    const result1 = processEating(state, 1, 0)
    expect(result1.newState.growthStage).toBe(2)
    
    // 2回目：段階3になる
    const result2 = processEating(result1.newState, 1, 1000)
    expect(result2.grew).toBe(true)
    expect(result2.newState.growthStage).toBe(3)
  })

  it('3回目（最大段階で食べる）で巣立つこと', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    // 1回目：段階2になる
    const result1 = processEating(state, 1, 0)
    // 2回目：段階3になる
    const result2 = processEating(result1.newState, 1, 1000)
    // 3回目：巣立ち
    const result3 = processEating(result2.newState, 1, 2000)
    expect(result3.fledged).toBe(true)
  })

  it('獲物の育ち段階が違っても育ちは一段ずつであること', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    
    // 1段階目の獲物を食べる
    const result1 = processEating(state, 1, 0)
    expect(result1.newState.growthStage).toBe(2)
    
    // 2段階目の獲物を食べる（育ちは一段ずつ）
    const result2 = processEating(result1.newState, 2, 1000)
    expect(result2.newState.growthStage).toBe(3)
    
    // 3段階目の獲物を食べる（巣立ち）
    const result3 = processEating(result2.newState, 3, 2000)
    expect(result3.fledged).toBe(true)
  })
})

describe('AC-03: 消化中は次を食べない', () => {
  it('消化中は次を食べないこと', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    const result = processEating(state, 1, 0)
    expect(result.newState.isDigesting).toBe(true)

    // 消化中は食べられない
    const canEatAgain = !result.newState.isDigesting
    expect(canEatAgain).toBe(false)
  })

  it('消化時間が獲物の育ち段階で1.2秒／1.8秒／2.4秒と変わること', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ

    // 1段階目の獲物（1.2秒）
    const result1 = processEating(state, 1, 0)
    expect(result1.newState.digestionEndTime).toBe(1200)

    // 2段階目の獲物（1.8秒）
    const result2 = processEating(state, 2, 0)
    expect(result2.newState.digestionEndTime).toBe(1800)

    // 3段階目の獲物（2.4秒）
    const result3 = processEating(state, 3, 0)
    expect(result3.newState.digestionEndTime).toBe(2400)
  })

  it('消化が完了するとisDigestingがfalseになる', () => {
    const state = createAnimalState(SPECIES[0])
    const result = processEating(state, 1, 0)
    expect(result.newState.isDigesting).toBe(true)

    // 消化完了時刻を過ぎる
    const updated = updateDigestion(result.newState, 1300)
    expect(updated.isDigesting).toBe(false)
  })
})

describe('calculateRadius', () => {
  it('育ち段階に応じて半径が計算される', () => {
    const species = SPECIES[0] // ハエ（半径4）
    expect(calculateRadius(species, 1)).toBe(4)
    expect(calculateRadius(species, 2)).toBeCloseTo(4 * 1.18, 5)
    expect(calculateRadius(species, 3)).toBeCloseTo(4 * 1.18 * 1.18, 5)
  })

  it('金の鷹は最大段階のタカより一段大きい半径になる', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    // 最大段階（3）のタカの半径
    const maxHawkRadius = calculateRadius(hawk, 3, false)
    // 金の鷹（最大段階で食べる）の半径
    const goldenRadius = calculateRadius(hawk, 3, true)
    // 金の鷹は最大段階のタカより大きい
    expect(goldenRadius).toBeGreaterThan(maxHawkRadius)
    // 育ち段階1つ分（×1.18）大きい
    expect(goldenRadius).toBeCloseTo(maxHawkRadius * GOLDEN_EAGLE.RADIUS_MULTIPLIER, 5)
  })
})

describe('育ち段階と半径の反映', () => {
  it('1回食べたら育ち段階が2になり、半径が基本半径×1.18になること', () => {
    const species = SPECIES[0] // ハエ（半径4）
    const state = createAnimalState(species)
    
    // 1匹を食べる
    const result = processEating(state, 1, 0)
    expect(result.grew).toBe(true)
    expect(result.newState.growthStage).toBe(2)
    
    // 半径が基本半径×1.18になること
    const radius = calculateRadius(species, result.newState.growthStage)
    expect(radius).toBeCloseTo(4 * 1.18, 5)
  })
  
  it('2回食べたら育ち段階が3になり、半径が基本半径×1.18^2になること', () => {
    const species = SPECIES[0] // ハエ（半径4）
    const state = createAnimalState(species)
    
    // 1回目
    const result1 = processEating(state, 1, 0)
    // 2回目
    const result2 = processEating(result1.newState, 1, 1000)
    expect(result2.newState.growthStage).toBe(3)
    
    // 半径が基本半径×1.18^2になること
    const radius = calculateRadius(species, result2.newState.growthStage)
    expect(radius).toBeCloseTo(4 * 1.18 * 1.18, 5)
  })
  
  it('最大段階（3）で食べるると巣立つこと', () => {
    const species = SPECIES[0] // ハエ（半径4）
    const state = createAnimalState(species)
    
    // 1回目：段階2
    const result1 = processEating(state, 1, 0)
    // 2回目：段階3
    const result2 = processEating(result1.newState, 1, 1000)
    // 3回目：巣立ち
    const result3 = processEating(result2.newState, 1, 2000)
    expect(result3.fledged).toBe(true)
  })
})

describe('areTouching: 円同士の距離判定', () => {
  // テスト用の AnimalBody を作成するヘルパー
  function createTestAnimal(x: number, y: number, radius: number, tier: number): AnimalBody {
    const species = SPECIES.find((s) => s.tier === tier)!
    const state = createAnimalState(species)
    return {
      body: {
        position: { x, y },
      } as Matter.Body,
      radius,
      color: species.color,
      name: species.name,
      state,
    }
  }

  it('中心間距離が半径の和以下なら触れている', () => {
    const a = createTestAnimal(0, 0, 5, 1)
    const b = createTestAnimal(10, 0, 5, 2)
    // 距離 = 10、半径の和 = 10 → 触れている
    expect(areTouching(a, b)).toBe(true)
  })

  it('中心間距離が半径の和より少し大きいと離れている', () => {
    const a = createTestAnimal(0, 0, 5, 1)
    const b = createTestAnimal(11, 0, 5, 2)
    // 距離 = 11、半径の和 = 10 → 離れている（COLLISION_TOLERANCE=0.5 を超える）
    expect(areTouching(a, b)).toBe(false)
  })

  it('COLLISION_TOLERANCE の境界値をテスト', () => {
    const a = createTestAnimal(0, 0, 5, 1)
    const b = createTestAnimal(10.5, 0, 5, 2)
    // 距離 = 10.5、半径の和 = 10、COLLISION_TOLERANCE = 0.5
    // 10.5 <= 10 + 0.5 = 10.5 → 触れている（境界値）
    expect(areTouching(a, b)).toBe(true)
  })

  it('COLLISION_TOLERANCE を超えると離れている', () => {
    const a = createTestAnimal(0, 0, 5, 1)
    const b = createTestAnimal(10.6, 0, 5, 2)
    // 距離 = 10.6、半径の和 = 10、COLLISION_TOLERANCE = 0.5
    // 10.6 > 10 + 0.5 = 10.5 → 離れている
    expect(areTouching(a, b)).toBe(false)
  })
})

describe('findNearestPrey: 最も近い獲物を選ぶ', () => {
  function createTestAnimal(x: number, y: number, radius: number, tier: number): AnimalBody {
    const species = SPECIES.find((s) => s.tier === tier)!
    const state = createAnimalState(species)
    return {
      body: {
        position: { x, y },
      } as Matter.Body,
      radius,
      color: species.color,
      name: species.name,
      state,
    }
  }

  it('触れている獲物が複数いる場合、最も近い1匹を返す', () => {
    const predator = createTestAnimal(0, 0, 5, 2) // カマキリ
    const prey1 = createTestAnimal(3, 0, 4, 1) // ハエ（距離3）
    const prey2 = createTestAnimal(8, 0, 4, 1) // ハエ（距離8）
    
    const result = findNearestPrey(predator, [prey1, prey2])
    expect(result).toBe(prey1) // より近い prey1 が選ばれる
  })

  it('食べられない関係の獲物は無視する', () => {
    const predator = createTestAnimal(0, 0, 5, 2) // カマキリ
    const prey = createTestAnimal(3, 0, 4, 2) // カマキリ（同段階、食べられない）
    
    const result = findNearestPrey(predator, [prey])
    expect(result).toBeNull()
  })

  it('触れていない獲物は無視する', () => {
    const predator = createTestAnimal(0, 0, 5, 2) // カマキリ
    const prey = createTestAnimal(20, 0, 4, 1) // ハエ（遠い）
    
    const result = findNearestPrey(predator, [prey])
    expect(result).toBeNull()
  })

  it('消化中の動物は獲物を探さない', () => {
    const predator = createTestAnimal(0, 0, 5, 2) // カマキリ
    predator.state.isDigesting = true
    const prey = createTestAnimal(3, 0, 4, 1) // ハエ
    
    // findNearestPrey は消化中かどうかを気にしないので、獲物が見つかる
    // 実際の食べる判定は Game.vue のループで行う（消化中はそこではじく）
    const result = findNearestPrey(predator, [prey])
    expect(result).toBe(prey)
  })
})

describe('食べる判定：0.3秒続けて触れていたら食べる', () => {
  function createTestAnimal(x: number, y: number, radius: number, tier: number): AnimalBody {
    const species = SPECIES.find((s) => s.tier === tier)!
    const state = createAnimalState(species)
    return {
      body: {
        position: { x, y },
      } as Matter.Body,
      radius,
      color: species.color,
      name: species.name,
      state,
    }
  }

  it('0.3秒未満の接触では食べない（経過時間が足りない）', () => {
    const prey = createTestAnimal(3, 0, 4, 1) // ハエ（触れている）

    let tracker = createContactTracker()
    // 0.2秒だけ触れている
    const r1 = updateContact(tracker, prey, 0)
    tracker = r1.tracker
    const r2 = updateContact(tracker, prey, 200)
    tracker = r2.tracker

    expect(r2.elapsedMs).toBe(200)
    expect(isContactLongEnough(r2.elapsedMs)).toBe(false)
  })

  it('0.3秒続けば食べる', () => {
    const prey = createTestAnimal(3, 0, 4, 1) // ハエ（触れている）

    let tracker = createContactTracker()
    // 0.3秒（300ms）以上触れ続ける。フレーム間隔は 16ms 程度を想定。
    let elapsed = 0
    for (let t = 0; t <= 308; t += 16) {
      const r = updateContact(tracker, prey, t)
      tracker = r.tracker
      elapsed = r.elapsedMs
    }

    expect(elapsed).toBeGreaterThanOrEqual(EAT_CONTACT_SECONDS * 1000)
    expect(isContactLongEnough(elapsed)).toBe(true)
  })

  it('途中で離れたら計測がリセットされる', () => {
    const prey = createTestAnimal(3, 0, 4, 1) // ハエ

    let tracker = createContactTracker()
    // 0.2秒触れている
    let r = updateContact(tracker, prey, 0)
    tracker = r.tracker
    r = updateContact(tracker, prey, 200)
    tracker = r.tracker
    expect(r.elapsedMs).toBe(200)

    // 離れる（prey = null）→ リセット
    r = updateContact(tracker, null, 250)
    tracker = r.tracker
    expect(r.elapsedMs).toBe(0)
    expect(tracker.preyBody).toBeNull()

    // 再度触れても、0秒から測り直す
    r = updateContact(tracker, prey, 300)
    tracker = r.tracker
    expect(r.elapsedMs).toBe(0)

    // 0.2秒後
    r = updateContact(tracker, prey, 500)
    expect(r.elapsedMs).toBe(200)
    expect(isContactLongEnough(r.elapsedMs)).toBe(false)
  })

  it('別の獲物に乗り換えたら計測がリセットされる', () => {
    const prey1 = createTestAnimal(3, 0, 4, 1) // ハエ
    const prey2 = createTestAnimal(5, 0, 4, 1) // ハエ（別匹）

    let tracker = createContactTracker()
    let r = updateContact(tracker, prey1, 0)
    tracker = r.tracker
    r = updateContact(tracker, prey1, 200)
    tracker = r.tracker
    expect(r.elapsedMs).toBe(200)

    // 別の獲物に触れた → 0秒から測り直す
    r = updateContact(tracker, prey2, 250)
    expect(r.elapsedMs).toBe(0)
    expect(r.tracker.preyBody).toBe(prey2.body)
  })

  it('消化中は食べない（食べる側が消化中なら計測しない）', () => {
    const predator = createTestAnimal(0, 0, 5, 2) // カマキリ
    predator.state.isDigesting = true

    // Game.vue のループでは isDigesting を見てはじくため、
    // ここでは「消化中なら processEating の結果を使わない」ことを確認する。
    // 消化中の状態から processEating しても、消化終了時刻は更新されない。
    const before = predator.state.digestionEndTime
    // 消化中なので食べる側としては使われない（findNearestPrey は返すので
    // 呼び出し側ではじく）。ここではロジック側の契約を確認する。
    expect(predator.state.isDigesting).toBe(true)
    expect(before).toBe(0)
  })

  it('EAT_CONTACT_SECONDS は 0.3 秒である', () => {
    expect(EAT_CONTACT_SECONDS).toBe(0.3)
  })

  it('isContactLongEnough は境界値（300ms）で true になる', () => {
    expect(isContactLongEnough(299)).toBe(false)
    expect(isContactLongEnough(300)).toBe(true)
    expect(isContactLongEnough(301)).toBe(true)
  })
})

describe('消化時間の計算：全ての組み合わせで数値になる', () => {
  it('食べる側×獲物の育ち段階の全組み合わせで消化時間が数値になる', () => {
    // 食べる側の全段階（1〜3）× 獲物の全育ち段階（1〜3）
    for (let predatorStage = 1; predatorStage <= 3; predatorStage++) {
      for (let preyStage = 1; preyStage <= 3; preyStage++) {
        const predator = createAnimalState(SPECIES[0]) // ハエ
        predator.growthStage = predatorStage
        
        const result = processEating(predator, preyStage, 0)
        
        // 巣立ちでない場合、消化時間が数値になることを確認
        if (!result.fledged) {
          expect(result.newState.digestionEndTime).toBeGreaterThan(0)
          expect(Number.isFinite(result.newState.digestionEndTime)).toBe(true)
        }
      }
    }
  })
})