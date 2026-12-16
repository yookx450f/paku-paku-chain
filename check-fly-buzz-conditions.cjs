/* eslint-disable */
// 羽音の鳴らし／止めたい条件を網羅的に確認するスクリプト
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

  const dropAt = async (xFrac) => {
    const x = box.x + box.width * xFrac
    const y = box.y + box.height * 0.3
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.up()
  }

  const getBuzzStarts = () =>
    page.evaluate(() => window.__buzzLog.filter((e) => e.type === 'osc-start' && e.freq === 110).length)

  const clearLog = () => page.evaluate(() => { window.__buzzLog = [] })

  const results = {}

  // 1. 音オフのとき：羽音を鳴らさない
  await page.evaluate(() => localStorage.setItem('paku-paku-chain-sound-enabled', 'false'))
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  await clearLog()
  for (let i = 0; i < 4; i++) {
    await dropAt(0.3 + i * 0.1)
    await page.waitForTimeout(600)
  }
  results.soundOffBuzzStarts = await getBuzzStarts()

  // 2. 音オンに戻す
  await page.evaluate(() => localStorage.setItem('paku-paku-chain-sound-enabled', 'true'))
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)

  // 3. 羽音が鳴り、最長1.2秒で止まること（床に届く前に鳴り続ける）
  await clearLog()
  await dropAt(0.5)
  await page.waitForTimeout(300)
  const midBuzz = await getBuzzStarts()
  await page.waitForTimeout(1500)
  const buzzStarts = await getBuzzStarts()
  const buzzStops = await page.evaluate(
    () => window.__buzzLog.filter((e) => e.type === 'osc-stop').length,
  )
  results.buzzStarted = buzzStarts > 0
  results.buzzStartsAfterDrop = buzzStarts
  results.buzzStops = buzzStops

  // 4. 音オフボタンで鳴っている途中で止まること
  //    （羽音が鳴っている間に音オフボタンを押す）
  await clearLog()
  await dropAt(0.5)
  await page.waitForTimeout(200)
  await page.click('.sound-toggle') // オフに
  await page.waitForTimeout(400)
  const stopsAfterToggle = await page.evaluate(
    () => window.__buzzLog.filter((e) => e.type === 'osc-stop').length,
  )
  results.stopsAfterSoundToggle = stopsAfterToggle > 0
  // 音オンに戻す
  await page.click('.sound-toggle')

  // 5. リスタートで鳴り続けないこと
  await clearLog()
  await dropAt(0.5)
  await page.waitForTimeout(200)
  await page.click('.restart')
  await page.waitForTimeout(400)
  const stopsAfterRestart = await page.evaluate(
    () => window.__buzzLog.filter((e) => e.type === 'osc-stop').length,
  )
  results.stopsAfterRestart = stopsAfterRestart > 0

  // 6. ランキング表示で止まること
  await clearLog()
  await dropAt(0.5)
  await page.waitForTimeout(200)
  await page.click('.ranking-btn')
  await page.waitForTimeout(400)
  const stopsAfterRanking = await page.evaluate(
    () => window.__buzzLog.filter((e) => e.type === 'osc-stop').length,
  )
  results.stopsAfterRankingOpen = stopsAfterRanking > 0
  // ランキングを閉じる
  await page.keyboard.press('Escape').catch(() => {})
  const closeBtn = await page.$('.ranking .close, .ranking button')
  if (closeBtn) await closeBtn.click().catch(() => {})
  await page.waitForTimeout(300)

  console.log(JSON.stringify({ results, errors }, null, 2))
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
