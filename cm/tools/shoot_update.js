// アップデート紹介（CmUpdate）に使う部品を、公開サイトから1つずつ切り抜いて撮る（背景は透明）。 node tools/shoot_update.js
// カードの絵が写るので public/shots はリポジトリに入れない。撮り直したら CmUpdate.tsx の日付（DAY）も直すこと
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '../public/shots/update') + '/'; fs.mkdirSync(OUT, { recursive: true });
const B = 'https://kadosoba.com/aikatsu/';
(async () => {
  const b = await chromium.launch(); const meta = {};
  const open = async (url) => {
    const c = await b.newContext({ viewport: { width: 390, height: 1400 }, deviceScaleFactor: 3, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', isMobile: true, hasTouch: true });
    await c.route(/googletag|googlesynd|cloudflareinsights/, (r) => r.abort());
    const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'load', timeout: 45000 });
    await p.addStyleTag({ content: 'html,body,main{background:transparent!important}header,.bottom-nav,.carousel-arrow,[class*="carousel-btn"]{display:none!important}.rank-carousel{scroll-snap-type:none!important;scroll-behavior:auto!important}.big-tile,.coord-tile{box-shadow:none!important}' });
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
    return p;
  };
  const snap = async (p, sel, name, n) => {
    const l = p.locator(sel); const k = Math.min(n, await l.count());
    for (let i = 0; i < k; i++) {
      const e = l.nth(i);
      await e.evaluate((x) => { const c = x.closest('.rank-carousel'); if (c) c.scrollLeft = x.offsetLeft - c.offsetLeft - 12; x.scrollIntoView({ block: 'center' }); });
      await p.waitForTimeout(350);
      const o = await e.boundingBox(); meta[`${name}${i + 1}`] = [Math.round(o.width), Math.round(o.height)];
      await e.screenshot({ path: `${OUT}${name}${i + 1}.png`, omitBackground: true });
    }
  };
  const home = async () => {
    const p = await open('');
    await snap(p, '.big-tile', 'big', 7); await snap(p, '.rank-row-item:not(.rank-row-more)', 'row', 7); await snap(p, '.coord-tile', 'coord', 4);
  };
  const rank = async () => { const p = await open('ranking/'); await snap(p, '.rk2-pod', 'pod', 3); await snap(p, '.rk2-row', 'list', 4); };
  await Promise.all([home(), rank()]);
  console.log(JSON.stringify(meta)); await b.close();
})();
