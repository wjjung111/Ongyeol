/* arap_comma.js — 숫자 칸 천 단위 콤마(치는 동안 바로, 2026-12-02)
 * 금액·단가·면적 칸에 10656000을 치면 10,656,000으로 바로 바뀐다. 소수점 아래(면적 144.5)·앞의 「-」는 그대로.
 * 어느 칸에 적용할지는 화면이 정한다: data-comma 속성이 있거나 window.ARAP_COMMA_MATCH(el)이 true인 칸만.
 * (연도·지번·날짜·보정치(1.04650)·지분(1/2) 칸에 붙으면 안 되므로 「모든 숫자 칸」이 아니라 화면이 고른 칸만)
 *  - 입력 이벤트를 문서 맨 앞(capture)에서 먼저 받아 콤마를 넣는다 → 칸의 oninput이 콤마 붙은 값을 저장(계산은 num()이 콤마를 뺌)
 *  - 콤마 바로 뒤에서 Backspace(앞에서 Delete)를 누르면 콤마 대신 그 앞(뒤) 숫자를 지운다
 *  - 표를 새로 그리거나 저장건을 불러와 콤마 없는 값이 보이면 화면에만 콤마를 넣는다(입력 중인 칸은 그대로)
 * 숫자가 아닌 글자(「-」「자동」「1,234 외」)가 섞인 값은 손대지 않는다.
 * React 화면(집건·입주권): 칸에 data-comma, 보이는 값 = 콤마 붙인 값, onChange에서 콤마를 빼고 저장(저장값은 종전처럼 숫자만).
 *   여기서 먼저 콤마를 넣어 두면 React가 그리는 값과 같아 커서가 끝으로 튀지 않는다. 값은 원래 setter로 바꿔야 React가 변화를 알아챈다.
 */
(function(){
  'use strict';
  var RE=/^(\s*)(-?)([\d,]*)(\.\d*)?(\s*)$/;
  function fmt(v){
    var s=String(v==null?'':v),m=RE.exec(s);if(!m)return s;
    var d=m[3].replace(/,/g,'');if(!d)return s;
    d=d.replace(/^0+(?=\d)/,'');
    return m[2]+d.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(m[4]||'');
  }
  var NATIVE=(function(){try{return Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;}catch(e){return null;}})();
  function setVal(el,v){if(NATIVE)NATIVE.call(el,v);else el.value=v;}   // React가 붙인 값 추적을 건너뛰어 onChange가 그대로 불리게
  function strip(v){return String(v==null?'':v).replace(/,/g,'');}
  function match(el){
    if(!el||el.tagName!=='INPUT')return false;
    var t=(el.type||'text').toLowerCase();if(t!=='text'&&t!=='search'&&t!=='tel'&&t!=='')return false;
    if(el.hasAttribute('data-comma'))return true;
    try{return typeof window.ARAP_COMMA_MATCH==='function'&&!!window.ARAP_COMMA_MATCH(el);}catch(e){return false;}
  }
  // 값 바꾸고 커서는 「콤마 아닌 글자 수」 기준으로 같은 자리에
  function setKeep(el,f){
    var v=el.value;if(f===v)return;
    var act=document.activeElement===el,pos=null,n=0;
    try{pos=act?el.selectionStart:null;}catch(e){}
    if(pos!=null)for(var i=0;i<pos;i++)if(v.charAt(i)!==',')n++;
    setVal(el,f);
    if(pos!=null){var p=0,c=0;while(p<f.length&&c<n){if(f.charAt(p)!==',')c++;p++;}try{el.setSelectionRange(p,p);}catch(e){}}
  }
  function onInput(e){
    var el=e.target;if(!match(el)||e.isComposing)return;
    var prev=el._arapCv,v=el.value;
    // 콤마만 지워졌으면(숫자는 그대로) 그 옆 숫자를 지운다 — 안 그러면 다시 콤마가 생겨 지워지지 않는 것처럼 보임
    if(prev!=null&&prev!==v&&strip(prev)===strip(v)&&/^delete/.test(e.inputType||'')){
      var pos=el.selectionStart;
      if(e.inputType==='deleteContentBackward'){var i=pos-1;while(i>=0&&v.charAt(i)===',')i--;if(i>=0){v=v.slice(0,i)+v.slice(i+1);setVal(el,v);try{el.setSelectionRange(i,i);}catch(x){}}}
      else{var j=pos;while(j<v.length&&v.charAt(j)===',')j++;if(j<v.length){v=v.slice(0,j)+v.slice(j+1);setVal(el,v);try{el.setSelectionRange(pos,pos);}catch(x){}}}
    }
    setKeep(el,fmt(el.value));
    el._arapCv=el.value;
  }
  // 화면에 그려진 칸 — 콤마 없는 값이면 보이는 값만 콤마로(입력 중인 칸 제외)
  function sweep(root){
    var list=(root||document).querySelectorAll?(root||document).querySelectorAll('input'):[];
    for(var i=0;i<list.length;i++){var el=list[i];if(el===document.activeElement||!match(el))continue;
      var f=fmt(el.value);if(f!==el.value)el.value=f;el._arapCv=el.value;}
  }
  var queued=false;
  function queue(){if(queued)return;queued=true;(window.requestAnimationFrame||setTimeout)(function(){queued=false;sweep(document);});}
  function start(){
    document.addEventListener('input',onInput,true);
    document.addEventListener('focusin',function(e){if(match(e.target))e.target._arapCv=e.target.value;},true);
    if(window.MutationObserver&&document.body)new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});
    queue();
  }
  window.ArapComma={fmt:fmt,match:match,sweep:sweep};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
