/**
 * 動物の絵の読み込みと管理。
 * 絵は public/animals/ に正方形PNGで配置されている。
 */

import { FLY_FLAP_INTERVAL_MS } from './constants'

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

  // すべての読み込み試行が完了したか
  return loadedImages.size > 0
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
 * @param frameCount フレームカウント（ハエの羽ばたき用）
 * @param isGolden 金色かどうか
 * @returns 表示する絵（読み込みに失敗した場合は null）
 */
export function getAnimalImage(
  speciesName: string,
  isDigesting: boolean,
  isEating: boolean,
  frameCount: number = 0,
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
    // frameCount を FLY_FLAP_INTERVAL_MS で割った商の偶奇で切り替える
    // flapOffset を加えて、個体ごとに位相をずらす
    // 例：FLY_FLAP_INTERVAL_MS = 500 の場合
    //   frameCount = 0: flapIndex = 0（500ms続く）
    //   frameCount = 1: flapIndex = 1（500ms続く）
    //   frameCount = 2: flapIndex = 0（500ms続く）
    const flapIndex = Math.floor((frameCount * FLY_FLAP_INTERVAL_MS + flapOffset) / FLY_FLAP_INTERVAL_MS) % 2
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