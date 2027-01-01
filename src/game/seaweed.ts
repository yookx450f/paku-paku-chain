/**
 * 海版の海草の配置（2027-01-01 追加）。
 *
 * コードで描く海草は廃止し、画伯の絵（わかめ・こんぶ・ひじき、public/animals-sea/）を配置する。
 * 本数・高さ・左右反転・位置はゲーム開始時（リスタート・モード切替時）にランダムで決める。
 * プレイ中は変わらない（毎フレーム変わったらはいけない）。
 *
 * このモジュールは純粋関数（物理・画面から切り離してテストできる）。
 */

import { SEA_BACKGROUND } from './constants'
import { SEAWEED_KEYS } from './images'

/** 海草1本分の配置 */
export interface SeaweedPlacement {
  /** 海草の種類キー（'wakame' | 'konbu' | 'hijiki'） */
  key: string
  /** 根の位置（箱の幅=100 に対する割合、0〜1） */
  xRatio: number
  /** 高さ（箱の高さ=160 に対する割合、SEAWEED_HEIGHT_RATIO の範囲） */
  heightRatio: number
  /** 左右反転するかどうか */
  flipped: boolean
  /** 揺れ用の位相（0〜2π）。根を軸にゆっくり揺れるときのずらし */
  phase: number
}

/**
 * 海草の配置を1回だけ生成する（ゲーム開始時・リスタート時・モード切替時に呼ぶ）。
 *
 * ルール：
 * - 本数は SEAWEED_COUNT（7〜9本）。
 * - 種類は3種類（わかめ・こんぶ・ひじき）を混ぜる。
 * - 高さは SEAWEED_HEIGHT_RATIO（箱の高さの15〜35%）の範囲で種類と場所ごとにばらす。
 * - 位置は箱の幅を本数で均等に分け、各区間内で少しだけずらす（端も使う）。
 * - 左右反転は約半数で混ぜる。
 * - 純粋関数。乱数は引数で受ける（テスト可能）。
 *
 * @param random 乱数生成関数（0以上1未満）。既定は Math.random
 * @returns 海草の配置の配列
 */
export function generateSeaweedLayout(
  random: () => number = Math.random,
): SeaweedPlacement[] {
  const { min, max } = SEA_BACKGROUND.SEAWEED_COUNT
  const count = min + Math.floor(random() * (max - min + 1))
  const { min: hMin, max: hMax } = SEA_BACKGROUND.SEAWEED_HEIGHT_RATIO
  const layout: SeaweedPlacement[] = []

  for (let i = 0; i < count; i++) {
    // 種類は循環で混ぜる（3種類すべてが必ず混ざる）
    const key = SEAWEED_KEYS[i % SEAWEED_KEYS.length]
    // 位置：箱の幅に重ならないよう、端から端までほぼ均等にまいて少しだけずらす
    const slotWidth = 1 / count
    const xRatio = (i + 0.2 + random() * 0.6) * slotWidth
    // 高さ：範囲内で乱数（種類によって若干差が出るよう、種類ごとの基点を足す）
    const baseHeight = hMin + (hMax - hMin) * ((i % SEAWEED_KEYS.length) / Math.max(1, SEAWEED_KEYS.length - 1))
    const heightRatio = Math.min(
      hMax,
      Math.max(hMin, baseHeight + (random() - 0.5) * (hMax - hMin) * 0.6),
    )
    layout.push({
      key,
      xRatio,
      heightRatio,
      flipped: random() < 0.5,
      phase: random() * Math.PI * 2,
    })
  }

  return layout
}