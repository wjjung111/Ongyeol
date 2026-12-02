/* arap_purpose_law.js — 의견서 「1. 감정평가의 목적」 근거법을 평가목적에 맞추기 (2026-11-15)
 * 템플릿 고정 문구: 「…으로서, 「상속세 및 증여세법」상 {{평가구분}} 재산에 대한 {{평가목적}} 목적의 감정평가임.」
 * 평가목적에 「자산재평가」가 들어가면 → 「…으로서, {{근거법령}}상 {{재평가대상}}에 대한 {{평가목적}} 목적의 감정평가임.」
 *   {{근거법령}} = 「주식회사 등의 외부감사에 관한 법률」, {{재평가대상}} = 유형자산 — 토큰으로 넣어 다른 입력값처럼 검토 색(토건 빨강)이 붙게 함
 *   각 엔진은 토큰 값으로 arapPurposeLaw.VALUES를 맵에 더한다. 평가구분(「일반시가」 등 상속·증여세 개념)은 같이 뺌. 사용자 결정(미결 A12).
 * 평가목적이나 평가구분에 「담보」가 들어가면 → 「…으로서, {{담보목적}} 목적의 감정평가임.」({{담보목적}} = 담보, {{평가목적}} 런 글자모양)
 *   상증세법·평가구분·「재산에 대한」·평가목적을 통째로 뺀다(2026-11-16 사용자 「담보면 상속/증여가 아니라」). 자산재평가가 먼저.
 * arapPurposeDoc(평가목적,평가구분) = 서류에 찍을 평가목적(평가구분 담보 + 평가목적 기본값 → 담보). 각 엔진이 「평가목적」 값으로 씀.
 * arapPurposeFromCapture(접수 평가목적) = 증여·양도·상속·특관자매매 등 → 평가목적 「일반거래(시가참고)」 + 상속·증여면 평가구분(집건 접수 인식).
 *   (2026-11-20 사용자: 「일반시가(시가참고)」→「일반거래(시가참고)」. 이미 저장된 옛 값은 arapPurposeFixOv(화면 불러올 때)·arapPurposeDoc(서류)이 바꿔 줌)
 * 평가구분이 빈칸이면(자산재평가·담보 아님) → 「…으로서, 「상속세 및 증여세법」에 의한 {{평가목적}} 목적의 감정평가임.」(2026-11-20)
 * 그 밖의 평가목적은 손대지 않는다. 토큰 치환 전 section XML 문자열에 쓴다.
 *   양식 두 가지: 토큰마다 런이 나뉜 것(토건 3종·집건 여러 호수 — 토큰 런 글자모양을 그대로 빌림) / 한 런 안에 다 있는 것(집건 단일)
 * 쓰는 곳: arap_toji_opinion.js(토건 3종), s3r86w8a.html buildEvalHwpxV2(집건 단일), arap_multi_hwpx.js(집건 여러 호수)
 * 토건 자산재평가(2026-12-01, opt.style='toji' — 사용자 샘플 보고서 문구): 집건은 위 문장 그대로, 토건만 아래 세 곳을 바꾼다.
 *   1. 목적: 「…으로서, {{재평가회사}}의 {{평가목적}} 목적을 위한 감정평가임.」(의뢰인 칸이 비면 「{{재평가회사}}의 」 없이)
 *   2. 근거: 「본 감정평가는 {{근거법령}}·「감정평가 및 감정평가사에 관한 법률」·…」(외부감사법을 맨 앞에)
 *   3. 1) 기준가치: 시장가치 문단 → {{공정가치문구}}(외부감사법 재무보고 목적 공정가치, GAAP 정의)
 *   바뀐 글자는 모두 토큰 런 글자모양(토건 빨강 = 검토 색)
 * 재무보고(2026-12-02, 평가목적에 「재무보고」 — 예 「재무보고(투자부동산 공정가치 공시)」. 지앤비에스에코 4건 발송 문구):
 *   1. 목적(모든 양식): 「…으로서, {{근거법령}}에 따른 {{평가목적}} 목적의 감정평가임.」(상증세법·평가구분·「재산에 대한」 뺌)
 *   2. 1) 기준가치(토건만, opt.style='toji'): 시장가치 문단 → {{재무보고공정가치}}(규칙 제5조 제2항·실무기준 [430] 재무보고평가, K-IFRS 공정가치)
 *   근거 문단은 그대로. 자산재평가가 먼저, 재무보고가 담보보다 먼저.
 */
