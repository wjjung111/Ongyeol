// 거래사례 위치도(p9v3xk2m.html) — 엑셀·구글시트 주소 칸 여러 개 복사 → 「직접 입력」 칸에 Ctrl+V 하면 바로 여러 사례 추가
// 확인: 칸 안 줄바꿈("…" 감싼 칸)·머리글 「주소」·「소계」·숫자 칸 섞여도 주소 8건만 · 표준지 칸도 같은 방식 · 한 줄 붙여넣기는 평소대로
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const n=decodeURIComponent(req.url.split('?')[0]);const f=path.join(root,n.slice(1));
  if(!fs.existsSync(f)){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',n.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error('pageerror',e.message));
  await page.route(/unpkg\.com|dapi\.kakao|openstreetmap|xdworld|ipwho/,r=>r.abort());
  const json=o=>({contentType:'application/json',body:JSON.stringify(o)});
  await page.route(/api\.vworld\.kr/,r=>r.fulfill(json({response:{status:'NOT_FOUND',result:{items:[],featureCollection:{features:[]}}}})));
  await page.route(/workers\.dev/,r=>r.fulfill(json({response:{header:{resultCode:'00'},body:{items:''}}})));
  await page.goto(base+'/p9v3xk2m.html');
  await page.evaluate(()=>{localStorage.clear();localStorage.setItem('arap-user-name','테스트');});await page.reload();
  const paste=(sel,text)=>page.$eval(sel,(el,t)=>{el.focus();const dt=new DataTransfer();dt.setData('text/plain',t);
    const ev=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true});el.dispatchEvent(ev);return ev.defaultPrevented;},text);
  // 1. 주소 칸만 드래그(구글시트) — 2번째 칸은 칸 안 줄바꿈이라 따옴표로 감싸 옴
  const clip='서울특별시 종로구 동숭동 1-33\n"\n서울특별시 종로구 명륜4가 85-10"\n서울특별시 종로구 명륜2가 21-11\n서울특별시 종로구 명륜2가 21-12\n'+
    '서울특별시 종로구 명륜2가 24-1\n서울특별시 종로구 명륜2가 27-5\n서울특별시 종로구 명륜2가 33-2\n서울특별시 종로구 명륜4가 85-7\n';
  assert.equal(await paste('#addLoc',clip),true);
  let locs=await page.evaluate(()=>DATA.land.map(r=>r.loc.replace(/ 외$/,'')));
  assert.deepEqual(locs,['서울특별시 종로구 동숭동 1-33','서울특별시 종로구 명륜4가 85-10','서울특별시 종로구 명륜2가 21-11','서울특별시 종로구 명륜2가 21-12',
    '서울특별시 종로구 명륜2가 24-1','서울특별시 종로구 명륜2가 27-5','서울특별시 종로구 명륜2가 33-2','서울특별시 종로구 명륜4가 85-7']);
  assert.equal(await page.$eval('#addLoc',x=>x.value),'');
  // 2. 머리글·소계·구조·면적 칸까지 같이 복사해도 주소만
  await page.evaluate(()=>{DATA.land=[];});
  assert.equal(await paste('#addLoc','구조\t주소\t건물면적\n철근콘크리트구조\t서울특별시 종로구 동숭동 1-33\t1,411.23\n벽돌구조\t명륜2가 21-11\t52.89\n\t소계\t\n'),true);
  assert.deepEqual(await page.evaluate(()=>DATA.land.map(r=>r.loc.replace(/ 외$/,''))),['서울특별시 종로구 동숭동 1-33','명륜2가 21-11']);
  // 3. 표준지 칸도 같은 방식
  assert.equal(await paste('#addStd','명륜2가 4\n명륜2가 5-1\n'),true);
  assert.deepEqual(await page.evaluate(()=>DATA.std.map(r=>r.loc)),['명륜2가 4','명륜2가 5-1']);
  // 4. 한 줄 붙여넣기는 가로채지 않음
  assert.equal(await paste('#addLoc','여의도동 15-22'),false);
  // 5. 본건 칸에 여러 주소 → 첫 주소 = 본건, 나머지 = 관련지번(직접)
  assert.equal(await paste('#baseLoc',clip),true);
  assert.equal(await page.$eval('#baseLoc',x=>x.value),'서울특별시 종로구 동숭동 1-33');
  const rel=await page.evaluate(()=>DATA.rel.list.map(p=>p.jibun+'|'+p.src));
  assert.deepEqual(rel,['명륜4가 85-10|직접','명륜2가 21-11|직접','명륜2가 21-12|직접','명륜2가 24-1|직접','명륜2가 27-5|직접','명륜2가 33-2|직접','명륜4가 85-7|직접']);
  assert.equal(await page.evaluate(()=>baseParcels().length),8);
  // 6. 본건 칸 = 크기 조절되는 글상자, Enter는 줄바꿈 대신 지도에 표시
  assert.equal(await page.$eval('#baseLoc',x=>x.tagName+'|'+getComputedStyle(x).resize),'TEXTAREA|vertical');
  await page.focus('#baseLoc');await page.keyboard.press('End');await page.keyboard.press('Enter');
  assert.equal(await page.$eval('#baseLoc',x=>x.value.includes('\n')),false);
  console.log('map_case_paste_locs OK');
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
