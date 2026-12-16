/* eslint-disable */
// 羽音の鳴動条件を確認するスクリプト（Web Audio API のノード生成をSpyして検証）
const { chromium } = require('playwright')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))

  // AudioContext のノード生成を記録する仕掛けを注入
  await page.addInitScript(() => {
    window.__buzzLog = []
    const origCreateOscillator = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function (...args) {
      const osc = origCreateOscillator.apply(this, args)
      const origStart = osc.start.bind(osc)
      const origStop = osc.stop.bind(osc)
      let started = false
      osc.start = function (...a) {
        started = true
        window.__buzzLog.push({ type: 'osc-start', freq: osc.frequency.value, time: performance.now() })
        return origStart(...a)
      }
      osc.stop = function (...a) {
        if (started) window.__buzzLog.push({ type: 'osc-stop', time: performance.now() })
        return origStop(...a)
      }
      return osc
    }
  })

  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)

  const canvas = await page.$('canvas.board')
  const box = await canvas.boundingBox()

  // 音オフにしてハエを落としてみる（鳴らないこと確認用）
  // まず音の状態を確認
  const soundState = await page.evaluate(() => {
    return localStorage.getItem('paku-paku-chain-sound-enabled')
  })

  // 中央に落としてみる（Nextが何であるかに関わらず、まず1回落として動作確認）
  const dropAt = async (xFrac) => {
    const x = box.x + box.width * xFrac
    const y = box.y + box.height * 0.3
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.up()
  }

  // 何回か落として羽音のログを溜める
  for (let i = 0; i < 6; i++) {
    await dropAt(0.3 + i * 0.08)
    await page.waitForTimeout(700)
  }

  const log = await page.evaluate(() => window.__buzzLog)
  console.log(JSON.stringify({ soundState, logCount: log.length, log: log.slice(0, 40), errors }, null, 2))
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
