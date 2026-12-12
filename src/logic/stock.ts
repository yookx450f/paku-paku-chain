import type { SpeciesDef } from '../game/constants'

/**
 * ストックの状態。
 */
export interface StockState {
  /** 預けている動物（いなければ null） */
  stored: SpeciesDef | null
  /** 入れ替え可能か（1回落とすごとに1回まで） */
  canSwap: boolean
}

/**
 * ストックの状態を新規作成する。
 */
export function createStockState(): StockState {
  return { stored: null, canSwap: true }
}

/**
 * ストックへの預け入れ、または入れ替えを行う。
 *
 * ルール：
 * - 預け場所が空のとき：今の動物を預けて、Next を今の動物にする。
 *   新しい Next は呼び出し側で抽選する。
 * - 預け場所が埋まっているとき：入れ替え。canSwap が true なら
 *   今の動物と預けている動物を入れ替え、canSwap を false にする。
 *   canSwap が false なら入れ替えられない。
 * - 落としたら（drop したとき）canSwap が true に戻る。
 *
 * @param stock 現在のストック状態
 * @param current 今の動物（Next）
 * @returns { stock, swapped } 更新後の状態と、入れ替えが起きたか
 */
export function depositOrSwap(
  stock: StockState,
  current: SpeciesDef,
): { stock: StockState; swapped: boolean } {
  if (stock.stored === null) {
    // 空の預け場所への預け入れ
    return {
      stock: { stored: current, canSwap: stock.canSwap },
      swapped: false,
    }
  }
  // 預け場所が埋まっている → 入れ替え
  if (!stock.canSwap) {
    // 入れ替え不可
    return { stock, swapped: false }
  }
  // 入れ替え：今の動物と預けている動物を入れ替える
  return {
    stock: { stored: current, canSwap: false },
    swapped: true,
  }
}

/**
 * 落としたあとの状態を返す（canSwap が true に戻る）。
 * @param stock 現在のストック状態
 * @returns 更新後の状態
 */
export function afterDrop(stock: StockState): StockState {
  return { ...stock, canSwap: true }
}