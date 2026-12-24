/**
 * ビルド版番号（2026-12-24 追加）。
 *
 * vite.config.ts の define で import.meta.env.VITE_APP_VERSION に
 * ビルド時刻のISO文字列が入る。開発中（define がない場合）は
 * 'dev' を返す。
 */

/**
 * 現在の版番号を返す。
 * @returns 版番号（ビルド時刻のISO文字列、または 'dev'）
 */
export function getVersion(): string {
  return import.meta.env.VITE_APP_VERSION ?? 'dev'
}