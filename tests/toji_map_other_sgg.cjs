// 위치도 — 동·지번만 적은 사례가 본건과 다른 시·군·구여도 찾는다(2026-12-05, 본건 서대문구 창천동 · 사례 마포구 노고산동)
//  ① 본건 시군구를 붙여 못 찾으면 사례 시군구(c.sgg) → 동·지번만(본건과 같은 시·도, 본건에 가장 가까운 후보) 순으로 다시 찾음
//  ② 다른 시·도 후보만 여럿이면 찍지 않음(못 찾은 항목 안내) ③ 통신 실패는 기억하지 않아 🔄 새로고침으로 다시 찾음
// LEAFLET_DIST=/path/to/leaflet/dist node tests/toji_map_other_sgg.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'), LF=process.env.LEAFLET_DIST||'';
const server=http.createServer((req,res)=>{const n=decodeURIComponent(req.url.split('?')[0]);const f=path.join(root,n);
  if(!f.startsWith(root)||!fs.existsSync(f)){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');
  fs.createReadStream(f).pipe(res);});
// 가짜 브이월드 주소검색 — 실제 주소(시군구까지 맞음)일 때만 결과. 동·지번만이면 전국 후보 목록.
const DB=[['서울특별시 서대문구 창천동 503-10',126.9370,37.5570],['서울특별시 서대문구 창천동 503-9',126.9371,37.5571],['서울특별시 서대문구 창천동 503-13',126.9365,37.5565],
  ['서울특별시 마포구 노고산동 57-13',126.9360,37.5540],['서울특별시 마포구 대흥동 12-3',126.9420,37.5500],
  ['서울특별시 강서구 화곡동 100-1',126.8400,37.5400],['서울특별시 마포구 신수동 100-1',126.9380,37.5480],   // 「신수동 100-1」: 같은 시·도 후보 둘(화곡동은 가짜 동명이지) → 가까운 쪽
  ['강원특별자치도 삼척시 화산리 1228',129.1,37.4],['경상북도 영천시 화산리 1228',128.9,36.0]];
let down=false;const log=[];
function search(q){
  log.push(q);
  const t=q.trim().split(/\s+/),tail=t.slice(-2).join(' '),full=t.length>2;
  let hit=DB.filter(r=>full?r[0]===q:r[0].endsWith(' '+tail));
  if(!full&&q==='신수동 100-1')hit=[DB[5],DB[6]];   // 먼 후보가 먼저 온다
  return {response:{status:hit.length?'OK':'NOT_FOUND',result:{items:hit.map((r,i)=>({id:'1111010100100'+String(DB.indexOf(r)).padStart(6,'0'),title:r[0],address:{parcel:r[0]},point:{x:String(r[1]),y:String(r[2])}}))}}};
}
function fakeData(pnu){const r=DB[Number(String(pnu).slice(-6))]||DB[0],x=r[1],y=r[2],d=0.0002;
  return {response:{status:'OK',result:{featureCollection:{type:'FeatureCollection',features:[{type:'Feature',properties:{pnu},geometry:{type:'Polygon',coordinates:[[[x-d,y-d],[x+d,y-d],[x+d,y+d],[x-d,y+d],[x-d,y-d]]]}}]}}}};}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({viewport:{width:1400,height:1000}});const page=await ctx.newPage();const errs=[];
  page.on('pageerror',e=>errs.push(e.message));
  await ctx.route('**/*',r=>{
    const u=r.request().url();
    if(u.includes('arap_access.js')||u.includes('arap_user.js'))return r.fulfill({body:'',contentType:'text/javascript'});
    if(u.includes('leaflet.js'))return LF?r.fulfill({body:fs.readFileSync(LF+'/leaflet.js','utf8'),contentType:'text/javascript'}):r.continue();
    if(u.includes('leaflet.css'))return LF?r.fulfill({body:fs.readFileSync(LF+'/leaflet.css','utf8'),contentType:'text/css'}):r.continue();
    if(u.includes('api.vworld.kr/req/search')){
      if(down)return r.abort();
      return r.fulfill({body:JSON.stringify(search(new URL(u).searchParams.get('query')||'')),contentType:'application/json'});}
    if(u.includes('api.vworld.kr/req/data')){
      const at=new URL(u).searchParams.get('attrFilter')||'';
      return r.fulfill({body:JSON.stringify(fakeData((at.split(':').pop()||'1').trim())),contentType:'application/json'});}
    if(u.includes('vworld.kr')||u.includes('tile.openstreetmap'))return r.fulfill({status:200,body:'',contentType:'image/png'});
    if(u.startsWith(base))return r.continue();
    return r.abort();});
  await page.goto(base+'/토지건물.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.mapItems&&window.renderTrade);
  await page.evaluate(()=>{
    LANDS=[{fullAddr:'서울특별시 서대문구 창천동 503-10',소재지:'서울특별시 서대문구 창천동',지번:'503-10',지목:'대',면적:'100',공시지가:'1'}];
    STDS=[{소재지:'창천동',지번:'503-13',지목:'대',면적:'150',공시지가:'12,670,000'}];
    TRADES=[{loc:'노고산동 57-13',landA:'100',total:'3,910,000,000',date:'2025.02.24'},      // 동·지번만 → 같은 시·도 후보 하나
            {loc:'대흥동 12-3',sgg:'서울특별시 마포구',landA:'90',total:'2,270,000,000',date:'2024.11.05'},   // 시점수정 때 찾아 둔 시군구
            {loc:'신수동 100-1',landA:'90',total:'1',date:'2024.11.05'}];                      // 같은 시·도 후보 둘 → 본건에 가까운 쪽
    APPRS=[{no:'a',loc:'화산리 1228',unit:'1,000',base:'2025.01.01'}];                           // 다른 시·도 후보만 둘 → 안 찍음
    renderStds();renderLands();renderTrade();renderAppr();calcGongsi();
  });
  await page.evaluate(()=>showTab('jido'));
  await page.waitForFunction(()=>/곳 표시/.test(document.getElementById('mapStatus').textContent),{timeout:20000});
  const st=()=>page.evaluate(()=>({labs:[...document.querySelectorAll('#mapBox .mkr .lab')].map(x=>(x.querySelector('b')||x).textContent.trim()),
    status:document.getElementById('mapStatus').textContent,miss:document.getElementById('mapMiss').textContent,
    xy:TRADES.map(c=>c._xy&&{addr:c._xy.addr,q:c._xy.q,far:!!c._xy.far})}));
  const s1=await st();console.log('①',s1);
  assert.deepEqual(s1.labs.slice().sort(),['거래 #1','거래 #2','거래 #3','본건','표준지 A'].sort());
  assert.equal(s1.xy[0].addr,'서울특별시 마포구 노고산동 57-13');assert.equal(s1.xy[0].far,true);
  assert.equal(s1.xy[0].q,'서울특별시 서대문구 노고산동 57-13','질의문은 그대로(다시 찾지 않게)');
  assert.equal(s1.xy[1].addr,'서울특별시 마포구 대흥동 12-3');
  assert.equal(s1.xy[2].addr,'서울특별시 마포구 신수동 100-1','본건에 가까운 후보');
  assert.match(s1.status,/다른 시·군·구에서 찾음 3곳/);
  assert.match(s1.miss,/평가 a/,'다른 시·도 후보만 여럿이면 못 찾은 항목으로');
  assert.ok(log.includes('서울특별시 마포구 대흥동 12-3'),'사례 시군구로 먼저 찾음');
  // 다시 그려도 통신을 또 하지 않는다(찾은 3곳)
  const n=log.length;await page.evaluate(()=>mapRestyle());await page.waitForTimeout(500);
  assert.ok(log.slice(n).every(q=>/화산리/.test(q)),'찾은 사례는 다시 조회 안 함: '+log.slice(n));
  // ③ 통신이 끊긴 동안 넣은 사례 → 실패, 통신이 돌아온 뒤 🔄 새로고침이면 찾는다(실패를 기억하지 않음)
  down=true;
  await page.evaluate(()=>{TRADES[3]={loc:'창천동 503-9',landA:'1',total:'1',date:'2024.01.01'};renderTrade();return mapRefresh(false);});
  assert.match((await st()).miss,/거래 #4/);
  down=false;
  await page.evaluate(()=>mapReload());
  const s3=await st();console.log('③',s3.labs,s3.miss);
  assert.ok(s3.labs.includes('거래 #4'),'통신 복구 뒤 다시 찾음');
  assert.deepEqual(errs,[]);console.log('✅ toji_map_other_sgg 통과');
  await browser.close();server.close();
})().catch(e=>{console.error('❌',e);process.exit(1);});
