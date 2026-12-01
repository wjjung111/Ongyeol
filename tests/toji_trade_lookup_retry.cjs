// 토지건물 거래사례 대장·토지특성 조회 — 시 이름 없는 소재지(「덕양구 도내동 1039-3」) 재시도 + 「🔄 다시 조회」 버튼 (2026-12-01)
// 브이월드·건축물대장은 가짜 응답. node tests/toji_trade_lookup_retry.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const n=decodeURIComponent(req.url.split('?')[0]);const f=path.join(root,n);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');
  fs.createReadStream(f).pipe(res);});
const P={
  '1039-3':{pnu:'4128112100110390003',land:{lndpclAr:'224.9',lndcgrCodeNm:'대',prposArea1Nm:'제1종일반주거지역',roadSideCodeNm:'세로한면(가)'},
    title:[{mainAtchGbCdNm:'주건축물',strctCdNm:'철근콘크리트구조',totArea:'394.55',useAprDay:'20150731',mainPurpsCdNm:'단독주택'}]},
  '1039-31':{pnu:'4128112100110390031',land:{lndpclAr:'200',lndcgrCodeNm:'대',prposArea1Nm:'제1종일반주거지역',roadSideCodeNm:'소로한면'},title:[]},
  '55-1':{pnu:'4128112100100550001',land:{lndpclAr:'100',lndcgrCodeNm:'대',prposArea1Nm:'제2종일반주거지역',roadSideCodeNm:'소로한면'},title:[]},
};
const byPnu={};Object.keys(P).forEach(j=>byPnu[P[j].pnu]=j);
const queries=[];let down=true;   // down = 55-1 조회는 일시 장애
const wrap=items=>({response:{header:{resultCode:'00'},body:{items:items.length?{item:items}:'',totalCount:items.length}}});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true});
  try{
    const ctx=await browser.newContext({viewport:{width:1500,height:1000}});const page=await ctx.newPage();const errs=[];
    page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>{errs.push('dialog: '+d.message());d.accept();});
    await ctx.route('**/*',r=>{const u=new URL(r.request().url()),cb=u.searchParams.get('callback');
      const J=b=>r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:cb?'text/javascript':'application/json',body:cb?cb+'('+JSON.stringify(b)+')':JSON.stringify(b)});
      if(u.href.includes('arap_access.js')||u.href.includes('arap_user.js'))return r.fulfill({body:'',contentType:'text/javascript'});
      if(u.href.startsWith(base))return r.continue();
      if(u.href.includes('api.vworld.kr/req/search')){const q=u.searchParams.get('query')||'',cat=u.searchParams.get('category');queries.push(cat+':'+q);
        if(cat!=='parcel')return J({response:{status:'NOT_FOUND'}});
        const it=jb=>({id:P[jb].pnu,title:'경기도 고양시 덕양구 도내동 '+jb,address:{parcel:'경기도 고양시 덕양구 도내동 '+jb}});
        // 시 이름 없이 찾으면 비슷한 지번(1039-31)만, 시부터 넣으면 1039-31·1039-3 둘 다(브이월드 흉내)
        if(/1039-3$/.test(q))return J({response:{status:'OK',result:{items:/^경기도 고양시/.test(q)?[it('1039-31'),it('1039-3')]:[it('1039-31')]}}});
        if(/55-1$/.test(q)){if(down)return r.abort('failed');return J({response:{status:'OK',result:{items:[it('55-1')]}}});}
        return J({response:{status:'NOT_FOUND'}});}
      if(u.href.includes('getLandCharacteristics')){const jb=byPnu[u.searchParams.get('pnu')];
        return J({landCharacteristicss:{field:[Object.assign({stdrYear:'2026',ldCodeNm:'경기도 고양시 덕양구 도내동',mnnmSlno:jb,pnu:P[jb].pnu},P[jb].land)]}});}
      if(u.pathname.includes('/bld')){const jb=byPnu[u.searchParams.get('pnu')];return J(wrap(jb?P[jb].title:[]));}
      return r.abort();});
    await ctx.addInitScript(()=>{try{localStorage.setItem('arap-user-name','wdw');}catch(e){}});
    await page.goto(base+'/토지건물.html',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.renderTrade&&window.tradeLookup&&window.chkQueries);
    await page.evaluate(()=>{
      LANDS=[{소재지:'경기도 고양시 덕양구 도내동',지번:'970',fullAddr:'경기도 고양시 덕양구 도내동 970',지목:'주유소용지',면적:'2255.1',stdIdx:0,gf:[1,1,1,1,1,1],gaf:[1,1,1,1,1,1]}];
      TRADES=[{loc:'덕양구 도내동 1039-3',landA:'224.9',bldA:'394.55',appr:'2015.07.31'},{loc:'도내동 55-1',landA:'100'}];renderLands();renderTrade();showTab('land');});
    // ① 조회 주소 후보 — 지금 방식 다음에 본건의 시·도·시를 붙인 주소
    const qs=await page.evaluate(()=>chkQueries(TRADES[0]));
    console.log('① 후보',qs);
    assert.equal(qs[0],'덕양구 도내동 1039-3');assert.ok(qs.includes('경기도 고양시 덕양구 도내동 1039-3'),'시 붙인 후보');
    assert.deepEqual(await page.evaluate(()=>chkQueries({loc:'덕양구 도내동 1039-3',_sgg:'경기도 고양시 덕양구'})).then(a=>a.includes('경기도 고양시 덕양구 도내동 1039-3')),true,'KAIS 시군구 겹침 없이');
    // ② 조회 — #1은 둘째 후보에서 정확한 지번(1039-3)을 집고, #2는 일시 장애로 실패
    await page.evaluate(()=>tradeLookup());
    await page.waitForFunction(()=>/남은 칸: 재조달원가/.test(document.getElementById('pTradeMsg').textContent),null,{timeout:20000});
    const a=await page.evaluate(()=>({c0:TRADES[0]._chk,s0:TRADES[0].struct,u0:TRADES[0].use,c1:TRADES[1]._chk,msg:document.getElementById('pTradeMsg').textContent,
      btn:[...document.querySelectorAll('#pTradeMsg button')].map(b=>b.textContent),note:[...document.querySelectorAll('#tblTrade .chk-e')].map(e=>e.textContent)}));
    console.log('② 조회',JSON.stringify({pnu:a.c0&&a.c0.pnu,s0:a.s0,c1:a.c1,msg:a.msg,btn:a.btn,note:a.note}));
    assert.equal(a.c0.pnu,P['1039-3'].pnu,'정확한 지번 필지');assert.equal(a.s0,'철근콘크리트구조');assert.ok(/1종/.test(a.u0),a.u0);
    assert.ok(a.c1&&a.c1.err,'#2 실패');assert.match(a.msg,/조회 실패: #2/);
    assert.deepEqual(a.btn,['🔄 실패한 사례 다시 조회'],'아래 다시 조회 버튼');
    assert.ok(a.note.some(t=>/대장 조회 실패.*🔄 다시/.test(t)),'소재지 칸 다시 버튼');
    // ③ 장애가 풀린 뒤 버튼 → #2만 다시 조회해서 채움
    down=false;const before=queries.length;
    await page.click('#pTradeMsg button');
    await page.waitForFunction(()=>TRADES[1]._chk&&!TRADES[1]._chk.err,null,{timeout:20000});
    const b=await page.evaluate(()=>({c1:TRADES[1]._chk,j1:TRADES[1].jimok,msg:document.getElementById('pTradeMsg').textContent,btn:document.querySelectorAll('#pTradeMsg button').length}));
    console.log('③ 다시 조회',JSON.stringify(b),queries.slice(before));
    assert.equal(b.c1.pnu,P['55-1'].pnu);assert.equal(b.j1,'대');assert.equal(b.btn,0,'성공하면 버튼 없음');
    assert.ok(queries.slice(before).every(q=>!/1039-3/.test(q)),'실패한 사례만 다시');
    assert.deepEqual(errs,[],errs.join('\n'));
    console.log('PASS');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
