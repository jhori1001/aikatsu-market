// サイト紹介（CmIntro）に使う画面を、公開サイトからスマホ幅の3倍で撮る。 node tools/shoot_intro.js [出力先]
// カードの絵が写るので public/shots はリポジトリに入れない。出てくる位置（box）を CmIntro.tsx の TAPS・ROW・PAGES と、値段を SNOW・SERIES などと合わせること
const { chromium } = require('playwright'); const fs=require('fs');
const OUT=(process.argv[2]||require('path').join(__dirname,'../public/shots/intro'))+'/'; fs.mkdirSync(OUT,{recursive:true}); const B='https://kadosoba.com/aikatsu/';
(async () => {
  const b = await chromium.launch(); const meta={};
  const mk=async()=>{const c=await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:3, timezoneId:'Asia/Tokyo', locale:'ja-JP', isMobile:true, hasTouch:true }); await c.route(/googletag|googlesynd|cloudflareinsights/,r=>r.abort()); return c;};
  const box=(p,s)=>p.evaluate(s=>{const o={};for(const [k,q] of Object.entries(s)){const e=typeof q==='string'?document.querySelector(q):[...document.querySelectorAll(q[0])].find(x=>x.textContent.includes(q[1]));if(e){const r=e.getBoundingClientRect();o[k]=[r.x,r.y+scrollY,r.width,r.height].map(v=>Math.round(v*10)/10)}else o[k]=null}return o},s);
  const shot=async(p,n,maxH,sel={})=>{await p.evaluate(async(H)=>{for(let y=0;y<H;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,150))}scrollTo(0,0);await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,4000)})))},maxH);await p.waitForTimeout(400);
    const h=Math.min(maxH,await p.evaluate(()=>document.body.scrollHeight));meta[n]={h,box:await box(p,sel)};await p.screenshot({path:OUT+n+'.jpg',type:'jpeg',quality:90,fullPage:true,clip:{x:0,y:0,width:390,height:h}});};
  const go=(p,u)=>p.goto(B+u,{waitUntil:'load',timeout:45000});
  await Promise.all([
    (async()=>{const p=await (await mk()).newPage();await go(p,'');await shot(p,'home',1200,{header:'header',search:'header input'});
      await go(p,'cards/?q='+encodeURIComponent('スミレ'));await p.waitForTimeout(800);await shot(p,'search',1500,{header:'header',search:'header input',snow:'a[href*="E2-40_ER_p1"]'});})(),
    (async()=>{const p=await (await mk()).newPage();await go(p,'cards/E2-40_ER_p1/');await p.waitForTimeout(800);
      await shot(p,'card',2807,{header:'header',heart:'button[aria-label*="すき"],button[aria-label*="マイリスト"]',mercari:['a','メルカリで探す'],flea:['a','フリマで探す'],b30:['button','30日'],hero:'.price-hero',table:'table',pair:'.see-pair'});
      meta.series=await p.evaluate(()=>document.querySelectorAll('svg').length);})(),
    (async()=>{const p=await (await mk()).newPage();await go(p,'ranking/');await shot(p,'ranking',2700,{header:'header'});await go(p,'column/');await shot(p,'column',1800,{header:'header'});})(),
    (async()=>{const p=await (await mk()).newPage();
      for(const c of ['E2-40_ER_p1','E1-30_ER_p1','E2-18_ER_p1','E1-04_PR_p1','E2-65_ER_p1','E1-01_PR_p1']){await go(p,'cards/'+c+'/');await p.waitForTimeout(500);await p.click('.fav-btn');await p.waitForTimeout(400);if(c==='E2-40_ER_p1'){await shot(p,'card-hearted',900,{heart:'.fav-btn'});}}
      await go(p,'mylist/');await p.waitForTimeout(1000);await shot(p,'mylist',1300,{header:'header'});})(),
  ]);
  console.log(JSON.stringify(meta)); await b.close();
})();
