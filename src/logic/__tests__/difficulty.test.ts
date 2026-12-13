import { describe, it, expect } from 'vitest'
import { getDifficultyLevel, DIFFICULTY_LEVELS } from '../difficulty'

describe('難易度段階の境界', () => {
  it('0秒〜2分未満はLv1', () => {
    expect(getDifficultyLevel(0).level).toBe(1)
    expect(getDifficultyLevel(60).level).toBe(1)
    expect(getDifficultyLevel(119.999).level).toBe(1)
  })

  it('2分ちょうどはLv2', () => {
    expect(getDifficultyLevel(120).level).toBe(2)
    expect(getDifficultyLevel(121).level).toBe(2)
  })

  it('5分ちょうどはLv3', () => {
    expect(getDifficultyLevel(300).level).toBe(3)
    expect(getDifficultyLevel(301).level).toBe(3)
  })

  it('8分ちょうどはLv4', () => {
    expect(getDifficultyLevel(480).level).toBe(4)
    expect(getDifficultyLevel(481).level).toBe(4)
  })

  it('各段階の出現率が正しい', () => {
    expect(DIFFICULTY_LEVELS[0].rates).toEqual([44, 30, 17, 6, 3])
    expect(DIFFICULTY_LEVELS[1].rates).toEqual([40, 25, 20, 10, 5])
    expect(DIFFICULTY_LEVELS[2].rates).toEqual([34, 24, 22, 13, 7])
    expect(DIFFICULTY_LEVELS[3].rates).toEqual([28, 22, 24, 16, 10])
  })

  it('各段階の救済閾値が正しい', () => {
    expect(DIFFICULTY_LEVELS[0].rescueThreshold).toBe(6)
    expect(DIFFICULTY_LEVELS[1].rescueThreshold).toBe(6)
    expect(DIFFICULTY_LEVELS[2].rescueThreshold).toBe(7)
    expect(DIFFICULTY_LEVELS[3].rescueThreshold).toBe(8)
  })
})