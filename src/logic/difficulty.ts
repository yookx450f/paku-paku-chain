/**
 * 難易度段階の定義。
 * 経過時間から段階を決める。
 */

/**
 * 難易度段階の定義。
 */
export interface DifficultyLevel {
  /** 段階（1〜4） */
  level: number
  /** 開始時間（秒） */
  startTime: number
  /** 出現率（ハエ／カマキリ／トカゲ／ヘビ／タカ） */
  rates: [number, number, number, number, number]
  /** 救済の発動に必要な匹数 */
  rescueThreshold: number
}

/**
 * 難易度段階のテーブル。
 * 経過時間から段階を決める。
 */
export const DIFFICULTY_LEVELS: DifficultyLevel[] = [
  {
    level: 1,
    startTime: 0,
    rates: [44, 30, 17, 6, 3],
    rescueThreshold: 6,
  },
  {
    level: 2,
    startTime: 120, // 2分
    rates: [40, 25, 20, 10, 5],
    rescueThreshold: 6,
  },
  {
    level: 3,
    startTime: 300, // 5分
    rates: [34, 24, 22, 13, 7],
    rescueThreshold: 7,
  },
  {
    level: 4,
    startTime: 480, // 8分
    rates: [28, 22, 24, 16, 10],
    rescueThreshold: 8,
  },
]

/**
 * 経過時間から難易度段階を求める。
 *
 * @param elapsedSeconds 経過時間（秒）
 * @returns 難易度段階
 */
export function getDifficultyLevel(elapsedSeconds: number): DifficultyLevel {
  // 経過時間から段階を求める
  // 最後の段階から順にチェックして、経過時間が開始時間以上の最初の段階を返す
  for (let i = DIFFICULTY_LEVELS.length - 1; i >= 0; i--) {
    if (elapsedSeconds >= DIFFICULTY_LEVELS[i].startTime) {
      return DIFFICULTY_LEVELS[i]
    }
  }
  // 万一のフォールバック（通常は到達しない）
  return DIFFICULTY_LEVELS[0]
}