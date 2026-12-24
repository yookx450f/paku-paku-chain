/**
 * ビルド版番号の管理。
 * ビルドごとに変わる版番号を生成し、新版検知に使う。
 */

/**
 * 版番号を生成する。
 * ビルド時にタイムスタンプを使う。
 * @returns 版番号（例: "2026-12-24T03:45:00Z"）
 */
export function generateVersion(): string {
  return new Date().toISOString()
}

/**
 * 現在の版番号を取得する。
 * @returns 版番号
 */
export function getCurrentVersion(): string {
  // import.meta.env.VITE_APP_VERSION が設定されていればそれを使う
  // なければ generateVersion() の結果を使う
  return import.meta.env.VITE_APP_VERSION || generateVersion()
}