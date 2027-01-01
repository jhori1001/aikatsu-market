// アルバム機能の紹介（CmAlbum）に使う部品を、公開サイトから撮る。 node tools/shoot_album.js
// 見本のアルバム（下の OWN）をブラウザの中だけに入れて撮る。サーバーには送らない。カードの絵が写るので public/shots は gitignore
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '../public/shots/album') + '/'; fs.mkdirSync(OUT, { recursive: true });
const B = 'https://kadosoba.com/aikatsu/album';
(async () => {
  const b = await chromium.launch(); const meta = {};
  const open = async (url, own, api) => {
    const c = await b.newContext({ viewport: { width: 390, height: 1500 }, deviceScaleFactor: 3, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', isMobile: true, hasTouch: true });
    await c.route(api ? /googletag|googlesynd|cloudflareinsights/ : /googletag|googlesynd|cloudflareinsights|\/api\//, (r) => r.abort());
    await c.addInitScript((o) => localStorage.setItem('aikatsu.album.v1', JSON.stringify(o)), own);
    const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(900);
    await p.addStyleTag({ content: 'html,body,main,.page-wrap{background:transparent!important}header,.bottom-nav,.al-fab{display:none!important}.bd-cover{box-shadow:none!important}' });
    return p;
  };
  const box = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(), o = document.querySelector('.bd').getBoundingClientRect(); return [r.x - o.x, r.y - o.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }), sel);
  const p0 = await open('/e1', {});
  const codes = await p0.evaluate(() => { const s = [...document.scripts].map((x) => x.textContent).join('').replace(/\\"/g, '"'); return [...new Set([...s.matchAll(/"official_code":"(E1-[^"]+)"/g)].map((m) => m[1]))]; });
  // 2ページ目までは多め、あとはまばらに。1ページ目は動画の中で入れていくので全部もっていることにする
  const own = {}; codes.forEach((c, i) => { if (i < 9 || (i < 27 ? i % 5 !== 2 : i % 5 < 2)) own[c] = [i === 10 ? 2 : 1, 1]; });
  const snap = (p, sel, name) => p.locator(sel).first().screenshot({ path: `${OUT}${name}.png`, omitBackground: true });
  await snap(p0, '.bd', 'empty'); meta.bd = (await box(p0, '.bd'))[0]; meta.sheet = (await box(p0, '.bd-sheet'))[0]; meta.pockets = await box(p0, '.bd-pocket');
  await p0.addStyleTag({ content: '.bd-tabs,.bd-sheet{visibility:hidden!important}.bd-cover{background:none!important}.bd-cover::after{display:none}' }); await snap(p0, '.bd', 'rings');
  // クローゼット（トップ）。鏡の金額は動画の中で数え上げるので、消して撮る
  const top = async () => {
    const e2 = { ...own }; for (const c of ['E2-40_ER_p1', 'E2-40_ER', 'E2-66_PR', 'E2-67_PR', 'E2-68_PR', 'E2-69_PR', 'E2-65_ER_p1', 'E1-30_ER_p1', 'E2-18_ER_p1']) e2[c] = [1, 1];
    const p = await open('', e2); await p.addStyleTag({ content: '.cl,.cl-rail::before{background:transparent!important;box-shadow:none!important}.cl-hang{animation:none!important}' });
    meta.total = await p.evaluate(() => Number(document.querySelector('.cl-mirror strong').firstChild.textContent.replace(/,/g, '')));
    const r = await p.evaluate(() => { const m = document.querySelector('.cl-mirror').getBoundingClientRect(), s = document.querySelector('.cl-mirror strong').getBoundingClientRect(); return [m.width, m.height, s.y - m.y, s.height]; }); meta.mirror = r;
    await p.addStyleTag({ content: '.cl-mirror strong{visibility:hidden}.cl{overflow:visible!important}' });
    const m = await p.locator('.cl-mirror').boundingBox(); await p.screenshot({ path: OUT + 'mirror.png', omitBackground: true, clip: { x: m.x - 8, y: m.y - 30, width: m.width + 16, height: m.height + 50 } });
    for (let i = 0; i < 4; i++) { const h = await p.locator('.cl-hang').nth(i).boundingBox(); meta.hang = [h.width + 12, h.height + 12]; await p.screenshot({ path: `${OUT}hang${i + 1}.png`, omitBackground: true, clip: { x: h.x - 6, y: h.y, width: h.width + 12, height: h.height + 12 } }); }
    const d = await p.locator('.cl-drawer').first().boundingBox(); meta.drawer = [d.width, d.height]; await snap(p, '.cl-drawer', 'drawer');
  };
  const pages = async () => { const p = await open('/e1', own); for (let i = 1; i <= 3; i++) { await snap(p, '.bd', `bd${i}`); await snap(p, '.bd-sheet', `sheet${i}`); await p.getByLabel('次のページ').click(); await p.waitForTimeout(800); }
    await p.getByRole('button', { name: '全体を見る' }).click(); await p.waitForTimeout(500); await p.setViewportSize({ width: 390, height: 4200 }); await p.waitForTimeout(1500); await snap(p, '.al-page', 'all'); const r = await p.locator('.al-page').boundingBox(); meta.all = [r.width, r.height]; meta.own = Object.keys(own).length; };
  const line = async () => { const p = await open('', own, true); await p.getByText('LINEでログイン', { exact: true }).waitFor(); await snap(p, '.al-line', 'line'); };
  await Promise.all([top(), pages(), line()]);
  meta.codes = codes.slice(0, 9); meta.wide = await p0.evaluate(() => [...document.querySelectorAll('.bd-pocket')].map((e) => e.classList.contains('wide')));
  fs.writeFileSync(path.join(__dirname, '../src/album-shots.json'), JSON.stringify(meta, null, 1)); console.log(JSON.stringify(meta)); await b.close();
})();
