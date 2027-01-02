// 使い方PV（CmGuide）と再販の動画（CmRestock）に使う画面を、公開サイトから撮る。 node tools/shoot_guide.js
// 見本のアルバムはブラウザの中だけに入れる（サーバーには送らない）。カードの絵が写るので public/shots は gitignore
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const meta = {}; const OUT = path.join(__dirname, '../public/shots/guide') + '/'; fs.mkdirSync(OUT, { recursive: true });
const B = 'https://kadosoba.com/aikatsu';
(async () => {
  const b = await chromium.launch();
  const open = async (url, own) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', isMobile: true, hasTouch: true });
    await c.route(/googletag|googlesynd|cloudflareinsights|\/api\//, (r) => r.abort());
    if (own) await c.addInitScript((o) => { if (!localStorage.getItem('aikatsu.album.v1')) localStorage.setItem('aikatsu.album.v1', JSON.stringify(o)); }, own);
    const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(1200); return p;
  };
  const shot = (p, n, o = {}) => p.screenshot({ path: `${OUT}${n}.jpg`, type: 'jpeg', quality: 92, ...o });
  const to = (p, sel, top) => p.evaluate(([s, t]) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - t), [sel, top]);
  const own = {};
  const probe = await open('/album/e1'); const codes = await probe.evaluate(() => { const s = [...document.scripts].map((x) => x.textContent).join('').replace(/\\"/g, '"'); return [...new Set([...s.matchAll(/"official_code":"(E1-[^"]+)"/g)].map((m) => m[1]))]; });
  codes.forEach((c, i) => { if (i < 9 || i % 5 < 3) own[c] = [i % 7 === 0 ? 2 : 1, 1]; });
  await Promise.all([
    (async () => { const p = await open('/cards?q=' + encodeURIComponent('大空あかり')); await shot(p, 'search'); })(),
    (async () => { const p = await open('/cards/E2-40_ER_p1'); await shot(p, 'card'); await to(p, '.detail-price', 110); await p.waitForTimeout(700); await shot(p, 'price'); await to(p, '.detail-chart', 110); await p.waitForTimeout(700); await shot(p, 'graph'); })(),
    (async () => { const p = await open('/ranking'); await shot(p, 'rank'); })(),
    (async () => { const p = await open('/idol/ozora-akari'); console.log('idol', p.url(), await p.title()); await shot(p, 'idol'); await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find((e) => /のカード全/.test(e.textContent)); scrollTo(0, h.getBoundingClientRect().top + scrollY - 115); }); await p.waitForTimeout(900); await shot(p, 'idol2'); })(),
    (async () => { const p = await open('/album', own); await p.addStyleTag({ content: '.bs-news{display:none!important}' }); await p.waitForTimeout(300); await shot(p, 'album'); await p.goto(B + '/album/e1'); await p.waitForTimeout(1300); await shot(p, 'binder'); })(),
    (async () => { const p = await open('/products'); await shot(p, 'goods'); const q = await open('/products/official-fanbook-encore1'); await shot(q, 'fan');
      meta.rows = await q.evaluate(() => [...document.querySelectorAll('.pd-facts dt')].map((e) => { const r = e.getBoundingClientRect(), d = e.nextElementSibling.getBoundingClientRect(); return [e.textContent, r.x, r.y, d.right - r.x, d.height]; }));
      await p.locator('.bottom-nav').screenshot({ path: OUT + 'nav.png' }); meta.tab = await p.evaluate(() => { const n = document.querySelector('.bottom-nav').getBoundingClientRect(), a = [...document.querySelectorAll('.bottom-nav a')].pop().getBoundingClientRect(); return [a.x + a.width / 2, a.y - n.y + a.height / 2, n.width, n.height]; }); })(),
  ]);
  fs.writeFileSync(path.join(__dirname, '../src/guide-shots.json'), JSON.stringify(meta, null, 1)); await b.close(); console.log(JSON.stringify(meta), fs.readdirSync(OUT).join(' '));
})();
