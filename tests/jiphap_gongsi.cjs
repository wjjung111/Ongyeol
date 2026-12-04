// 집합건물 앱 「공시가격 · 기준시가」 카드(arap_gongsi.js) 순수 함수 검증 — 가상 자료만 씀
// node tests/jiphap_gongsi.cjs   (Node 없는 PC: 로컬 서버로 열고 콘솔에서 이 파일을 require 흉내로 실행)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const ctx={window:{}};vm.createContext(ctx);
for(const f of ['arap_gijunsiga.js','arap_jiphap_parcels.js','arap_gongsi.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
const W=ctx.window,I=W.ArapGongsi._internal,G=W.ArapGijunsiga;

// 동·호 표기 정리
assert.equal(I.normDong('제101동'),'101');assert.equal(I.normDong(' 나 동'),'나');assert.equal(I.normHo('제0201호'),'201');assert.equal(I.normHo('B01'),'B01');

// 적용 연도: 공시일(4.30) 전이면 직전 연도
assert.equal(I.applyYear(I.parseDate('2026.03.10')),2025);assert.equal(I.applyYear(I.parseDate('2026.04.30')),2026);assert.equal(I.applyYear(I.parseDate('20261204')),2026);
assert.equal(I.parseDate('2026/7/1').txt,'2026.07.01');assert.equal(I.parseDate(''),null);

// 공시자료에서 본건 호 찾기
const U=(y,d,h,pc,upd)=>({stdrYear:String(y),stdrMt:'01',dongNm:d,hoNm:h,prvuseAr:'59.9',pblntfPc:String(pc),lastUpdtDt:upd||y+'-04-30'});
const L=[U(2026,'101','201',5e8),U(2025,'101','201',4e8),U(2026,'102','201',6e8),U(2026,'102','305',7e8)];
assert.equal(I.matchUnit(L,'101동','201호').items.length,2);                 // 동·호 다 맞음
assert.deepEqual(I.matchUnit(L,'','201').pick,['101','102']);                // 동 없이 호가 두 동에 있음 → 고르게
assert.equal(I.matchUnit(L,'','305').dong,'102');                            // 호가 한 동에만 → 그 동
assert.ok(/102/.test(I.matchUnit(L,'가','305').note));                       // 동 표기가 달라도 한 동뿐이면 받아들이되 알림
assert.equal(I.matchUnit(L,'101','999'),null);assert.equal(I.matchUnit(L,'101',''),null);
const D=[U(2026,'','201',1.5e8),U(2026,'','202',1.6e8)];                     // 동 없는 다세대
assert.equal(I.matchUnit(D,'','제201호').note,'');

// 연도별 정리: 같은 연·월은 가장 늦게 고친 것, 적용 연도 가격
const uy=I.unitYears([U(2026,'1','1',5e8,'2026-04-30'),U(2026,'1','1',5.1e8,'2026-06-30'),U(2025,'1','1',4e8)],2026);
assert.equal(uy.rows.length,2);assert.equal(I.aptPrice(uy.cur),5.1e8);
assert.equal(I.unitYears([U(2025,'1','1',4e8)],2026).cur,null);              // 그해 미공시
assert.equal(I.aptParse({apartHousingPrices:{field:U(2026,'1','1',1e8),totalCount:'1'}}).list.length,1);   // 1건이면 배열이 아님

// 개별주택가격·공시지가 연도 고르기
const hy=I.houseYears([{stdrYear:'2025',housePc:'300000000',lastUpdtDt:'a'},{stdrYear:'2026',housePc:'320000000',lastUpdtDt:'a'}]);
assert.equal(I.housePick(hy,2025).h.price,3e8);assert.equal(I.housePick(hy,2024).exact,false);
assert.equal(I.landPick([{stdrYear:'2025',pblntfPclnd:'5000000'},{stdrYear:'2026',pblntfPclnd:'5293000'}],2026).price,5293000);
assert.equal(I.landPick([{stdrYear:'2025',pblntfPclnd:'5000000'}],2026).exact,false);assert.equal(I.landPick([],2026),null);

// 기준시가 계산: 건물(전유+공용) + 대지권 × 공시지가. 규모 조정률은 건물 전체 연면적 기준
const ov={floor:'5',floors:'15/3',approvalDate:'2005.03.02',structure:'철근콘크리트구조',mainUse:'공장(아파트형공장)',mainUseJeonyu:'아파트형공장',area:'100.5',commonArea:'80.2',landArea:'30.12',totalFloorArea:'90000'};
const g=I.calcGijun(ov,{year:2026,price:5293000},I.parseDate('2026.07.01'),G,W.ArapJiphapParcels);
assert.equal(g.line.unitYD,775000);          // 860,000 × 1.00 × 1.15 × 1.26 × 0.622 = 775,099 → 천원 미만 절사
assert.equal(g.bldYD,775000*180.7);
assert.equal(g.line.adj,1.3);                // 연면적 5만㎡ 이상 130 (15층 110보다 큼)
assert.equal(g.landVal,Math.round(30.12*5293000));assert.equal(g.totYD,g.bldYD+g.landVal);assert.equal(g.totSJ,g.bldSJ+g.landVal);
// 대지권 분모가 대지면적과 다르면 대지면적 × 분자 ÷ 분모
const g2=I.calcGijun({...ov,landArea:'30',landRatioDenom:'6000',landAreaTotal:'3000'},{year:2026,price:1000000},I.parseDate('2026.07.01'),G,W.ArapJiphapParcels);
assert.equal(g2.landRight,15);assert.equal(g2.landVal,15000000);
// 빠진 값은 계산하지 않고 알려 줌 · 대지권이 없으면 건물만
assert.deepEqual(I.calcGijun({area:'10'},null,null,G,null).miss,['사용승인일','주용도','주구조','개별공시지가']);
const g3=I.calcGijun({...ov,landArea:''},{year:2026,price:5293000},I.parseDate('2026.07.01'),G,W.ArapJiphapParcels);
assert.equal(g3.landVal,null);assert.equal(g3.totYD,null);assert.ok(g3.bldYD>0);
// 업무시설 호는 면적이 작아도 근생으로 바뀌지 않음
assert.equal(I.calcGijun({...ov,mainUse:'업무시설',mainUseJeonyu:'업무시설(사무소)'},{year:2026,price:5293000},I.parseDate('2026.07.01'),G,W.ArapJiphapParcels).row.use,29);
// 엔진: scaleArea를 안 주면 종전과 같음(행 면적 합계로 판단)
const base={year:2026,structNo:4,built:2005,top:3,landPrice:5293000,roof:'1',rows:[{use:41,area:100,ftype:'none',extra:'1',useOvr:''}]};
assert.equal(G.compute(base).lines[0].adjII,0.9);assert.equal(G.compute({...base,scaleArea:6000}).lines[0].adjII,1.1);
console.log('jiphap_gongsi: 전부 통과');
