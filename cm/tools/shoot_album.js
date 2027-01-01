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
    await p.addStyleTag({ content: 'html,body,main,.page-wrap{background:transparent!important}header,.bottom-nav,.al-fab,.breadcrumb{display:none!important}.bd-pager{position:static!important;margin-top:30px!important}.bd-cover{box-shadow:none!important}' });
    return p;
  };
  const box = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(), o = document.querySelector('.bd').getBoundingClientRect(); return [r.x - o.x, r.y - o.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }), sel);
  const p0 = await open('/e1', {});
  const codes = await p0.evaluate(() => { const s = [...document.scripts].map((x) => x.textContent).join('').replace(/\\"/g, '"'); return [...new Set([...s.matchAll(/"official_code":"(E1-[^"]+)"/g)].map((m) => m[1]))]; });
  // 2ページ目までは多め、あとはまばらに。1ページ目は動画の中で入れていくので全部もっていることにする
  const nav = await open('/e1', {}); // 下のメニューと「まとめて登録」
  await nav.addStyleTag({ content: '.bd-pager{background:none!important;box-shadow:none!important}.bottom-nav{display:grid!important;position:static!important;background:#fff!important}' }); await nav.locator('.bottom-nav').screenshot({ path: OUT + 'nav.png' }); await nav.locator('.al-bulk').screenshot({ path: OUT + 'bulk.png', omitBackground: true });
  const own = {}; codes.forEach((c, i) => { if (i < 9 || (i < 27 ? i % 5 !== 2 : i % 5 < 2)) own[c] = [i === 10 ? 2 : 1, 1]; });
  const snap = (p, sel, name) => p.locator(sel).first().screenshot({ path: `${OUT}${name}.png`, omitBackground: true });
  await snap(p0, '.bd', 'empty'); meta.bd = (await box(p0, '.bd'))[0]; meta.sheet = (await box(p0, '.bd-sheet'))[0]; meta.pockets = await box(p0, '.bd-pocket');
  await p0.addStyleTag({ content: '.bd-tabs,.bd-sheet{visibility:hidden!important}.bd-cover{background:none!important}.bd-cover::after{display:none}' }); await snap(p0, '.bd', 'rings');
  // 本棚（トップ）。総資産と%は動画の中で数え上げるので、数字だけ読む
  const top = async () => {
    const e2 = { ...own };
    const p = await open('', own); const rest = await p.evaluate(() => { const t = [...document.scripts].map((x) => x.textContent).join('').replace(/\\"/g, '"'); return [...new Set([...t.matchAll(/"official_code":"(E2-[^"]+|EP-[^"]+)"/g)].map((m) => m[1]))]; });
    rest.forEach((c, i) => { if (c.startsWith('EP') ? i % 6 === 0 : i % 4 === 1 || /^E2-(40|66|67|68|18)_/.test(c)) e2[c] = [1, 1]; });
    await p.evaluate((o) => { localStorage.setItem('aikatsu.album.v1', JSON.stringify(o)); window.dispatchEvent(new CustomEvent('aikatsu:album')); }, e2); await p.waitForTimeout(1200);
    const nums = (s) => p.evaluate((q) => Number(document.querySelector(q).firstChild.textContent.replace(/,/g, '')), s);
    meta.total = await nums('.bs-total strong'); meta.pct = await nums('.bs-done strong'); meta.kinds = await p.locator('.bs-done span').innerText();
    await p.addStyleTag({ content: '.bs-shelf{background:none!important}.bs-shelf::after{display:none}' });
    for (let i = 0; i < 3; i++) { const h = await p.locator('.bs-book').nth(i).boundingBox(); meta.book = [h.width + 9, h.height + 12]; await p.screenshot({ path: `${OUT}book${i + 1}.png`, omitBackground: true, clip: { x: h.x, y: h.y, width: h.width + 9, height: h.height + 12 } }); }
  };
  // 交換カード: 選んだところと、できあがった画像
  const trade = async () => {
    const p = await open('/trade', own); const d = { give: [['E1-71_PR', 2], ['E1-80_PR', 1], ['E2-66_PR', 1], ['E1-01_PR', 1]], want: [['E2-40_ER_p1', 1], ['E1-30_ER_p1', 1], ['E2-66_PR_p1', 1], ['E2-42_PR_p1', 1]], tags: ['郵送OK', '手渡しOK'], note: '' };
    await p.evaluate((v) => localStorage.setItem('aikatsu.trade.v1', v), JSON.stringify(d)); await p.reload({ waitUntil: 'load' }); await p.addStyleTag({ content: 'html,body,main{background:transparent!important}header,.bottom-nav{display:none!important}' });
    await p.locator('.tr-out img').waitFor({ timeout: 30000 }); await p.waitForTimeout(600); await snap(p, '.tr-side.give', 'give'); await snap(p, '.tr-side.want', 'want'); const r = await p.locator('.tr-side.give').boundingBox(); meta.side = [r.width, r.height]; await snap(p, '.tr-main.x', 'xbtn');
    const b64 = await p.evaluate(async () => { const a = new Uint8Array(await (await fetch(document.querySelector('.tr-out img').src)).arrayBuffer()); let t = ''; for (const x of a) t += String.fromCharCode(x); return btoa(t); }); fs.writeFileSync(OUT + 'trade.jpg', Buffer.from(b64, 'base64'));
  };
  const pages = async () => { const p = await open('/e1', own); for (let i = 1; i <= 3; i++) { await snap(p, '.bd', `bd${i}`); await snap(p, '.bd-sheet', `sheet${i}`); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(800); }
    await p.getByRole('button', { name: '全体を見る' }).click(); await p.waitForTimeout(500); await p.setViewportSize({ width: 390, height: 4200 }); await p.waitForTimeout(1500); await snap(p, '.al-page', 'all'); const r = await p.locator('.al-page').boundingBox(); meta.all = [r.width, r.height]; meta.own = Object.keys(own).length; };
  const line = async () => { const p = await open('', own, true); await p.getByText('LINEでログイン', { exact: true }).waitFor(); await snap(p, '.al-line', 'line'); };
  await Promise.all([top(), pages(), line(), trade()]);
  meta.codes = codes.slice(0, 9); meta.wide = await p0.evaluate(() => [...document.querySelectorAll('.bd-pocket')].map((e) => e.classList.contains('wide')));
  fs.writeFileSync(path.join(__dirname, '../src/album-shots.json'), JSON.stringify(meta, null, 1)); console.log(JSON.stringify(meta)); await b.close();
})();
