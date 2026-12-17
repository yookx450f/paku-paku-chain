const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('http://localhost:5173/');
  await new Promise(r => setTimeout(r, 2000));

  // 画面を開いてコンソールエラーを確認
  console.log('Console errors:', errors.length === 0 ? 'none' : errors);

  // タカを落として様子を观察
  // 盤面の中央にタカを落とす
  await page.mouse.click(200, 400);
  await new Promise(r => setTimeout(r, 1000));
  
  // もう1匹タカを落として縦に並ぶようにする
  await page.mouse.click(200, 300);
  await new Promise(r => setTimeout(r, 2000));

  // スクリーンショットを撮る
  await page.screenshot({ path: '/tmp/hawk-vertical.png' });

  // 横に並んだ状態を確認
  await page.mouse.click(150, 400);
  await new Promise(r => setTimeout(r, 1000));
  await page.mouse.click(250, 400);
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: '/tmp/hawk-horizontal.png' });

  // 壁際にいる状態を確認
  await page.mouse.click(50, 400);
  await new Promise(r => setTimeout(r, 1000));
  await page.mouse.click(350, 400);
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: '/tmp/hawk-wall.png' });

  await browser.close();
})();
