import { describe, it, expect } from 'vitest'
import { resolveBoard, FAMILY_BOARD, PUBLIC_BOARD } from '../host-routing'

describe('ランキングの保存先：ホスト名による振り分け', () => {
  it('game.digicross.jp は家族・ママ友用', () => {
    expect(resolveBoard('game.digicross.jp')).toBe(FAMILY_BOARD)
  })

  it('pakupaku.digicross.jp は公開用', () => {
    expect(resolveBoard('pakupaku.digicross.jp')).toBe(PUBLIC_BOARD)
  })

  it('localhost は家族・ママ友用として扱う', () => {
    expect(resolveBoard('localhost')).toBe(FAMILY_BOARD)
  })

  it('127.0.0.1 は家族・ママ友用として扱う', () => {
    expect(resolveBoard('127.0.0.1')).toBe(FAMILY_BOARD)
  })

  it('ポート付きの Host ヘッダーでも判定できる', () => {
    expect(resolveBoard('game.digicross.jp:443')).toBe(FAMILY_BOARD)
    expect(resolveBoard('pakupaku.digicross.jp:443')).toBe(PUBLIC_BOARD)
    expect(resolveBoard('localhost:8080')).toBe(FAMILY_BOARD)
  })

  it('大文字小文字が違っても判定できる', () => {
    expect(resolveBoard('GAME.DIGICROSS.JP')).toBe(FAMILY_BOARD)
    expect(resolveBoard('PakuPaku.DigiCross.JP')).toBe(PUBLIC_BOARD)
  })

  it('知らないホスト名では新しい保存先を作らず、家族・ママ友用に寄せる', () => {
    expect(resolveBoard('example.com')).toBe(FAMILY_BOARD)
    expect(resolveBoard('evil.pakupaku.digicross.jp')).toBe(FAMILY_BOARD)
    expect(resolveBoard('pakupaku.digicross.jp.evil.com')).toBe(FAMILY_BOARD)
    expect(resolveBoard('')).toBe(FAMILY_BOARD)
    expect(resolveBoard(undefined)).toBe(FAMILY_BOARD)
  })

  it('保存先は決められた2つから選ぶ', () => {
    const boards = new Set([
      resolveBoard('game.digicross.jp'),
      resolveBoard('pakupaku.digicross.jp'),
      resolveBoard('localhost'),
      resolveBoard('example.com'),
    ])
    expect(boards).toEqual(new Set([FAMILY_BOARD, PUBLIC_BOARD]))
  })

  it('家族側と公開側は別の保存先になる', () => {
    expect(resolveBoard('game.digicross.jp')).not.toBe(resolveBoard('pakupaku.digicross.jp'))
  })
})