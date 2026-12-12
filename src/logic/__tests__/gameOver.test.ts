import { describe, it, expect } from 'vitest'
import { createGameOverState, updateGameOver, afterDropGameOver, limitLineY } from '../gameOver'
import { BOX_HEIGHT, LIMIT_LINE_FROM_BOTTOM_RATIO, T3 } from '../../game/constants'

describe('AC-07: 終了判定', () => {
  it('上限の線は箱の高さの下から75%（上から25%）の位置', () => {
    // 下から75% = 上から25%
    // y座標は上端が0、下端がBOX_HEIGHT
    // 上から25% = BOX_HEIGHT * 0.25
    expect(limitLineY()).toBe(BOX_HEIGHT * 0.25)
    expect(limitLineY()).toBe(BOX_HEIGHT * (1 - LIMIT_LINE_FROM_BOTTOM_RATIO))
  })

  it('上限の線より上にある動物が2秒続いたら終了する', () => {
    let state = createGameOverState()
    // 落とした時刻を十分前にする（猶予を過ぎている）
    state = afterDropGameOver(state, -3000)

    // 線より上にある動物（y < limitLineY）
    const lineY = limitLineY()
    const animals = [{ y: lineY - 10, droppedAt: -3000 }]

    // 1秒後：まだ終了しない
    const r1 = updateGameOver(state, animals, -2000)
    expect(r1.state.gameOver).toBe(false)
    expect(r1.blinking).toBe(true)

    // 2秒後：終了
    const r2 = updateGameOver(r1.state, animals, 0)
    expect(r2.state.gameOver).toBe(true)
  })

  it('途中で線より下に戻ったら計測がリセットされる', () => {
    let state = createGameOverState()
    state = afterDropGameOver(state, -2000)

    const lineY = limitLineY()
    const overAnimals = [{ y: lineY - 10, droppedAt: -2000 }]
    const underAnimals = [{ y: lineY + 10, droppedAt: -2000 }]

    // 1秒後：線より上
    const r1 = updateGameOver(state, overAnimals, -1000)
    expect(r1.state.overSince).toBe(-1000)
    expect(r1.blinking).toBe(true)

    // 1.5秒後：線より下に戻る → リセット
    const r2 = updateGameOver(r1.state, underAnimals, -500)
    expect(r2.state.overSince).toBe(0)
    expect(r2.blinking).toBe(false)

    // 再度線より上：0秒から測り直す
    const r3 = updateGameOver(r2.state, overAnimals, 0)
    expect(r3.state.overSince).toBe(0) // まだ1フレーム目
    expect(r3.blinking).toBe(true)
  })

  it('落とした直後1秒間は終了判定をしない', () => {
    let state = createGameOverState()
    // 落とした时刻を0にする
    state = afterDropGameOver(state, 0)

    const lineY = limitLineY()
    const animals = [{ y: lineY - 10, droppedAt: 0 }]

    // 0.5秒後：まだ判定しない（猶予中）
    const r1 = updateGameOver(state, animals, 500)
    expect(r1.state.gameOver).toBe(false)
    expect(r1.blinking).toBe(false) // 猶予中は点滅しない

    // 1秒後：猶予が過ぎるが、線より上の状態は0秒から
    const r2 = updateGameOver(r1.state, animals, 1000)
    expect(r2.state.gameOver).toBe(false)
  })

  it('落下中（落としてから0.5秒の待ち時間中）の動物は対象外', () => {
    let state = createGameOverState()
    state = afterDropGameOver(state, -2000)

    const lineY = limitLineY()
    // 落としてから0.3秒の動物（まだ落下中）
    const fallingAnimals = [{ y: lineY - 10, droppedAt: -300 }]

    // 1秒後：落下中の動物は対象外なので終了しない
    const r1 = updateGameOver(state, fallingAnimals, -1000)
    expect(r1.state.gameOver).toBe(false)
    expect(r1.blinking).toBe(false)
  })

  it('線より上にある動物が2秒続いた時点で終了する', () => {
    let state = createGameOverState()
    state = afterDropGameOver(state, -3000)

    const lineY = limitLineY()
    const animals = [{ y: lineY - 10, droppedAt: -3000 }]

    // 1秒後：overSince が記録される
    const r1 = updateGameOver(state, animals, -2000)
    expect(r1.state.overSince).toBe(-2000)

    // 2秒後：終了
    const r2 = updateGameOver(r1.state, animals, 0)
    expect(r2.state.gameOver).toBe(true)
  })

  it('GAME_OVER_SECONDS は 2 秒である', () => {
    expect(T3.GAME_OVER_SECONDS).toBe(2)
  })

  it('GAME_OVER_GRACE_SEC は 1 秒である', () => {
    expect(T3.GAME_OVER_GRACE_SEC).toBe(1)
  })
})