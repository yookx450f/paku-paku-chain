import { describe, it, expect } from 'vitest'
import { createGameOverState, updateGameOver, limitLineY } from '../gameOver'
import { BOX_HEIGHT, LIMIT_LINE_FROM_BOTTOM_RATIO, GAME_OVER } from '../../game/constants'

/**
 * 既存の動物：テスト開始時刻より十分前に落とされている。
 */
function makeExistingAnimal(y: number): { y: number; droppedAt: number } {
  return { y, droppedAt: -3000 }
}

/**
 * 新しく落とした動物：テスト開始時刻に落とされている。
 */
function makeNewAnimal(y: number): { y: number; droppedAt: number } {
  return { y, droppedAt: 0 }
}

/**
 * 時刻を進める補助関数。
 * startMs から endMs まで stepMs 刻みで updateGameOver を呼ぶ。
 * 各ステップで state を更新し、最終的な state を返す。
 */
function advanceTime(
  state: ReturnType<typeof createGameOverState>,
  animals: { y: number; droppedAt: number }[],
  startMs: number,
  endMs: number,
  stepMs: number = 100,
): { state: ReturnType<typeof createGameOverState>; blinking: boolean } {
  let current = state
  let lastBlinking = false
  for (let t = startMs; t <= endMs; t += stepMs) {
    const r = updateGameOver(current, animals, t)
    current = r.state
    lastBlinking = r.blinking
  }
  return { state: current, blinking: lastBlinking }
}

