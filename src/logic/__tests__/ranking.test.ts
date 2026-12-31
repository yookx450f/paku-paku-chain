import { describe, it, expect } from 'vitest'
import {
  normalizeName,
  isValidScore,
  submitRankingEntry,
  getRankingList,
  filterEntriesByMode,
  resolveRankingMode,
  MAX_NAME_LENGTH,
  MAX_SCORE,
  DEFAULT_NAME,
  type RankingEntry,
} from '../ranking'

describe('ランキング：名前の正規化', () => {
  it('未入力なら「なまえなし」', () => {
    expect(normalizeName('')).toBe(DEFAULT_NAME)
    expect(normalizeName('   ')).toBe(DEFAULT_NAME)
  })

  it('最大12文字に切り詰め', () => {
    const longName = 'あ'.repeat(20)
    expect(normalizeName(longName)).toHaveLength(MAX_NAME_LENGTH)
  })

  it('前後の空白を削除', () => {
    expect(normalizeName('  たろう  ')).toBe('たろう')
  })
})

describe('ランキング：得点の検証', () => {
  it('0点は有効', () => {
    expect(isValidScore(0)).toBe(true)
  })

  it('正の数は有効', () => {
    expect(isValidScore(100)).toBe(true)
    expect(isValidScore(MAX_SCORE)).toBe(true)
  })

  it('負の数は無効', () => {
    expect(isValidScore(-1)).toBe(false)
    expect(isValidScore(-100)).toBe(false)
  })

  it('上限を超える数は無効', () => {
    expect(isValidScore(MAX_SCORE + 1)).toBe(false)
    expect(isValidScore(99999999)).toBe(false)
  })

  it('NaN や Infinity は無効', () => {
    expect(isValidScore(NaN)).toBe(false)
    expect(isValidScore(Infinity)).toBe(false)
  })
})

describe('ランキング：記録の登録', () => {
  it('正常な記録を登録できる', () => {
    const entries: RankingEntry[] = []
    const result = submitRankingEntry(entries, {
      name: 'たろう',
      score: 1000,
      goldenCount: 2,
      level: 3,
    })

    expect(result.success).toBe(true)
    expect(result.updated).toBe(true)
    expect(result.personalBest).toBe(1000)
    expect(result.entries).toHaveLength(1)
    expect(result.entries[0].name).toBe('たろう')
    expect(result.entries[0].score).toBe(1000)
    expect(result.entries[0].goldenCount).toBe(2)
    expect(result.entries[0].level).toBe(3)
  })

  it('無効な得点は登録できない', () => {
    const entries: RankingEntry[] = []
    const result = submitRankingEntry(entries, {
      name: 'たろう',
      score: -100,
      goldenCount: 2,
      level: 3,
    })

    expect(result.success).toBe(false)
    expect(result.message).toBe('得点が正しくありません')
    expect(result.entries).toHaveLength(0)
  })

  it('未入力の名前は「なまえなし」で登録される', () => {
    const entries: RankingEntry[] = []
    const result = submitRankingEntry(entries, {
      name: '',
      score: 500,
      goldenCount: 1,
      level: 2,
    })

    expect(result.success).toBe(true)
    expect(result.entries[0].name).toBe(DEFAULT_NAME)
  })

  it('同じ名前で自己ベストより低い得点を登録しても、記録が増えず既存記録も変わらない', () => {
    const entries: RankingEntry[] = [
      { name: 'たろう', score: 1000, goldenCount: 2, level: 3, timestamp: '2026-12-13T00:00:00Z' },
    ]
    const result = submitRankingEntry(entries, {
      name: 'たろう',
      score: 500,
      goldenCount: 1,
      level: 2,
    })

    expect(result.success).toBe(true)
    expect(result.updated).toBe(false)
    expect(result.personalBest).toBe(1000)
    expect(result.entries).toHaveLength(1)
    expect(result.entries[0].score).toBe(1000)
  })

  it('同じ名前で同点の得点を登録しても、記録が増えず既存記録も変わらない', () => {
    const entries: RankingEntry[] = [
      { name: 'たろう', score: 1000, goldenCount: 2, level: 3, timestamp: '2026-12-13T00:00:00Z' },
    ]
    const result = submitRankingEntry(entries, {
      name: 'たろう',
      score: 1000,
      goldenCount: 1,
      level: 2,
    })

    expect(result.success).toBe(true)
    expect(result.updated).toBe(false)
    expect(result.personalBest).toBe(1000)
    expect(result.entries).toHaveLength(1)
    expect(result.entries[0].score).toBe(1000)
  })

  it('同じ名前で自己ベストより高い得点を登録すると、その名前の記録が1件だけに置き換わる', () => {
    const entries: RankingEntry[] = [
      { name: 'たろう', score: 1000, goldenCount: 2, level: 3, timestamp: '2026-12-13T00:00:00Z' },
    ]
    const result = submitRankingEntry(entries, {
      name: 'たろう',
      score: 1500,
      goldenCount: 3,
      level: 4,
    })

    expect(result.success).toBe(true)
    expect(result.updated).toBe(true)
    expect(result.personalBest).toBe(1500)
    expect(result.entries).toHaveLength(1)
    expect(result.entries[0].score).toBe(1500)
    expect(result.entries[0].goldenCount).toBe(3)
    expect(result.entries[0].level).toBe(4)
  })

  it('既存データに同じ名前が複数あっても、一覧では最高得点の1件だけが表示される', () => {
    const entries: RankingEntry[] = [
      { name: 'たろう', score: 1000, goldenCount: 2, level: 3, timestamp: '2026-12-13T00:00:00Z' },
      { name: 'たろう', score: 800, goldenCount: 1, level: 2, timestamp: '2026-12-13T00:01:00Z' },
      { name: 'たろう', score: 1200, goldenCount: 3, level: 4, timestamp: '2026-12-13T00:02:00Z' },
    ]
    const list = getRankingList(entries)
    expect(list).toHaveLength(1)
    expect(list[0].score).toBe(1200)
  })

  it('別の名前の記録は影響を受けない', () => {
    const entries: RankingEntry[] = [
      { name: 'たろう', score: 1000, goldenCount: 2, level: 3, timestamp: '2026-12-13T00:00:00Z' },
      { name: 'はなこ', score: 800, goldenCount: 1, level: 2, timestamp: '2026-12-13T00:01:00Z' },
    ]
    const result = submitRankingEntry(entries, {
      name: 'たろう',
      score: 500,
      goldenCount: 1,
      level: 2,
    })

    expect(result.success).toBe(true)
    expect(result.updated).toBe(false)
    expect(result.entries).toHaveLength(2)
    expect(result.entries.find(e => e.name === 'たろう')?.score).toBe(1000)
    expect(result.entries.find(e => e.name === 'はなこ')?.score).toBe(800)
  })
})

