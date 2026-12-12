import { BOX_WIDTH, BOX_HEIGHT, LIMIT_LINE_FROM_BOTTOM_RATIO } from './constants'
import type { AnimalBody } from './physics'

/**
 * Canvas に箱・図形・ガイド線・上限線を描く。
 * 座標はゲーム内単位（箱の幅=100）。scale は px / ゲーム単位。
 * offsetX / offsetY は箱の原点の px 位置（HUD 分などのオフセット）。
 */
export function render(
  ctx: CanvasRenderingContext2D,
  animals: AnimalBody[],
  guideX: number | null,
  guideRadius: number,
  guideColor: string,
  scale: number,
  offsetX: number,
  offsetY: number,
) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height

  // 背景（キャンバス全体）
  ctx.fillStyle = '#1e2430'
  ctx.fillRect(0, 0, w, h)

  ctx.save()
  ctx.translate(offsetX, offsetY)
  ctx.scale(scale, scale)

  // 箱の内側（うっすら）
  ctx.fillStyle = '#2a3242'
  ctx.fillRect(0, 0, BOX_WIDTH, BOX_HEIGHT)

  // 箱の壁と床
  ctx.strokeStyle = '#e0e6ef'
  ctx.lineWidth = 2
  ctx.beginPath()
  // 左壁
  ctx.moveTo(0, 0)
  ctx.lineTo(0, BOX_HEIGHT)
  // 床
  ctx.lineTo(BOX_WIDTH, BOX_HEIGHT)
  // 右壁
  ctx.lineTo(BOX_WIDTH, 0)
  ctx.stroke()

  // 上限の線（T1 では表示のみ、終了判定は実装しない）
  // 下から75%の位置 = 上から25%の位置
  const limitY = BOX_HEIGHT * (1 - LIMIT_LINE_FROM_BOTTOM_RATIO)
  ctx.strokeStyle = '#ff5d5d'
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(0, limitY)
  ctx.lineTo(BOX_WIDTH, limitY)
  ctx.stroke()
  ctx.setLineDash([])

  // 動物（色付きの丸＋名前ラベル）
  for (const a of animals) {
    const { x, y } = a.body.position
    ctx.beginPath()
    ctx.arc(x, y, a.radius, 0, Math.PI * 2)
    ctx.fillStyle = a.color
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 0.8
    ctx.stroke()

    // 名前ラベル
    ctx.fillStyle = '#ffffff'
    ctx.font = `${Math.max(3, a.radius * 0.7)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(a.name, x, y)
  }

  // 落下位置のガイド線
  if (guideX !== null) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.lineWidth = 0.8
    ctx.setLineDash([2, 2])
    ctx.beginPath()
    ctx.moveTo(guideX, 0)
    ctx.lineTo(guideX, BOX_HEIGHT)
    ctx.stroke()
    ctx.setLineDash([])

    // 落とす予定の丸の位置（上端に半透明で表示）
    ctx.beginPath()
    ctx.arc(guideX, guideRadius + 1, guideRadius, 0, Math.PI * 2)
    ctx.fillStyle = guideColor
    ctx.globalAlpha = 0.6
    ctx.fill()
    ctx.globalAlpha = 1
  }

  ctx.restore()
}