describe('AC-07: 終了判定（危険時間ベース）', () => {
  it('上限の線は箱の高さの下から75%（上から25%）の位置', () => {
    expect(limitLineY()).toBe(BOX_HEIGHT * 0.25)
    expect(limitLineY()).toBe(BOX_HEIGHT * (1 - LIMIT_LINE_FROM_BOTTOM_RATIO))
  })

  it('初期状態では危険時間0で、点滅しない', () => {
    const state = createGameOverState()
    expect(state.dangerTime).toBe(0)
    expect(state.gameOver).toBe(false)
    // 動物がいない状態で更新しても危険時間は0のまま
    const r = updateGameOver(state, [], 0)
    expect(r.state.dangerTime).toBe(0)
    expect(r.blinking).toBe(false)
  })

  it('既存の動物が線より上にいる間に0.5秒ごとに新しい動物を落とし続けても、危険時間は止まらず、合計2秒でゲームオーバー', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 既存の動物（線より上、落としてから0.5秒以上経過）
    const existingAnimal = makeExistingAnimal(lineY - 10)

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, [existingAnimal], 0)
    state = r0.state
    expect(state.dangerTime).toBe(0)

    // 0.5秒ごとに新しい動物を落としながら、100ms刻みで2秒進める
    let currentTime = 0
    for (let i = 0; i < 20; i++) {
      currentTime += 100
      // 0.5秒ごとに新しい動物を追加（0, 500, 1000, 1500ms）
      const animals = [existingAnimal]
      if (currentTime % 500 === 0 && currentTime > 0) {
        animals.push(makeNewAnimal(lineY - 10))
      }
      const r = updateGameOver(state, animals, currentTime)
      state = r.state
    }
    // 2秒に達してゲームオーバー
    expect(state.dangerTime).toBeCloseTo(2, 1)
    expect(state.gameOver).toBe(true)
  })

  it('落としてから0.49秒の新しい動物だけが線より上にいる場合、危険時間は増えない', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 新しく落とした動物（droppedAt: 0）
    const animals = [makeNewAnimal(lineY - 10)]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, animals, 0)
    state = r0.state
    expect(state.dangerTime).toBe(0)
    expect(r0.blinking).toBe(false)

    // 時刻100, 200, 300, 400, 490まで更新：危険時間は0のまま
    // （落としてから0.5秒未満なので判定対象外）
    for (const t of [100, 200, 300, 400, 490]) {
      const r = updateGameOver(state, animals, t)
      state = r.state
      expect(state.dangerTime).toBe(0)
    }

    // 時刻500まで更新：落としてから0.5秒になり判定対象になる
    // dangerTimeが増え始める
    const r500 = updateGameOver(state, animals, 500)
    expect(r500.state.dangerTime).toBeGreaterThan(0)
  })

  it('その動物が0.5秒になり中心が線より上にある場合、その時点から危険時間が増える', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 落としてから0.5秒の動物（判定対象になる）
    // テスト開始時刻（0）より0.5秒前に設定
    const animals = [{ y: lineY - 10, droppedAt: -500 }]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, animals, 0)
    state = r0.state
    expect(state.dangerTime).toBe(0)
    expect(r0.blinking).toBe(false)

    // 次の更新（0.1秒後）で危険時間が増え始める
    const r1 = updateGameOver(state, animals, 100)
    expect(r1.state.dangerTime).toBeGreaterThan(0)
    expect(r1.blinking).toBe(true)
  })

  it('危険時間1秒の後、0.25秒だけ全員が線の下へ戻ると、危険時間は0.5秒まで減る', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 既存の動物（線より上）
    const overAnimals = [makeExistingAnimal(lineY - 10)]
    // 既存の動物（線より下）
    const underAnimals = [makeExistingAnimal(lineY + 10)]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, overAnimals, 0)
    state = r0.state

    // 100ms刻みで1秒進める（時刻100, 200, ..., 1000）
    const r1 = advanceTime(state, overAnimals, 100, 1000)
    state = r1.state
    expect(state.dangerTime).toBeCloseTo(1, 1)

    // 50ms刻みで0.25秒進める（時刻1050, 1100, 1150, 1200, 1250）
    // 全員が線の下へ戻る
    const r2 = advanceTime(state, underAnimals, 1050, 1250, 50)
    state = r2.state
    // 1秒 - 0.25秒 * 2 = 0.5秒
    expect(state.dangerTime).toBeCloseTo(0.5, 1)
  })

  it('その後再び上へ戻ると、残り1.5秒でゲームオーバー', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 既存の動物（線より上）
    const overAnimals = [makeExistingAnimal(lineY - 10)]
    // 既存の動物（線より下）
    const underAnimals = [makeExistingAnimal(lineY + 10)]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, overAnimals, 0)
    state = r0.state

    // 100ms刻みで1秒進める
    const r1 = advanceTime(state, overAnimals, 100, 1000)
    state = r1.state
    expect(state.dangerTime).toBeCloseTo(1, 1)

    // 50ms刻みで0.25秒進める（全員が線の下へ戻る）
    const r2 = advanceTime(state, underAnimals, 1050, 1250, 50)
    state = r2.state
    expect(state.dangerTime).toBeCloseTo(0.5, 1)

    // その後、再び線より上へ戻る → 100ms刻みで1.5秒進める
    const r3 = advanceTime(state, overAnimals, 1300, 2800)
    state = r3.state
    // 0.5 + 1.5 = 2.0秒でゲームオーバー
    expect(state.gameOver).toBe(true)
  })

  it('危険時間1秒の後、0.5秒間全員が線の下にいると、危険時間は0に戻る', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 既存の動物（線より上）
    const overAnimals = [makeExistingAnimal(lineY - 10)]
    // 既存の動物（線より下）
    const underAnimals = [makeExistingAnimal(lineY + 10)]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, overAnimals, 0)
    state = r0.state

    // 100ms刻みで1秒進める
    const r1 = advanceTime(state, overAnimals, 100, 1000)
    state = r1.state
    expect(state.dangerTime).toBeCloseTo(1, 1)

    // 100ms刻みで0.5秒進める（全員が線の下にいる）
    const r2 = advanceTime(state, underAnimals, 1100, 1500)
    state = r2.state
    // 1秒 - 0.5秒 * 2 = 0秒（0未満にならない）
    expect(state.dangerTime).toBe(0)
  })

  it('危険時間1.9秒の後、0.1秒だけ下へ戻り再び上へ戻ると、1.7秒から再開して0.3秒後にゲームオーバー', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 既存の動物（線より上）
    const overAnimals = [makeExistingAnimal(lineY - 10)]
    // 既存の動物（線より下）
    const underAnimals = [makeExistingAnimal(lineY + 10)]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, overAnimals, 0)
    state = r0.state

    // 100ms刻みで1.9秒進める（時刻100, 200, ..., 1900）
    const r1 = advanceTime(state, overAnimals, 100, 1900)
    state = r1.state
    expect(state.dangerTime).toBeCloseTo(1.9, 1)

    // 0.1秒後：全員が線の下へ戻る → 危険時間は1.7秒になる（1.9 - 0.1*2 = 1.7）
    const r2 = updateGameOver(state, underAnimals, 2000)
    state = r2.state
    expect(state.dangerTime).toBeCloseTo(1.7, 1)

    // その後、再び線より上へ戻る → 100ms刻みで0.3秒進める
    const r3 = advanceTime(state, overAnimals, 2100, 2300)
    state = r3.state
    // 1.7 + 0.3 = 2.0秒でゲームオーバー
    expect(state.gameOver).toBe(true)
  })

  it('前回更新から5秒空いた1回の更新では、危険時間の増減は最大0.1秒分', () => {
    let state = createGameOverState()
    const lineY = limitLineY()
    // 既存の動物（線より上）
    const animals = [makeExistingAnimal(lineY - 10)]

    // 最初の更新：時刻0、危険時間は増減しない
    const r0 = updateGameOver(state, animals, 0)
    state = r0.state
    expect(state.dangerTime).toBe(0)

    // 5秒空いて1回だけ更新される
    const r = updateGameOver(state, animals, 5000)
    // 最大0.1秒分しか増えない
    expect(r.state.dangerTime).toBeCloseTo(0.1, 1)
  })

  it('GAME_OVER.DANGER_TIME_SEC は 2 秒である', () => {
    expect(GAME_OVER.DANGER_TIME_SEC).toBe(2)
  })

  it('GAME_OVER.DROP_GRACE_SEC は 0.5 秒である', () => {
    expect(GAME_OVER.DROP_GRACE_SEC).toBe(0.5)
  })

  it('GAME_OVER.RECOVERY_SPEED_MULTIPLIER は 2 である', () => {
    expect(GAME_OVER.RECOVERY_SPEED_MULTIPLIER).toBe(2)
  })

  it('GAME_OVER.MAX_DELTA_TIME_SEC は 0.1 秒である', () => {
    expect(GAME_OVER.MAX_DELTA_TIME_SEC).toBe(0.1)
  })
})