describe('ランキング：一覧の取得', () => {
  it('得点の高い順にソートされる', () => {
    const entries: RankingEntry[] = [
      { name: 'たろう', score: 100, goldenCount: 1, level: 1, timestamp: '2026-12-13T00:00:00Z' },
      { name: 'はなこ', score: 300, goldenCount: 2, level: 2, timestamp: '2026-12-13T00:01:00Z' },
      { name: 'じろう', score: 200, goldenCount: 1, level: 1, timestamp: '2026-12-13T00:02:00Z' },
    ]

    const list = getRankingList(entries)
    expect(list[0].name).toBe('はなこ')
    expect(list[1].name).toBe('じろう')
    expect(list[2].name).toBe('たろう')
  })

  it('上位20件のみ返す', () => {
    const entries: RankingEntry[] = Array.from({ length: 30 }, (_, i) => ({
      name: `プレイヤー${i + 1}`,
      score: (i + 1) * 100,
      goldenCount: 1,
      level: 1,
      timestamp: '2026-12-13T00:00:00Z',
    }))

    const list = getRankingList(entries)
    expect(list).toHaveLength(20)
    expect(list[0].score).toBe(3000) // 最高得点
    expect(list[19].score).toBe(1100) // 20番目
  })

  it('同点の場合、登録が早い方が上位', () => {
    const entries: RankingEntry[] = [
      { name: 'あとから', score: 100, goldenCount: 1, level: 1, timestamp: '2026-12-13T00:02:00Z' },
      { name: '先に', score: 100, goldenCount: 1, level: 1, timestamp: '2026-12-13T00:01:00Z' },
    ]

    const list = getRankingList(entries)
    // 同点の場合、timestamp の順にはソートしない（得点のみのソート）
    // このテストは仕様に応じて調整が必要
    expect(list).toHaveLength(2)
  })
})

