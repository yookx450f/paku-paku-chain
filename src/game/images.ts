/**
 * 動物の絵の読み込みと管理。
 * 絵は public/animals/ に正方形PNGで配置されている。
 * 2026-12-31: 海版（シー）の絵を public/animals-sea/ に追加した。
 * 海版は {species}-normal / {species}-golden / {species}-mouth のファイル名。
 * アオリイカとオキアミは口を開けた絵が無いので、食べる時も通常の絵のまま。
 */

import { FLY_FLAP_INTERVAL_MS, SEA_SPECIES } from './constants'

/** 動物の種類ごとの絵のパス */
const IMAGE_PATHS: Record<string, string[]> = {
  fly: ['/animals/fly-1.png', '/animals/fly-2.png'],
  mantis: ['/animals/mantis-1.png', '/animals/mantis-2.png', '/animals/mantis-3.png'],
  lizard: ['/animals/lizard-1.png', '/animals/lizard-2.png', '/animals/lizard-3.png'],
  snake: ['/animals/snake-1.png', '/animals/snake-2.png'],
  hawk: ['/animals/hawk-1.png', '/animals/hawk-2.png', '/animals/hawk-3.png'],
  'golden-hawk': ['/animals/golden-hawk.png'],
  'golden-mantis': ['/animals/golden-mantis-1.png'],
  'golden-lizard': ['/animals/golden-lizard-1.png'],
  'golden-snake': ['/animals/golden-snake-1.png'],
}

/**
 * 海版の絵のパス（2026-12-31 追加）。
 * ファイル名は {species}-normal.png / {species}-golden.png / {species}-mouth.png。
 * 口を開けた絵（mouth）が無い種類は配列に含めない（食べる時も通常の絵のまま）。
 */
/**
 * 海版の海草の絵（2027-01-01 追加）。
 * 画伯が描いたわかめ・こんぶ・ひじきの絵をそのまま使う。
 * 色や形は変えない（表示サイズと左右反転のみ可）。
 */
const SEAWEED_IMAGE_PATHS: Record<string, string> = {
  wakame: '/animals-sea/seaweed-wakame.png',
  konbu: '/animals-sea/seaweed-konbu.png',
  hijiki: '/animals-sea/seaweed-hijiki.png',
}

/** 海草の絵の種類キー一覧（配置生成時に使う） */
export const SEAWEED_KEYS = Object.keys(SEAWEED_IMAGE_PATHS) as string[]

const SEA_IMAGE_PATHS: Record<string, string[]> = {
  okiami: ['/animals-sea/okiami-normal.png'],
  iwashi: ['/animals-sea/iwashi-normal.png', '/animals-sea/iwashi-mouth.png', '/animals-sea/iwashi-golden.png'],
  aoriika: ['/animals-sea/aoriika-normal.png', '/animals-sea/aoriika-golden.png'],
  maaji: ['/animals-sea/maaji-normal.png', '/animals-sea/maaji-mouth.png', '/animals-sea/maaji-golden.png'],
  suzuki: ['/animals-sea/suzuki-normal.png', '/animals-sea/suzuki-mouth.png', '/animals-sea/suzuki-golden.png'],
  kuromaguro: ['/animals-sea/kuromaguro-normal.png', '/animals-sea/kuromaguro-mouth.png', '/animals-sea/kuromaguro-golden.png'],
  hohojirozame: ['/animals-sea/hohojirozame-normal.png', '/animals-sea/hohojirozame-mouth.png', '/animals-sea/hohojirozame-golden.png'],
  shachi: ['/animals-sea/shachi-normal.png', '/animals-sea/shachi-mouth.png', '/animals-sea/shachi-golden.png'],
}

/** 海版の名前 → キーの対応表 */
const SEA_NAME_MAP: Record<string, string> = {
  'オキアミ': 'okiami',
  'イワシ': 'iwashi',
  'アオリイカ': 'aoriika',
  'マアジ': 'maaji',
  'スズキ': 'suzuki',
  'クロマグロ': 'kuromaguro',
  'ホホジロザメ': 'hohojirozame',
  'シャチ': 'shachi',
}

