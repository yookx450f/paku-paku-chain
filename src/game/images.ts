/**
 * 動物の絵の読み込みと管理。
 * 絵は public/animals/ に正方形PNGで配置されている。
 */

/** 動物の種類ごとの絵のパス */
const IMAGE_PATHS: Record<string, string[]> = {
  fly: ['/animals/fly-1.png', '/animals/fly-2.png'],
  mantis: ['/animals/mantis-1.png', '/animals/mantis-2.png', '/animals/mantis-3.png'],
  lizard: ['/animals/lizard-1.png', '/animals/lizard-2.png', '/animals/lizard-3.png'],
  snake: ['/animals/snake-1.png', '/animals/snake-2.png'],
  hawk: ['/animals/hawk-1.png', '/animals/hawk-2.png', '/animals/hawk-3.png'],
  'golden-hawk': ['/animals/golden-hawk.png'],
}

/** 読み込まれた絵を保持するマップ */
const loadedImages: Map<string, HTMLImageElement[]> = new Map()

/** 読み込みが失敗した絵のパスを記録する */
const failedPaths: Set<string> = new Set()

/**
 * 動物の種類から絵のパスの配列を取得する。
 * @param speciesName 動物の名前（例：'ハエ', 'カマキリ'）
 * @returns 絵のパスの配列
 */
export function getImagePaths(speciesName: string): string[] {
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
 *
 * @param speciesName 動物の名前
 * @param isDigesting 消化中かどうか
 * @param isEating 食べている最中かどうか（口を回している、または食べた瞬間）
 * @param frameCount フレームカウント（ハエの羽ばたき用）
 * @returns 表示する絵（読み込みに失敗した場合は null）
 */
export function getAnimalImage(
  speciesName: string,
  isDigesting: boolean,
  isEating: boolean,
  frameCount: number = 0,
): HTMLImageElement | null {
  const nameMap: Record<string, string> = {
    'ハエ': 'fly',
    'カマキリ': 'mantis',
    'トカゲ': 'lizard',
    'ヘビ': 'snake',
    'タカ': 'hawk',
    '金の鷹': 'golden-hawk',
  }
  const key = nameMap[speciesName]
  if (!key) return null

  const images = loadedImages.get(key)
  if (!images || images.length === 0) return null

  // 金の鷹は1枚だけ
  if (key === 'golden-hawk') {
    return images[0]
  }

  // 消化中は3枚目（目を閉じる）
  if (isDigesting && images.length >= 3) {
    return images[2]
  }

  // 食べている最中は2枚目（鎌を伸ばす／口を開ける）
  if (isEating && images.length >= 2) {
    return images[1]
  }

  // ハエは1枚目と2枚目を交互に表示して羽根を動かす
  if (key === 'fly') {
    return images[frameCount % 2]
  }

  // 通常は1枚目
  return images[0]
}

/**
 * 絵が読み込まれているか確認する。
 * @param speciesName 動物の名前
 * @returns 読み込まれていれば true
 */
export function hasImage(speciesName: string): boolean {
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
  const images = loadedImages.get(key)
  return images !== undefined && images.length > 0
}

/**
 * 動物の種類で読み込まれている絵の枚数を返す。
 * 3枚目（目を閉じる）の有無の判定に使う。
 * @param speciesName 動物の名前
 * @returns 読み込まれている絵の枚数（0なら絵なし）
 */
export function getImageCount(speciesName: string): number {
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
  return loadedImages.get(key)?.length ?? 0
}

/**
 * 読み込みが失敗した絵のパスを取得する。
 * @returns 失敗したパスの配列
 */
export function getFailedPaths(): string[] {
  return Array.from(failedPaths)
}