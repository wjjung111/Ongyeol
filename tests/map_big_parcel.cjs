// 큰 필지 도형(대단지 아파트) — 8000자를 넘어도 줄여서 필지로 그린다(2026-12-05 돈암동 한신한진 본건 이름표가 안 움직이던 원인)
//  ① slimGeom: 꼭짓점 많은 도형 → 8000자 이하, 모양(경계 상자)은 거의 그대로
//  ② 옛 저장(geomTried:true, 도형 없음)은 한 번 다시 받아 필지로 → 본건 이름표가 필지 이름표(끌기 가능)
//  ③ 집건 본건이 끝내 점으로 찍혀도 이름표를 끌 수 있다(leaderLabel)
// LEAFLET_DIST=/path/to/leaflet/dist node tests/map_big_parcel.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),LF=process.env.LEAFLET_DIST||process.env.LEAFLET_TEST_DIR||path.join(root,'..','map-test-vendor');
// 꼭짓점 600개짜리 원(반지름 약 150m) — JSON 2만 자 이상
const ring=[];for(let i=0;i<600;i++){const a=i/600*2*Math.PI;ring.push([127.02+0.0017*Math.cos(a)+0.0000013*Math.sin(i*7),37.59+0.00135*Math.sin(a)]);}ring.push(ring[0]);
const BIG={type:'Polygon',coordinates:[ring]};
let dataCalls=0,bigOn=true;
const server=http.createServer((req,res)=>{const n=req.url.split('?')[0];
  if(n==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');}
  if(n==='/')return res.end('<meta charset="utf-8"><link rel="stylesheet" href="/leaflet.css"><script src="/leaflet.js"></script><div id="mapBox" style="width:900px;height:650px"></div><div id="mapStatus"></div><div id="mapMiss"></div><script src="/arap_map.js"></script>');
  res.setHeader('Content-Type',n.endsWith('.css')?'text/css':'text/javascript');
  const f=path.join(n.startsWith('/leaflet.')?LF:root,n.slice(1));if(!fs.existsSync(f)){res.statusCode=404;return res.end();}res.end(fs.readFileSync(f));});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1000,height:800}});const errs=[];
  page.on('pageerror',e=>errs.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();
    if(u.includes('api.vworld.kr/req/search'))return r.fulfill({contentType:'application/json',body:JSON.stringify({response:{status:'OK',result:{items:[{id:'1129013800106090001',title:'돈암동 609-1',point:{x:'127.02',y:'37.59'}}]}}})});
    if(u.includes('api.vworld.kr/req/data')){dataCalls++;return r.fulfill({contentType:'application/json',body:JSON.stringify({response:{status:'OK',result:{featureCollection:{type:'FeatureCollection',features:bigOn?[{type:'Feature',geometry:BIG}]:[]}}}})});}
    if(u.startsWith(base))return r.continue();return r.fulfill({status:200,body:''});});
  await page.goto(base);
  // ① 줄이기
  const sl=await page.evaluate(g=>{const s=ArapMap._slimGeom(g);const bb=c=>c.coordinates[0].reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[1e9,1e9,-1e9,-1e9]);
    return {len:JSON.stringify(s).length,pts:s.coordinates[0].length,closed:JSON.stringify(s.coordinates[0][0])===JSON.stringify(s.coordinates[0].slice(-1)[0]),b0:bb(g),b1:bb(s)};},BIG);
  console.log('①',sl.len,'자',sl.pts,'점');
  assert.ok(JSON.stringify(BIG).length>8000);assert.ok(sl.len<=8000);assert.ok(sl.pts>=30,'모양 유지');assert.ok(sl.closed,'닫힌 고리');
  for(let i=0;i<4;i++)assert.ok(Math.abs(sl.b0[i]-sl.b1[i])<0.00005,'경계 상자 거의 그대로');
  // ② 옛 저장(geomTried true) → 다시 받아 필지 이름표
  await page.evaluate(()=>{window.O={_xy:{x:127.02,y:37.59,addr:'서울특별시 성북구 돈암동 609-1',q:'서울특별시 성북구 돈암동 609-1',geomTried:true}};
    window.V=ArapMap.create({box:'mapBox',status:'mapStatus',miss:'mapMiss',baseSel:'x',key:()=>'k',onSave:()=>{}});
    return V.open([{o:O,kind:'본건',label:'[본건]',color:'#dc2626',loc:'서울특별시 성북구 돈암동 609-1',region:'',pick:true,poly:true,labelGroup:'subject',boundaryLeader:true,leaderLabel:true}]);});
  await page.waitForFunction(()=>/곳 표시/.test(document.getElementById('mapStatus').textContent));
  const s2=await page.evaluate(()=>({geom:!!O._xy.geom,tried:O._xy.geomTried,par:document.querySelectorAll('#mapBox .mkr.par:not(.dl) .lab').length,st:document.getElementById('mapStatus').textContent}));
  console.log('②',s2,'data',dataCalls);
  assert.deepEqual([s2.geom,s2.tried,s2.par],[true,2,1]);assert.equal(dataCalls,1);
  await page.evaluate(()=>V.restyle(V.items()));await page.waitForTimeout(200);assert.equal(dataCalls,1,'다시 그려도 또 받지 않음');
  // ③ 도형을 끝내 못 받으면 점 + 끌 수 있는 이름표
  bigOn=false;
  await page.evaluate(()=>{window.P={};return V.open([{o:P,kind:'본건',label:'[본건]',color:'#dc2626',loc:'서울특별시 성북구 돈암동 609-1',region:'',pick:true,poly:true,labelGroup:'subject',boundaryLeader:true,leaderLabel:true}]);});
  await page.waitForFunction(()=>P._xy&&P._xy.geomTried===2);
  const lab=page.locator('#mapBox .mkr.dl .lab');await lab.waitFor();
  const b=await lab.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+60,y-40,{steps:4});await page.mouse.move(x+100,y-70,{steps:4});await page.mouse.up();
  const off=await page.evaluate(()=>P._xy.labOff);console.log('③ labOff',off);
  assert.ok(Array.isArray(off),'점 본건 이름표도 끌어서 자리 저장');
  assert.deepEqual(errs,[]);console.log('✅ map_big_parcel 통과');
  await browser.close();server.close();
})().catch(e=>{console.error('❌',e);process.exit(1);});