/** 海版のキー → 読み込みマップのキー（mouth 用は '-mouth' サフィックス） */
export function seaImageKey(speciesName: string, isGolden: boolean, isEating: boolean): string {
  const key = SEA_NAME_MAP[speciesName]
  if (!key) return ''
  if (isGolden) return `${key}-golden`
  if (isEating) return `${key}-mouth`
  return `${key}-normal`
}

/** 読み込まれた絵を保持するマップ */
export const loadedImages: Map<string, HTMLImageElement[]> = new Map()

/** 読み込みが失敗した絵のパスを記録する */
const failedPaths: Set<string> = new Set()

/**
 * 動物の種類から絵のパスの配列を取得する。
 * 金色の絵（golden-{species}-1.png）がまだ無い場合は空配列を返す。
 * 呼び出し側は、空配列のときに通常の絵へ金色の色味を重ねる。
 * @param speciesName 動物の名前（例：'ハエ', 'カマキリ'）
 * @param isGolden 金色かどうか
 * @returns 絵のパスの配列
 */
export function getImagePaths(speciesName: string, isGolden: boolean = false): string[] {
  const nameMap: Record<string, string> = {
    'ハエ': 'fly',
    'カマキリ': 'mantis',
    'トカゲ': 'lizard',
    'ヘビ': 'snake',
    'タカ': 'hawk',
    '金の鷹': 'golden-hawk',
  }
  const key = nameMap[speciesName]
  if (!key) return []
  
  // 金色の動物の場合、golden-プレフィックスの絵があればそれを返す。
  // 金色の絵がまだ無い場合は空配列（呼び出し側で通常の絵+金色の色味を使う）
  if (isGolden && key !== 'golden-hawk') {
    const goldenKey = `golden-${key}`
    return IMAGE_PATHS[goldenKey] || []
  }
  
  return IMAGE_PATHS[key] || []
}

/**
 * 絵を1枚読み込む。
 * @param path 画像のパス
 * @returns 読み込まれた画像（失敗した場合は null）
 */
function loadImage(path: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => {
      failedPaths.add(path)
      console.warn(`[絵の読み込み] 失敗: ${path}`)
      resolve(null)
    }
    img.src = path
  })
}

/**
 * すべての動物の絵を読み込む。
 * ゲーム開始前に呼び出す。
 * @returns 読み込みが完了したかどうか
 */
export async function loadAllImages(): Promise<boolean> {
  for (const [key, paths] of Object.entries(IMAGE_PATHS)) {
    const images: HTMLImageElement[] = []
    for (const path of paths) {
      const img = await loadImage(path)
      if (img) {
        images.push(img)
      }
    }
    loadedImages.set(key, images)
  }

  // 海版の絵も読み込む（2026-12-31 追加）。sea-{key} の名前で保持する。
  for (const [key, paths] of Object.entries(SEA_IMAGE_PATHS)) {
    const images: HTMLImageElement[] = []
    for (const path of paths) {
      const img = await loadImage(path)
      if (img) {
        images.push(img)
      }
    }
    loadedImages.set(`sea-${key}`, images)
  }

  // 海版の海草の絵も読み込む（2027-01-01 追加）。sea-weed-{key} の名前で保持する。
  for (const [key, path] of Object.entries(SEAWEED_IMAGE_PATHS)) {
    const images: HTMLImageElement[] = []
    const img = await loadImage(path)
    if (img) {
      images.push(img)
    }
    loadedImages.set(`sea-weed-${key}`, images)
  }

  // すべての読み込み試行が完了したか
  return loadedImages.size > 0
}

/**
 * 海版の絵を表示するか判定して描画情報を返す（2026-12-31 追加）。
 * - 食べる瞬間は口を開けた絵（-mouth）。mouth の絵が無い種類（オキアミ・アオリイカ）は通常の絵のまま。
 * - 金色の時は金色の絵のまま（口を開けた絵と金色は両立しない）。
 * @param speciesName 海版の動物の名前
 * @param isGolden 金色かどうか
 * @param isEating 食べている最中かどうか
 * @returns { image, flapIndex } 読み込みに失敗した場合は image が null
 */