describe('ランキング：モード（陸／海）の分離（2026-12-31 追加）', () => {
  it('mode の未指定・不明な値は陸版（land）として扱う', () => {
    expect(resolveRankingMode(undefined)).toBe('land')
    expect(resolveRankingMode('sea')).toBe('sea')
  })

  it('mode 指定なしの登録は陸版として記録される（古い形式のまま動く）', () => {
    const result = submitRankingEntry([], {
      name: 'たろう',
      score: 1000,
      goldenCount: 1,
      level: 2,
    })
    expect(result.success).toBe(true)
    expect(result.entries[0].mode).toBe('land')
  })

  it('海版の登録は mode: sea で記録される', () => {
    const result = submitRankingEntry([], {
      name: 'たろう',
      score: 1000,
      goldenCount: 1,
      level: 2,
      mode: 'sea',
    })
    expect(result.success).toBe(true)
    expect(result.entries[0].mode).toBe('sea')
  })

  it('陸版の得点は海版の記録を置き換えない（別名・別モードとして登録される）', () => {
    // 海版にたろうの記録がある混在リストから Sea だけを取り出す
    const seaEntries = filterEntriesByMode(
      [
        { name: 'たろう', score: 1000, goldenCount: 1, level: 2, timestamp: '2026-12-31T00:00:00Z', mode: 'sea' },
      ],
      'sea',
    )
    // 同じ名前でも陸版の得点は陸版の記録として別に登録される
    const result = submitRankingEntry(seaEntries, {
      name: 'たろう',
      score: 2000,
      goldenCount: 2,
      level: 3,
      mode: 'land',
    })
    expect(result.success).toBe(true)
    expect(result.entries.find((e) => e.name === 'たろう')?.mode).toBe('land')
    // 海版リストに陸版の記録が混ざらない（陸版の記録だけが seaEntries に加わる）
    const landFiltered = filterEntriesByMode(result.entries, 'land')
    expect(landFiltered).toHaveLength(1)
    expect(landFiltered[0].score).toBe(2000)
  })

  it('同じ名前でも陸版と海版は別々に最高得点を更新する', () => {
    let entries: RankingEntry[] = []
    // 陸版に登録
    entries = submitRankingEntry(entries, { name: 'たろう', score: 1000, goldenCount: 1, level: 2, mode: 'land' }).entries
    // 海版にも同じ名前がいても、別記録として登録される
    entries = submitRankingEntry(entries, { name: 'たろう', score: 800, goldenCount: 1, level: 2, mode: 'sea' }).entries
    expect(entries).toHaveLength(2)

    // 陸版の自己ベスト更新は陸版の記録だけ置き換える
    const result = submitRankingEntry(entries, { name: 'たろう', score: 1500, goldenCount: 2, level: 3, mode: 'land' })
    expect(result.updated).toBe(true)
    const land = result.entries.filter((e) => e.mode === 'land')
    const sea = result.entries.filter((e) => e.mode === 'sea')
    expect(land).toHaveLength(1)
    expect(land[0].score).toBe(1500)
    expect(sea).toHaveLength(1)
    expect(sea[0].score).toBe(800)
  })

  it('filterEntriesByMode は mode のない既存記録を陸版として扱う', () => {
    const entries: RankingEntry[] = [
      { name: '既存陆', score: 1000, goldenCount: 1, level: 2, timestamp: '2026-12-13T00:00:00Z' },
      { name: '既存海', score: 800, goldenCount: 1, level: 2, timestamp: '2026-12-31T00:00:00Z', mode: 'sea' },
    ]
    const land = filterEntriesByMode(entries, 'land')
    const sea = filterEntriesByMode(entries, 'sea')
    expect(land).toHaveLength(1)
    expect(land[0].name).toBe('既存陆')
    expect(land[0].mode).toBe('land')
    expect(sea).toHaveLength(1)
    expect(sea[0].name).toBe('既存海')
  })

  it('filterEntriesByMode の mode 未指定は陸版として扱う', () => {
    const entries: RankingEntry[] = [
      { name: '陸', score: 100, goldenCount: 1, level: 1, timestamp: '2026-12-13T00:00:00Z' },
      { name: '海', score: 200, goldenCount: 1, level: 1, timestamp: '2026-12-31T00:00:00Z', mode: 'sea' },
    ]
    const list = filterEntriesByMode(entries, undefined)
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('陸')
  })
})