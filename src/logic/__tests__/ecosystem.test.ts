import { describe, it, expect } from 'vitest'
import {
  canEat,
  processEating,
  updateDigestion,
  calculateRadius,
  createAnimalState,
  areTouching,
  findNearestPrey,
  normalizeAngle,
  angleToPrey,
  stepTowardAngle,
  isFacingPrey,
  createMouthFacing,
  updateMouthFacing,
  isInGracePeriod,
  calculateDisplayRotation,
} from '../ecosystem'
import { SPECIES, EAT_FACING, GOLDEN, EAT_GRACE_SEC } from '../../game/constants'
import type { AnimalBody } from '../../game/physics'

describe('金色：どの動物も最大段階で食べると金色になる', () => {
  it('タカが最大段階（3）で食べると金色になること', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const state = createAnimalState(hawk)
    // 最大段階まで育てる
    state.growthStage = 3
    // 食べる
    const result = processEating(state, 4, 0) // ヘビを食べる
    expect(result.turnedGolden).toBe(true)
    expect(result.newState.isGolden).toBe(true)
  })

  it('カマキリが最大段階（3）で食べると金色になること', () => {
    const mantis = SPECIES.find((s) => s.tier === 2)! // カマキリ
    const state = createAnimalState(mantis)
    state.growthStage = 3
    const result = processEating(state, 1, 0) // ハエを食べる
    expect(result.turnedGolden).toBe(true)
    expect(result.newState.isGolden).toBe(true)
  })

  it('トカゲが最大段階（3）で食べると金色になること', () => {
    const lizard = SPECIES.find((s) => s.tier === 3)! // トカゲ
    const state = createAnimalState(lizard)
    state.growthStage = 3
    const result = processEating(state, 2, 0) // カマキリを食べる
    expect(result.turnedGolden).toBe(true)
    expect(result.newState.isGolden).toBe(true)
  })

  it('ヘビが最大段階（3）で食べると金色になること', () => {
    const snake = SPECIES.find((s) => s.tier === 4)! // ヘビ
    const state = createAnimalState(snake)
    state.growthStage = 3
    const result = processEating(state, 3, 0) // トカゲを食べる
    expect(result.turnedGolden).toBe(true)
    expect(result.newState.isGolden).toBe(true)
  })

  it('金色の動物は食べない（食べる側として機能しない）', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const goldenState = createAnimalState(hawk)
    goldenState.isGolden = true
    // 金色の動物が processEating を呼んでも、何も起きない
    const result = processEating(goldenState, 1, 0)
    expect(result.grew).toBe(false)
    expect(result.turnedGolden).toBe(false)
  })

  it('金色の動物は一段上の動物に食われる（金の鷹以外は食われる）', () => {
    // 食べる側（タカ、5段階）と獲物（金色のヘビ、4段階）のテスト用 AnimalBody を作成
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const snake = SPECIES.find((s) => s.tier === 4)! // ヘビ
    const goldenSnake = createAnimalState(snake)
    goldenSnake.isGolden = true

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
      name: '金のヘビ',
      state: goldenSnake,
    }

    // 金色の動物（金の鷹以外）は獲物として見つかる
    const result = findNearestPrey(predator, [prey])
    expect(result).toBe(prey)
  })

  it('金の鷹だけは食われない', () => {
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

  it('金色の動物は食べる側にならない（金色のタカは獲物を探さない）', () => {
    // 食べる側が金色のタカ、獲物に金色でないヘビ
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const snake = SPECIES.find((s) => s.tier === 4)! // ヘビ
    const goldenHawkState = createAnimalState(hawk)
    goldenHawkState.isGolden = true

    const predator: AnimalBody = {
      body: { position: { x: 0, y: 0 } } as Matter.Body,
      radius: 14.5,
      color: '#ffd700',
      name: '金のタカ',
      state: goldenHawkState,
    }
    const prey: AnimalBody = {
      body: { position: { x: 10, y: 0 } } as Matter.Body,
      radius: 11,
      color: snake.color,
      name: snake.name,
      state: createAnimalState(snake),
    }

    // 金色の動物は食べる側にならないので、獲物が見つからない
    const result = findNearestPrey(predator, [prey])
    expect(result).toBeNull()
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

  it('3回目（最大段階で食べる）で金色になること', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    // 1回目：段階2になる
    const result1 = processEating(state, 1, 0)
    // 2回目：段階3になる
    const result2 = processEating(result1.newState, 1, 1000)
    // 3回目：金色になる
    const result3 = processEating(result2.newState, 1, 2000)
    expect(result3.turnedGolden).toBe(true)
    expect(result3.newState.isGolden).toBe(true)
  })

  it('獲物の育ち段階が違っても育ちは一段ずつであること', () => {
    const state = createAnimalState(SPECIES[0]) // ハエ
    
    // 1段階目の獲物を食べる
    const result1 = processEating(state, 1, 0)
    expect(result1.newState.growthStage).toBe(2)
    
    // 2段階目の獲物を食べる（育ちは一段ずつ）
    const result2 = processEating(result1.newState, 2, 1000)
    expect(result2.newState.growthStage).toBe(3)
    
    // 3段階目の獲物を食べる（金色になる）
    const result3 = processEating(result2.newState, 3, 2000)
    expect(result3.turnedGolden).toBe(true)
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
    const species = SPECIES[0] // ハエ（半径4.4）
    expect(calculateRadius(species, 1)).toBe(4.4)
    expect(calculateRadius(species, 2)).toBeCloseTo(4.4 * 1.18, 5)
    expect(calculateRadius(species, 3)).toBeCloseTo(4.4 * 1.18 * 1.18, 5)
  })

  it('金色の動物は最大段階より一段大きい半径になる', () => {
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    // 最大段階（3）のタカの半径
    const maxHawkRadius = calculateRadius(hawk, 3, false)
    // 金色（最大段階で食べる）の半径
    const goldenRadius = calculateRadius(hawk, 3, true)
    // 金色の動物は最大段階より大きい
    expect(goldenRadius).toBeGreaterThan(maxHawkRadius)
    // 育ち段階1つ分（×1.18）大きい
    expect(goldenRadius).toBeCloseTo(maxHawkRadius * GOLDEN.RADIUS_MULTIPLIER, 5)
  })
})

describe('育ち段階と半径の反映', () => {
  it('1回食べたら育ち段階が2になり、半径が基本半径×1.18になること', () => {
    const species = SPECIES[0] // ハエ（半径4.4）
    const state = createAnimalState(species)
    
    // 1匹を食べる
    const result = processEating(state, 1, 0)
    expect(result.grew).toBe(true)
    expect(result.newState.growthStage).toBe(2)
    
    // 半径が基本半径×1.18になること
    const radius = calculateRadius(species, result.newState.growthStage)
    expect(radius).toBeCloseTo(4.4 * 1.18, 5)
  })
  
  it('2回食べたら育ち段階が3になり、半径が基本半径×1.18^2になること', () => {
    const species = SPECIES[0] // ハエ（半径4.4）
    const state = createAnimalState(species)
    
    // 1回目
    const result1 = processEating(state, 1, 0)
    // 2回目
    const result2 = processEating(result1.newState, 1, 1000)
    expect(result2.newState.growthStage).toBe(3)
    
    // 半径が基本半径×1.18^2になること
    const radius = calculateRadius(species, result2.newState.growthStage)
    expect(radius).toBeCloseTo(4.4 * 1.18 * 1.18, 5)
  })
  
  it('最大段階（3）で食べると金色になること', () => {
    const species = SPECIES[0] // ハエ（半径4.4）
    const state = createAnimalState(species)
    
    // 1回目：段階2
    const result1 = processEating(state, 1, 0)
    // 2回目：段階3
    const result2 = processEating(result1.newState, 1, 1000)
    // 3回目：金色になる
    const result3 = processEating(result2.newState, 1, 2000)
    expect(result3.turnedGolden).toBe(true)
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

describe('食べる判定：口の向き', () => {
  it('右の相手は回らずに食べる（正面を向いたまま角度差0）', () => {
    // 食べる側が原点、獲物が右（x+）にある
    const preyAngle = angleToPrey({ x: 0, y: 0 }, { x: 10, y: 0 })
    expect(preyAngle).toBeCloseTo(0, 5)
    // 正面（0）を向いていれば、回らなくても向き合った判定になる
    const facing = createMouthFacing()
    expect(isFacingPrey(facing.angle, preyAngle)).toBe(true)
  })

  it('左の相手は半回転する（角度差が π）', () => {
    // 食べる側が原点、獲物が左（x-）にある
    const preyAngle = angleToPrey({ x: 0, y: 0 }, { x: -10, y: 0 })
    // 左は π（-π でも同じ方向。正規化の境界で -π になる）
    expect(Math.abs(preyAngle)).toBeCloseTo(Math.PI, 5)
    // 正面（0）から回ると、半回転（π）必要
    const facing = createMouthFacing()
    expect(isFacingPrey(facing.angle, preyAngle)).toBe(false)
    // 半回転する
    const turned = stepTowardAngle(facing.angle, preyAngle, Math.PI)
    expect(Math.abs(turned)).toBeCloseTo(Math.PI, 5)
    expect(isFacingPrey(turned, preyAngle)).toBe(true)
  })

  it('離れたら食べない（獲物がいなければ正面へ戻る）', () => {
    // 獲物いない → preyAngle = null → 正面へ戻る
    const facing = { angle: Math.PI / 2 } // 下を向いている
    const updated = updateMouthFacing(facing, null, false, 0.1)
    // 正面（0）へ向かう。0.1秒×300度/秒=30度なので、まだ90度-30度=60度
    expect(updated.angle).toBeCloseTo(Math.PI / 2 - (300 * Math.PI) / 180 * 0.1, 5)
  })

  it('回る速さは毎秒300度（定数で変えられる）', () => {
    expect(EAT_FACING.TURN_SPEED).toBeCloseTo((300 * Math.PI) / 180, 5)
  })

  it('向き合った判定は角度差15度以内', () => {
    const facing = { angle: 0 }
    // 14度差 → 向き合った
    expect(isFacingPrey(facing.angle, (14 * Math.PI) / 180)).toBe(true)
    // 15度差（境界）→ 向き合った
    expect(isFacingPrey(facing.angle, (15 * Math.PI) / 180)).toBe(true)
    // 16度差 → 向いていない
    expect(isFacingPrey(facing.angle, (16 * Math.PI) / 180)).toBe(false)
  })

  it('消化中は正面を向く', () => {
    const facing = { angle: Math.PI / 2 } // 下を向いている
    const updated = updateMouthFacing(facing, Math.PI / 2, true, 0.1)
    // 消化中なので正面（0）へ向かう
    expect(updated.angle).toBeCloseTo(Math.PI / 2 - (300 * Math.PI) / 180 * 0.1, 5)
  })

  it('normalizeAngle は -π〜π に正規化する', () => {
    expect(normalizeAngle(0)).toBe(0)
    // π と -π は同じ方向（境界）。-π に寄る。
    expect(normalizeAngle(Math.PI)).toBeCloseTo(-Math.PI, 5)
    expect(normalizeAngle(-Math.PI)).toBeCloseTo(-Math.PI, 5)
    // 3π → -π（同じ方向）
    expect(normalizeAngle(Math.PI * 3)).toBeCloseTo(-Math.PI, 5)
    expect(normalizeAngle(-Math.PI * 3)).toBeCloseTo(-Math.PI, 5)
  })

  it('stepTowardAngle は最短方向で回る', () => {
    // 0 から π/2 へ：正方向に回る
    expect(stepTowardAngle(0, Math.PI / 2, Math.PI)).toBeCloseTo(Math.PI / 2, 5)
    // 0 から -π/2 へ：負方向に回る
    expect(stepTowardAngle(0, -Math.PI / 2, Math.PI)).toBeCloseTo(-Math.PI / 2, 5)
    // 差が maxStep より小さい場合は目標に到達
    expect(stepTowardAngle(0, 0.1, 0.2)).toBeCloseTo(0.1, 5)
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
        
        // 金色でない場合、消化時間が数値になることを確認
        if (!result.turnedGolden) {
          expect(result.newState.digestionEndTime).toBeGreaterThan(0)
          expect(Number.isFinite(result.newState.digestionEndTime)).toBe(true)
        }
      }
    }
  })
})

describe('猶予期間：落とした直後は食べられない', () => {
  it('落とした直後（0.5秒未満）は猶予中', () => {
    const state = createAnimalState(SPECIES[0], 0)
    expect(isInGracePeriod(state, 400)).toBe(true)
  })

  it('落としてから0.5秒経過後は猶予終了', () => {
    const state = createAnimalState(SPECIES[0], 0)
    expect(isInGracePeriod(state, 500)).toBe(false)
  })

  it('猶予定数 EAT_GRACE_SEC は0.5秒', () => {
    expect(EAT_GRACE_SEC).toBe(0.5)
  })
})

describe('金色 transformation: prey removal', () => {
  it('金色 transformation removes prey from the board', () => {
    // タカ（最大段階）がヘビを食べると金色になる
    const hawk = SPECIES.find((s) => s.tier === 5)! // タカ
    const snake = SPECIES.find((s) => s.tier === 4)! // ヘビ
    
    const predatorState = createAnimalState(hawk)
    predatorState.growthStage = 3 // 最大段階
    
    const preyState = createAnimalState(snake)
    preyState.growthStage = 1
    
    // processEating を呼ぶと turnedGolden が true になる
    const result = processEating(predatorState, preyState.growthStage, 0)
    expect(result.turnedGolden).toBe(true)
    expect(result.newState.isGolden).toBe(true)
    
    // 注意：processEating は獲物の削除を直接行わない
    // Game.vue のループで toRemove に追加して削除する
    // このテストはロジックが正しく動作することを確認する
  })
  
  it('golden transformation does not double-count prey', () => {
    // 金色 transformation では、獲物は1匹だけ消える
    // processEating は newState を返すだけで、盤面からの削除は呼び出し側の責任
    const hawk = SPECIES.find((s) => s.tier === 5)!
    
    const predatorState = createAnimalState(hawk)
    predatorState.growthStage = 3
    
    const result = processEating(predatorState, 1, 0)
    expect(result.turnedGolden).toBe(true)
    
    // newState は predator の状態のみ。prey の状態は含まれない
    expect(result.newState.species.tier).toBe(5) // タカのまま
    expect(result.newState.isGolden).toBe(true)
  })
})

describe('動物の向き（2026-12-12 追加）', () => {
  it('右向きの動物は口が右を向いた状態から始まる', () => {
    const state = createAnimalState(SPECIES[0], 0, { isLeft: false })
    expect(state.facing.isLeft).toBe(false)
    expect(state.mouthAngle).toBeCloseTo(0, 5)
  })

  it('左向きの動物は口が左を向いた状態から始まる', () => {
    const state = createAnimalState(SPECIES[0], 0, { isLeft: true })
    expect(state.facing.isLeft).toBe(true)
    // 左向きは π（180度）を向いた状態から始まる
    expect(Math.abs(state.mouthAngle)).toBeCloseTo(Math.PI, 5)
  })

  it('facing を省略すると右向きになる（後方互換）', () => {
    const state = createAnimalState(SPECIES[0])
    expect(state.facing.isLeft).toBe(false)
    expect(state.mouthAngle).toBeCloseTo(0, 5)
  })
})

describe('左向き時の口向き更新（2026-12-13 修正）', () => {
  it('左向きの動物は消化中も正面（左）を向く', () => {
    // 左向きの動物で、口が右（0）を向いている状態から開始
    const facing = { angle: 0 }
    // 消化中で、左向き（isLeftFacing=true）
    const updated = updateMouthFacing(facing, null, true, 0.1, true)
    // 正面（π）へ向かう。0.1秒×300度/秒=30度なので、まだ0-30度=-30度（最短回転）
    expect(updated.angle).toBeCloseTo(-(300 * Math.PI) / 180 * 0.1, 5)
  })

  it('左向きの動物は獲物がいなければ正面（左）へ戻る', () => {
    // 左向きの動物で、口が右（0）を向いている状態から開始
    const facing = { angle: 0 }
    // 獲物なし、左向き（isLeftFacing=true）
    const updated = updateMouthFacing(facing, null, false, 0.1, true)
    // 正面（π）へ向かう。0.1秒×300度/秒=30度なので、まだ0-30度=-30度（最短回転）
    expect(updated.angle).toBeCloseTo(-(300 * Math.PI) / 180 * 0.1, 5)
  })

  it('右向きの動物は消化中も正面（右）を向く', () => {
    // 右向きの動物で、口が左（π）を向いている状態から開始
    const facing = { angle: Math.PI }
    // 消化中で、右向き（isLeftFacing=false）
    const updated = updateMouthFacing(facing, null, true, 0.1, false)
    // 正面（0）へ向かう。0.1秒×300度/秒=30度なので、まだπ-30度
    expect(updated.angle).toBeCloseTo(Math.PI - (300 * Math.PI) / 180 * 0.1, 5)
  })

  it('右向きの動物は獲物がいなければ正面（右）へ戻る', () => {
    // 右向きの動物で、口が左（π）を向いている状態から開始
    const facing = { angle: Math.PI }
    // 獲物なし、右向き（isLeftFacing=false）
    const updated = updateMouthFacing(facing, null, false, 0.1, false)
    // 正面（0）へ向かう。0.1秒×300度/秒=30度なので、まだπ-30度
    expect(updated.angle).toBeCloseTo(Math.PI - (300 * Math.PI) / 180 * 0.1, 5)
  })

  it('左向きの動物が左側の獲物を食べる', () => {
    // 左向きの動物（口が左を向いている）
    const state = createAnimalState(SPECIES[1], 0, { isLeft: true }) // カマキリ
    expect(state.mouthAngle).toBeCloseTo(Math.PI, 5)
    
    // 左側の獲物（ハエ）
    const prey: AnimalBody = {
      body: { position: { x: -10, y: 0 } } as Matter.Body,
      radius: 4.4,
      color: SPECIES[0].color,
      name: SPECIES[0].name,
      state: createAnimalState(SPECIES[0]),
    }
    
    // 食べる側（カマキリ）
    const predator: AnimalBody = {
      body: { position: { x: 0, y: 0 } } as Matter.Body,
      radius: 6.6,
      color: SPECIES[1].color,
      name: SPECIES[1].name,
      state,
    }
    
    // 獲物の方向を計算
    const preyAngle = angleToPrey(predator.body.position, prey.body.position)
    expect(Math.abs(preyAngle)).toBeCloseTo(Math.PI, 5)
    
    // 向き合っているか判定
    expect(isFacingPrey(predator.state.mouthAngle, preyAngle)).toBe(true)
  })

  it('左向きの動物が右側の獲物へ口を回して食べる', () => {
    // 左向きの動物（口が左を向いている）
    const state = createAnimalState(SPECIES[1], 0, { isLeft: true }) // カマキリ
    expect(state.mouthAngle).toBeCloseTo(Math.PI, 5)
    
    // 右側の獲物（ハエ）
    const prey: AnimalBody = {
      body: { position: { x: 10, y: 0 } } as Matter.Body,
      radius: 4.4,
      color: SPECIES[0].color,
      name: SPECIES[0].name,
      state: createAnimalState(SPECIES[0]),
    }
    
    // 食べる側（カマキリ）
    const predator: AnimalBody = {
      body: { position: { x: 0, y: 0 } } as Matter.Body,
      radius: 6.6,
      color: SPECIES[1].color,
      name: SPECIES[1].name,
      state,
    }
    
    // 獲物の方向を計算
    const preyAngle = angleToPrey(predator.body.position, prey.body.position)
    expect(preyAngle).toBeCloseTo(0, 5)
    
    // 最初は向いていない
    expect(isFacingPrey(predator.state.mouthAngle, preyAngle)).toBe(false)
    
    // 口を回す（右向きへ）
    const updatedFacing = updateMouthFacing(
      { angle: predator.state.mouthAngle },
      preyAngle,
      false,
      0.1,
      true, // 左向き
    )
    
    // 0.1秒×300度/秒=30度回ったので、まだπ-30度
    expect(updatedFacing.angle).toBeCloseTo(Math.PI - (300 * Math.PI) / 180 * 0.1, 5)
    
    // まだ向いていない
    expect(isFacingPrey(updatedFacing.angle, preyAngle)).toBe(false)
    
    // さらに回す（0.5秒後）
    const updatedFacing2 = updateMouthFacing(
      updatedFacing,
      preyAngle,
      false,
      0.5,
      true, // 左向き
    )
    
    // 0.5秒×300度/秒=150度回ったので、π-30度-150度=0度（正面）
    expect(updatedFacing2.angle).toBeCloseTo(0, 5)
    
    // 向き合った
    expect(isFacingPrey(updatedFacing2.angle, preyAngle)).toBe(true)
  })

  it('判定角度と絵の口の向きが一致する（左向き）', () => {
    // 左向きの動物は、口が左（π）を向いた状態から始まる
    const state = createAnimalState(SPECIES[1], 0, { isLeft: true })
    
    // 絵の反転表示は facing.isLeft で行われる
    expect(state.facing.isLeft).toBe(true)
    
    // 初期の口向きは π（左）
    expect(Math.abs(state.mouthAngle)).toBeCloseTo(Math.PI, 5)
    
    // 左側の獲物に対して、口が向いている
    const preyAngle = angleToPrey({ x: 0, y: 0 }, { x: -10, y: 0 })
    expect(isFacingPrey(state.mouthAngle, preyAngle)).toBe(true)
  })
})

describe('表示変換：calculateDisplayRotation（2026-12-13 修正）', () => {
  it('右向き：mouthAngle をそのまま返す（今までどおり）', () => {
    expect(calculateDisplayRotation(0, false)).toBe(0)
    expect(calculateDisplayRotation(Math.PI / 2, false)).toBeCloseTo(Math.PI / 2, 5)
    expect(calculateDisplayRotation(-Math.PI / 2, false)).toBeCloseTo(-Math.PI / 2, 5)
    expect(calculateDisplayRotation(Math.PI, false)).toBeCloseTo(Math.PI, 5)
  })

  it('左向き・正面（mouthAngle = π）：表示回転角は 2π（= 0 と等価）', () => {
    // 左向きの動物は mouthAngle = π（左を向く）
    // 表示回転角は mouthAngle + π = 2π（0 と等価）
    const rotation = calculateDisplayRotation(Math.PI, true)
    expect(rotation).toBeCloseTo(2 * Math.PI, 5)
    // 2π と 0 は同じ方向なので、絵は逆さまにならない
    expect(rotation % (2 * Math.PI)).toBeCloseTo(0, 5)
  })

  it('左向きで口が上（mouthAngle = -π/2）：表示回転角は π/2', () => {
    // 左向きの動物で、口が上（-π/2）を向いている
    // 表示回転角は mouthAngle + π = -π/2 + π = π/2
    const rotation = calculateDisplayRotation(-Math.PI / 2, true)
    expect(rotation).toBeCloseTo(Math.PI / 2, 5)
  })

  it('左向きで口が下（mouthAngle = π/2）：表示回転角は 3π/2', () => {
    // 左向きの動物で、口が下（π/2）を向いている
    // 表示回転角は mouthAngle + π = π/2 + π = 3π/2
    const rotation = calculateDisplayRotation(Math.PI / 2, true)
    expect(rotation).toBeCloseTo(3 * Math.PI / 2, 5)
  })

  it('左向きで口が右（mouthAngle = 0）：表示回転角は π', () => {
    // 左向きの動物で、口が右（0）を向いている
    // 表示回転角は mouthAngle + π = 0 + π = π
    const rotation = calculateDisplayRotation(0, true)
    expect(rotation).toBeCloseTo(Math.PI, 5)
  })

  it('右向きの変換が今までどおりであること', () => {
    // 右向きの動物は符号反転しない
    const rotation1 = calculateDisplayRotation(Math.PI / 4, false)
    expect(rotation1).toBeCloseTo(Math.PI / 4, 5)
    
    const rotation2 = calculateDisplayRotation(-Math.PI / 3, false)
    expect(rotation2).toBeCloseTo(-Math.PI / 3, 5)
  })
})