export function getSeaAnimalImage(
  speciesName: string,
  isGolden: boolean = false,
  isEating: boolean = false,
): { image: HTMLImageElement | null; flapIndex: number } {
  const key = SEA_NAME_MAP[speciesName]
  if (!key) return { image: null, flapIndex: 0 }

  // 海版の表示キー：golden > mouth > normal の順で選ぶ
  let imageKey: string
  if (isGolden) {
    imageKey = `${key}-golden`
  } else if (isEating) {
    // 口を開けた絵がある種類だけ mouth を使う（オキアミ・アオリイカは無いので normal のまま）
    const paths = SEA_IMAGE_PATHS[key]
    const mouthPath = paths.find((p) => p.includes('-mouth'))
    imageKey = mouthPath ? `${key}-mouth` : `${key}-normal`
  } else {
    imageKey = `${key}-normal`
  }

  const images = loadedImages.get(`sea-${key}`)
  if (!images || images.length === 0) return { image: null, flapIndex: 0 }

  // 読み込み順（normal, mouth, golden）から対応する絵を探す
  const paths = SEA_IMAGE_PATHS[key]
  const targetPath = paths.find((p) => {
    if (imageKey.endsWith('-golden')) return p.includes('-golden')
    if (imageKey.endsWith('-mouth')) return p.includes('-mouth')
    return p.includes('-normal')
  })
  const index = targetPath ? paths.indexOf(targetPath) : 0
  const image = images[index] ?? null
  return { image, flapIndex: 0 }
}

/** 海版の種かどうか */
export function isSeaSpecies(speciesName: string): boolean {
  return speciesName in SEA_NAME_MAP
}

/**
 * 海版の海草の絵を1枚取得する（2027-01-01 追加）。
 * @param key 海草の種類キー（'wakame' | 'konbu' | 'hijiki'）
 * @returns 読み込まれた絵。読み込めていない場合は null
 */
export function getSeaWeedImage(key: string): HTMLImageElement | null {
  const images = loadedImages.get(`sea-weed-${key}`)
  return images && images.length > 0 ? images[0] : null
}

/** 海版の種の表示倍率を返す（絵の表示倍率の調整表から読む） */
export function seaArtScale(speciesName: string): number {
  const species = SEA_SPECIES.find((s) => s.name === speciesName)
  return species?.artScale ?? 1
}

/**
 * 動物の状態から表示する絵を取得する。
 *
 * ルール：
 * - 通常：1枚目（ハエは1枚目と2枚目を交互に表示して羽根を動かす）
 * - 食べる相手へ口を回している間、または食べた瞬間：2枚目（鎌を伸ばす／口を開ける）
 * - 消化中：3枚目（目を閉じる）。3枚目が無い動物（ハエ・ヘビ）は通常の絵のまま「Zzz」を出す。
 * - 金の鷹：golden-hawk.png
 * - 金色の動物：golden-{species}-1.png（絵が無い場合は null を返し、呼び出し側で代替表示）
 *
 * @param speciesName 動物の名前
 * @param isDigesting 消化中かどうか
 * @param isEating 食べている最中かどうか（口を回している、または食べた瞬間）
 * @param elapsedMs ゲーム開始からの経過時間（ミリ秒、ハエの羽ばたき用）
 * @param isGolden 金色かどうか
 * @returns 表示する絵（読み込みに失敗した場合は null）
 */
