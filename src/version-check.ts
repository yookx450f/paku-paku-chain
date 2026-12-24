/**
 * 新版検知と自動リロードの機能（2026-12-24 追加）。
 *
 * - ビルドごとに変わる版番号（VITE_APP_VERSION）を localStorage に覚えておく。
 * - ゲーム開始前（プレイ中でないとき）に新版を見つけたら、同じ版では一度だけ
 *   自動で読み直す（無限リロード防止）。
 * - プレイ中に新版を見つけたら、盤面を消さずに小さな通知を出し、
 *   次のゲーム開始（リスタート）時に読み直す。
 * - 版確認に失敗してもゲームはそのまま遊べる（try/catch で握りつぶす）。
 */

import { getVersion } from './version'

/** 覚えている版番号のキー（localStorage） */
const VERSION_KEY = 'pakuPakuChainVersion'

/**
 * 新版の検知結果。
 * - 'first-visit': 初回訪問（版番号の記録がない）。リロードしない。
 * - 'updated': 新版がある。
 * - 'same': 同じ版。
 * - 'error': 確認に失敗（localStorage が使えないなど）。
 */
export type VersionCheckResult = 'first-visit' | 'updated' | 'same' | 'error'

/**
 * 新版があるか確認する。
 * @returns 検知結果
 */
export function checkVersion(): VersionCheckResult {
  try {
    const current = getVersion()
    const stored = localStorage.getItem(VERSION_KEY)
    if (stored === null) {
      // 初回訪問：今の版を記録するだけ（リロードしない）
      localStorage.setItem(VERSION_KEY, current)
      return 'first-visit'
    }
    if (stored !== current) {
      return 'updated'
    }
    return 'same'
  } catch {
    // localStorage が使えない環境では確認できないが、ゲームは止めない
    return 'error'
  }
}

/**
 * 新版を確定して、今の版番号を記録する。
 * リロードしたあとも同じ版では再度リロードしないようにする。
 */
export function markVersionSeen(): void {
  try {
    localStorage.setItem(VERSION_KEY, getVersion())
  } catch {
    // 記録できなくてもゲームはそのまま遊べる
  }
}