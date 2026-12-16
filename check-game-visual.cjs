/* eslint-disable */
// ゲーム画面を開いて、表示とコンソールエラーを確認するスクリプト
const { chromium } = require('playwright')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)
  const canvas = await page.$('canvas.board')
  const visible = canvas ? await canvas.isVisible() : false
  // キャンバスに実際に描画があるか（ピクセルを見る）
  const hasPixels = await page.evaluate(() => {
    const c = document.querySelector('canvas.board')
    if (!c) return false
    const ctx = c.getContext('2d')
    const data = ctx.getImageData(0, 0, Math.min(c.width, 200), Math.min(c.height, 200)).data
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] !== 0) return true
    }
    return false
  })
  console.log(JSON.stringify({ canvasVisible: visible, hasPixels, errors }, null, 2))
  await page.screenshot({ path: 'check-game-visual.png' })
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