export function getAnimalImage(
  speciesName: string,
  isDigesting: boolean,
  isEating: boolean,
  elapsedMs: number = 0,
  isGolden: boolean = false,
  flapOffset: number = 0,
): { image: HTMLImageElement | null; flapIndex: number } {
  const nameMap: Record<string, string> = {
    'ハエ': 'fly',
    'カマキリ': 'mantis',
    'トカゲ': 'lizard',
    'ヘビ': 'snake',
    'タカ': 'hawk',
    '金の鷹': 'golden-hawk',
  }
  const key = nameMap[speciesName]
  if (!key) return { image: null, flapIndex: 0 }

  // 金色の動物の場合、golden-プレフィックスの絵があればそれを使う。
  // 金色の絵がまだ無い動物は、通常の絵を返す（呼び出し側で金色の色味を重ねる）。
  let imageKey = key
  if (isGolden && key !== 'golden-hawk') {
    const goldenKey = `golden-${key}`
    const goldenImages = loadedImages.get(goldenKey)
    if (goldenImages && goldenImages.length > 0) {
      imageKey = goldenKey
    }
  }

  const images = loadedImages.get(imageKey)
  if (!images || images.length === 0) return { image: null, flapIndex: 0 }

  // 金の鷹は1枚だけ
  if (imageKey === 'golden-hawk') {
    return { image: images[0], flapIndex: 0 }
  }

  // 金色の絵がある場合は1枚だけ
  if (imageKey.startsWith('golden-')) {
    return { image: images[0], flapIndex: 0 }
  }

  // 消化中は3枚目（目を閉じる）
  if (isDigesting && images.length >= 3) {
    return { image: images[2], flapIndex: 0 }
  }

  // 食べている最中は2枚目（鎌を伸ばす／口を開ける）
  if (isEating && images.length >= 2) {
    return { image: images[1], flapIndex: 0 }
  }

  // ハエは1枚目と2枚目を交互に表示して羽根を動かす
  // flapOffset: 個体ごとにずらす値（0〜FLY_FLAP_INTERVAL_MS-1）
  if (key === 'fly') {
    // 経過時間（ミリ秒）を使って、FLY_FLAP_INTERVAL_MS ごとに切り替える
    // flapOffset を加えて、個体ごとに位相をずらす
    // 例：FLY_FLAP_INTERVAL_MS = 300 の場合
    //   elapsedMs = 0: flapIndex = 0（300ms続く）
    //   elapsedMs = 300: flapIndex = 1（300ms続く）
    //   elapsedMs = 600: flapIndex = 0（300ms続く）
    const flapIndex = Math.floor((elapsedMs + flapOffset) / FLY_FLAP_INTERVAL_MS) % 2
    return { image: images[flapIndex], flapIndex }
  }

  // 通常は1枚目
  return { image: images[0], flapIndex: 0 }
}

/**
 * 絵が読み込まれているか確認する。
 * 金色の絵（golden-{species}-1.png）がまだ無い場合は false を返す。
 * @param speciesName 動物の名前
 * @param isGolden 金色かどうか
 * @returns 読み込まれていれば true
 */
export function hasImage(speciesName: string, isGolden: boolean = false): boolean {
  const nameMap: Record<string, string> = {
    'ハエ': 'fly',
    'カマキリ': 'mantis',
    'トカゲ': 'lizard',
    'ヘビ': 'snake',
    'タカ': 'hawk',
    '金の鷹': 'golden-hawk',
  }
  const key = nameMap[speciesName]
  if (!key) return false
  
  // 金色の絵がまだ無い動物は false（呼び出し側で通常の絵+金色の色味を使う）
  let imageKey = key
  if (isGolden && key !== 'golden-hawk') {
    imageKey = `golden-${key}`
  }
  
  const images = loadedImages.get(imageKey)
  return images !== undefined && images.length > 0
}

/**
 * 動物の種類で読み込まれている絵の枚数を返す。
 * 3枚目（目を閉じる）の有無の判定に使う。
 * 金色の絵（golden-{species}-1.png）がまだ無い場合は 0 を返す。
 * @param speciesName 動物の名前
 * @param isGolden 金色かどうか
 * @returns 読み込まれている絵の枚数（0なら絵なし）
 */
export function getImageCount(speciesName: string, isGolden: boolean = false): number {
  const nameMap: Record<string, string> = {
    'ハエ': 'fly',
    'カマキリ': 'mantis',
    'トカゲ': 'lizard',
    'ヘビ': 'snake',
    'タカ': 'hawk',
    '金の鷹': 'golden-hawk',
  }
  const key = nameMap[speciesName]
  if (!key) return 0
  
  // 金色の絵がまだ無い動物は 0（呼び出し側で通常の絵+金色の色味を使う）
  let imageKey = key
  if (isGolden && key !== 'golden-hawk') {
    imageKey = `golden-${key}`
  }
  
  return loadedImages.get(imageKey)?.length ?? 0
}

/**
 * 読み込みが失敗した絵のパスを取得する。
 * @returns 失敗したパスの配列
 */
export function getFailedPaths(): string[] {
  return Array.from(failedPaths)
}