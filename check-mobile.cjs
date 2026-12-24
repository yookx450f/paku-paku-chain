const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  
  // コンソールエラーを収集
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  
  await page.goto('http://127.0.0.1:8080/', { waitUntil: 'networkidle' });
  
  // ヘッダーの高さを測る
  const hudHeight = await page.evaluate(() => {
    const hud = document.querySelector('.hud');
    return hud ? hud.getBoundingClientRect().height : 0;
  });
  
  // 盤面（キャンバス）のサイズを測る
  const canvasSize = await page.evaluate(() => {
    const canvas = document.querySelector('.board');
    if (!canvas) return { width: 0, height: 0 };
    const rect = canvas.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
  
  // 版番号表示があるか確認
  const versionDisplay = await page.evaluate(() => {
    const el = document.querySelector('.version-display');
    return el ? el.textContent : null;
  });
  
  // ヘッダーが2段か確認
  const hudRows = await page.evaluate(() => {
    const rows = document.querySelectorAll('.hud-row');
    return rows.length;
  });
  
  console.log('=== スマホ幅390×844での確認結果 ===');
  console.log('ヘッダーの高さ:', hudHeight, 'px');
  console.log('ヘッダーの段数:', hudRows);
  console.log('盤面のサイズ:', canvasSize.width, 'x', canvasSize.height, 'px');
  console.log('版番号表示:', versionDisplay);
  console.log('コンソールエラー:', consoleErrors.length > 0 ? consoleErrors : 'なし');
  
  // スクリーンショットを撮る
  await page.screenshot({ path: '/tmp/mobile-check.png' });
  
  await browser.close();
})();