(function(g){
  var RE=/「상속세 및 증여세법」상\s*(?:<\/hp:t><\/hp:run><hp:run([^>]*)><hp:t>)?\{\{평가구분\}\}(?:<\/hp:t><\/hp:run><hp:run([^>]*)><hp:t>)?\s*재산에 대한\s*/g;
  var SEP='(?:<\\/hp:t><\\/hp:run><hp:run([^>]*)><hp:t>)?';
  var RE_LOAN=new RegExp('「상속세 및 증여세법」상\\s*'+SEP+'\\{\\{평가구분\\}\\}'+SEP+'\\s*재산에 대한\\s*'+SEP+'\\{\\{평가목적\\}\\}','g');
  var FAIR='본건은 「주식회사 등의 외부감사에 관한 법률」에 따른 재무보고를 목적으로 하는 공정가치의 추정을 위한 감정평가인 바, "합리적인 판단력과 거래의사가 있는 독립된 당사자 사이의 거래에서 자산이 교환되거나 부채가 결제될 수 있는 금액(GAAP, 일반기업회계기준)"인 "공정가치"를 기준으로 하였음.';
  var FAIR_REPORT='대상물건에 대한 감정평가액은 「감정평가에 관한 규칙」 제5조 제2항 및 「감정평가 실무기준」 [430] 재무보고평가에 의거, 「주식회사 등의 외부감사에 관한 법률」에 따른 재무보고 목적에 맞추어 한국채택국제회계기준에서 정하는 공정가치를 기준으로 결정하였음. 공정가치는 측정일에 시장참여자 사이의 정상거래에서 자산을 매도하면서 수취하게 될 가격으로서, 그 성격과 측정 방식이 시장가치와 본질적으로 다르지 않으므로 이를 기준가치로 하는 것은 합리적이고 적법하다고 판단됨.';
  var VALUES={'근거법령':'「주식회사 등의 외부감사에 관한 법률」','재평가대상':'유형자산','담보목적':'담보','공정가치문구':FAIR,'재무보고공정가치':FAIR_REPORT};
  var RE_TOJI_AUDIT=new RegExp('「상속세 및 증여세법」상\\s*'+SEP+'\\{\\{평가구분\\}\\}'+SEP+'\\s*재산에 대한\\s*'+SEP+'\\{\\{평가목적\\}\\}'+SEP+'\\s*목적의 감정평가임','g');
  var RE_BASIS=/<hp:run([^>]*)><hp:t>본 감정평가는 「감정평가 및 감정평가사에 관한 법률」/g;
  var RE_VALUE=/<hp:run([^>]*)><hp:t>대상물건에 대한 감정평가액은 「감정평가에 관한 규칙」 제5조 제1항에 의거 [^<]*?시장가치를 기준으로 하되, 감정평가 목적 등을 고려하여 감정평가액을 결정하였음\.<\/hp:t>/g;
  // 토건 자산재평가 — 목적·근거·기준가치 세 곳(opt.company = 의뢰인, 비면 「○○의 」 없이)
  function auditToji(xml,opt){
    var tok=(String(xml).match(/<hp:run([^>]*)><hp:t>\{\{평가구분\}\}/)||[])[1]||' charPrIDRef="0"';
    var T='</hp:t></hp:run><hp:run'+tok+'><hp:t>';
    var company=String(opt&&opt.company||'').trim();
    xml=String(xml).replace(RE_TOJI_AUDIT,function(m,a,b,c,d){
      var txt=b||d||a;var N=txt?'</hp:t></hp:run><hp:run'+txt+'><hp:t>':'';
      if(!txt)return (company?'{{재평가회사}}의 ':'')+'{{평가목적}} 목적을 위한 감정평가임';
      return (company?T+'{{재평가회사}}'+N+'의 ':'')+T+'{{평가목적}}'+N+' 목적을 위한 감정평가임';
    });
    xml=xml.replace(RE_BASIS,function(m,txt){
      return '<hp:run'+txt+'><hp:t>본 감정평가는 </hp:t></hp:run><hp:run'+tok+'><hp:t>{{근거법령}}</hp:t></hp:run><hp:run'+txt+'><hp:t>·「감정평가 및 감정평가사에 관한 법률」';});
    xml=xml.replace(RE_VALUE,function(){return '<hp:run'+tok+'><hp:t>{{공정가치문구}}</hp:t>';});
    // 글자 수가 바뀐 두 문단은 줄배치 캐시(linesegarray)를 지워 한글이 다시 배치하게(문단 단위만 — 전역 제거 금지)
    return xml.replace(/(\{\{(?:근거법령|공정가치문구)\}\}(?:(?!<\/hp:p>)[\s\S])*?)<hp:linesegarray>(?:(?!<\/hp:p>)[\s\S])*?<\/hp:linesegarray>(?=<\/hp:p>)/g,'$1');
  }
  // 재무보고 — 목적 문장(모든 양식) + 토건이면 기준가치 문단까지
  function reportDoc(xml,opt){
    var tok=(String(xml).match(/<hp:run([^>]*)><hp:t>\{\{평가구분\}\}/)||[])[1]||'';
    xml=String(xml).replace(RE_LOAN,function(m,a,b,c){
      var tk=c||a||tok,txt=b;
      if(!tk||!txt)return '{{근거법령}}에 따른 {{평가목적}}';   // 한 런 안에 다 있는 양식(집건 단일)
      var T='</hp:t></hp:run><hp:run'+tk+'><hp:t>',N='</hp:t></hp:run><hp:run'+txt+'><hp:t>';
      return T+'{{근거법령}}'+N+'에 따른 '+T+'{{평가목적}}';});
    if(!(opt&&opt.style==='toji'))return xml;
    xml=xml.replace(RE_VALUE,function(){return '<hp:run'+(tok||' charPrIDRef="0"')+'><hp:t>{{재무보고공정가치}}</hp:t>';});
    return xml.replace(/(\{\{재무보고공정가치\}\}(?:(?!<\/hp:p>)[\s\S])*?)<hp:linesegarray>(?:(?!<\/hp:p>)[\s\S])*?<\/hp:linesegarray>(?=<\/hp:p>)/g,'$1');
  }
  function isAudit(purpose){return /자산\s*재평가/.test(String(purpose||''));}
  function isReport(purpose){return !isAudit(purpose)&&/재무\s*보고/.test(String(purpose||''));}
  function isLoan(purpose,category){return !isAudit(purpose)&&/담보/.test(String(purpose||'')+' '+String(category||''));}
  function apply(xml,purpose,category,opt){
    if(isAudit(purpose)&&opt&&opt.style==='toji')return auditToji(xml,opt);
    if(isReport(purpose))return reportDoc(xml,opt);
    if(isLoan(purpose,category))return String(xml).replace(RE_LOAN,function(m,a,b,c){
      return c?'</hp:t></hp:run><hp:run'+c+'><hp:t>{{담보목적}}':'{{담보목적}}';});
    // 평가구분 빈칸 → 「상속세 및 증여세법」에 의한 {{평가목적}} 목적 (2026-11-20 사용자: 「상 재산에 대한」이 어색)
    if(!isAudit(purpose)){if(String(category==null?'':category).trim())return xml;
      return String(xml).replace(RE,function(m,tok,txt){var last=txt||tok;
        return '「상속세 및 증여세법」에 의한 '+(last?'</hp:t></hp:run><hp:run'+last+'><hp:t>':'');});}
    return String(xml).replace(RE,function(m,tok,txt){
      if(tok&&txt){var T='</hp:t></hp:run><hp:run'+tok+'><hp:t>',N='</hp:t></hp:run><hp:run'+txt+'><hp:t>';
        return T+'{{근거법령}}'+N+'상 '+T+'{{재평가대상}}'+N+'에 대한 ';}
      return '{{근거법령}}상 {{재평가대상}}에 대한 ';
    });
  }
  // 서류에 찍을 평가목적 — 평가구분에 「담보」가 있고 평가목적이 비었거나 기본값(일반거래(시가참고))이면 「담보」(2026-11-16 사용자 결정:
  // 평가구분=담보면 평가목적도 담보 — 표지·괄감·의견서 목적 문장·6. 그 밖의 사항이 서로 맞게). dflt = 비었을 때 값(기본 일반거래(시가참고))
  var OLD_TAX='일반시가(시가참고)',NEW_TAX='일반거래(시가참고)';   // 2026-11-19 접수 인식 옛 값 → 2026-11-20 일반거래(시가참고)
  function fixPurpose(p){return String(p==null?'':p).trim()===OLD_TAX?NEW_TAX:p;}
  function fixOv(ov){return ov&&String(ov.purpose||'').trim()===OLD_TAX?Object.assign({},ov,{purpose:NEW_TAX}):ov;}
  function purposeDoc(purpose,category,dflt){var p=String(fixPurpose(purpose)||'').trim();
    if(/담보/.test(String(category||''))&&(!p||p==='일반거래(시가참고)'))return '담보';
    return p||(dflt==null?'일반거래(시가참고)':dflt);}
  // 「6. 그 밖의 사항」 「담보나 소송 등 다른 목적」 — 평가목적이 담보·소송이면 그 말을 빼고 일반거래로(arap_etc_items.js otherUse와 같은 규칙)
  function otherUse(purpose){var p=String(purpose||'');if(/담보/.test(p))return '일반거래나 소송 등';if(/소송/.test(p))return '담보나 일반거래 등';return '담보나 소송 등';}
  // 접수 캡처 「평가목적」 정리(2026-11-19 사용자: 증여·양도·상속·특관자매매 등이면 평가목적 칸 정리 — 2026-11-20 「일반거래(시가참고)」로)
  // → {purpose, category}: 상속·증여면 category(평가구분)도 그 말로. 담보·자산재평가·소송·일반거래 등은 그대로(category 없음)
  var TAX_RE=/증여|상속|양도|특관|특수\s*관계|매매|시가\s*참고|일반\s*시가/;
  function fromCapture(raw){var p=String(raw==null?'':raw).trim().replace(/\s*목적$/,'');if(!p)return {purpose:'',category:''};
    if(/담보|자산\s*재평가|소송|경매|공매|보상/.test(p)||p==='일반거래(시가참고)')return {purpose:p,category:''};
    if(!TAX_RE.test(p))return {purpose:p,category:''};
    var c=/증여/.test(p)&&!/상속/.test(p)?'증여':(/상속/.test(p)&&!/증여/.test(p)?'상속':'');
    return {purpose:NEW_TAX,category:c};}
  apply.fromCapture=fromCapture;g.arapPurposeFromCapture=fromCapture;
  g.arapPurposeDoc=purposeDoc;g.arapPurposeFixOv=fixOv;apply.fixOv=fixOv;apply.purposeDoc=purposeDoc;apply.otherUse=otherUse;
  g.arapPurposeLaw=apply;apply.isAudit=isAudit;apply.isReport=isReport;apply.FAIR_REPORT=FAIR_REPORT;apply.FAIR=FAIR;apply.isLoan=isLoan;apply.VALUES=VALUES;
})(typeof window!=='undefined'?window:globalThis);
