/**
 * 新版検知と自動リロードの機能。
 * ビルドごとに変わる版番号を監視し、新版があればリロードする。
 */

import { getCurrentVersion } from './version'

/** 前回チェックした版番号を保存するキー（localStorage） */
const VERSION_STORAGE_KEY = 'paku-paku-chain-version'

/** リロード済みフラグを保存するキー（無限リロード防止） */
const RELOAD_FLAG_KEY = 'paku-paku-chain-reloaded'

/**
 * 新版があるかチェックし、必要ならリロードする。
 * プレイ中でなければ自動リロード、プレイ中なら通知のみ。
 * @param isPlaying プレイ中のかどうか
 * @param onNewVersionDetected 新版検知時のコールバック（プレイ中の通知用）
 */
export function checkForNewVersion(
  isPlaying: boolean,
  onNewVersionDetected?: () => void,
): void {
  const currentVersion = getCurrentVersion()
  const storedVersion = localStorage.getItem(VERSION_STORAGE_KEY)
  const reloadedFlag = localStorage.getItem(RELOAD_FLAG_KEY)

  // 版番号が異なる場合
  if (storedVersion !== currentVersion) {
    // 同じ版では一度だけリロードする（無限リロード防止）
    if (reloadedFlag !== currentVersion) {
      localStorage.setItem(RELOAD_FLAG_KEY, currentVersion)
      localStorage.setItem(VERSION_STORAGE_KEY, currentVersion)

      if (!isPlaying) {
        // プレイ中でなければ自動リロード
        window.location.reload()
        return
      }
    }

    // プレイ中なら通知のみ
    if (isPlaying && onNewVersionDetected) {
      onNewVersionDetected()
    }
  } else {
    // 版番号が同じ場合は、リロードフラグをクリア
    localStorage.removeItem(RELOAD_FLAG_KEY)
    localStorage.setItem(VERSION_STORAGE_KEY, currentVersion)
  }
}

/**
 * 現在の版番号を取得する。
 * @returns 版番号
 */
export function getVersion(): string {
  return getCurrentVersion()
}