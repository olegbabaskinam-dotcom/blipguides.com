/* Blip Guides — раздел «Видео»: сетка (рубрики без перезагрузки, «Новые/Популярные»), лента, свой плеер, честный счётчик (05.12; плеер и сортировка — 07.12.2026) */
(function(){
  'use strict';
  var API='/api/views';
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  function fmt(n){return '👁 '+(+n||0).toLocaleString('ru-RU')}
  function tm(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
  function typing(e){var t=e.target;return t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable)}
  function fsEl(){return document.fullscreenElement||document.webkitFullscreenElement}

  /* ── счётчик: показать числа и засчитать просмотр ── */
  var counts={},onCounts=[];
  function paint(){ $$('.vd-v[data-s]').forEach(function(el){var s=el.getAttribute('data-s');el.textContent=(s in counts)?fmt(counts[s]):''}); onCounts.forEach(function(f){f()}) }
  function load(slugs){
    if(!slugs.length) return;
    fetch(API+'?s='+encodeURIComponent(slugs.join(',')),{credentials:'same-origin'}).then(function(r){return r.ok?r.json():{}})
      .then(function(j){for(var k in j) counts[k]=j[k]; paint()}).catch(function(){});
  }
  var counted={};
  function count(s){
    if(!s||counted[s]) return; counted[s]=1;
    fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({s:s}),credentials:'same-origin'})
      .then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&typeof j.n=='number'){counts[s]=j.n;paint()}}).catch(function(){});
  }
  load($$('.vd-v[data-s]').map(function(e){return e.getAttribute('data-s')}).filter(function(v,i,a){return a.indexOf(v)==i}));

  /* ── свой плеер: пауза/старт, перемотка, звук, весь экран; кнопки и курсор прячутся через 1,5 с без движения мыши ── */
  var I={
    play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause:'<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    vol:'<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    mute:'<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
    fs:'<svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z"/></svg>',
    fsx:'<svg viewBox="0 0 24 24"><path d="M8 4h2v6H4V8h4zm6 0h2v4h4v2h-6zM4 14h6v6H8v-4H4zm10 0h6v2h-4v4h-2z"/></svg>'
  };
  function player(v,host){
    v.controls=false; v.removeAttribute('controls'); host.classList.add('vp');
    var bar=document.createElement('div'); bar.className='vp-bar';
    bar.innerHTML='<button type="button" class="vp-b vp-pp" aria-label="Пауза / старт (пробел)"></button><span class="vp-t">0:00</span>'+
      '<div class="vp-pr" role="slider" aria-label="Перемотка"><i class="vp-buf"></i><i class="vp-fill"></i><b class="vp-knob"></b></div>'+
      '<span class="vp-d">0:00</span><button type="button" class="vp-b vp-m" aria-label="Звук (M)"></button><button type="button" class="vp-b vp-fs" aria-label="Весь экран (F)"></button>';
    host.appendChild(bar);
    var fl=document.createElement('div'); fl.className='vp-flash'; host.appendChild(fl);
    var pp=$('.vp-pp',bar),mb=$('.vp-m',bar),fb=$('.vp-fs',bar),pr=$('.vp-pr',bar),fill=$('.vp-fill',bar),buf=$('.vp-buf',bar),knob=$('.vp-knob',bar),t=$('.vp-t',bar),d=$('.vp-d',bar);
    function ui(){ pp.innerHTML=v.paused?I.play:I.pause; mb.innerHTML=(v.muted||v.volume===0)?I.mute:I.vol; fb.innerHTML=fsEl()?I.fsx:I.fs; host.classList.toggle('vp-paused',v.paused) }
    function prog(){ var D=v.duration||0,c=v.currentTime||0,p=D?c/D*100:0,b=0;
      fill.style.width=p+'%'; knob.style.left=p+'%'; t.textContent=tm(c); d.textContent=tm(D);
      try{ if(D&&v.buffered.length) b=v.buffered.end(v.buffered.length-1)/D*100 }catch(e){} buf.style.width=b+'%' }
    function flash(play){ fl.innerHTML=play?I.play:I.pause; fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on') }
    function toggle(){ if(v.paused){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); flash(true) } else { v.pause(); flash(false) } }
    function fsT(){ if(fsEl()){ (document.exitFullscreen||document.webkitExitFullscreen).call(document) }
      else if(host.requestFullscreen){ host.requestFullscreen().catch(function(){}) } else if(host.webkitRequestFullscreen){ host.webkitRequestFullscreen() } else if(v.webkitEnterFullscreen){ v.webkitEnterFullscreen() } }
    function mute(){ v.muted=!v.muted; if(!v.muted&&v.volume===0) v.volume=1; ui() }
    function seekTo(x){ var D=v.duration; if(!D) return; v.currentTime=Math.max(0,Math.min(D,x)); prog() }
    function at(e){ var r=pr.getBoundingClientRect(); return Math.min(Math.max(e.clientX-r.left,0),r.width)/(r.width||1)*(v.duration||0) }
    var drag=false;
    pr.addEventListener('pointerdown',function(e){ drag=true; try{pr.setPointerCapture(e.pointerId)}catch(_){} seekTo(at(e)); e.preventDefault() });
    pr.addEventListener('pointermove',function(e){ if(drag) seekTo(at(e)) });
    pr.addEventListener('pointerup',function(){ drag=false }); pr.addEventListener('pointercancel',function(){ drag=false });
    pp.addEventListener('click',function(){ toggle(); pp.blur() });
    mb.addEventListener('click',function(){ mute(); mb.blur() });
    fb.addEventListener('click',function(){ fsT(); fb.blur() });
    v.addEventListener('click',toggle); v.addEventListener('dblclick',fsT);
    ['play','pause','volumechange','loadedmetadata','emptied','durationchange'].forEach(function(ev){ v.addEventListener(ev,function(){ ui(); prog() }) });
    v.addEventListener('timeupdate',prog); v.addEventListener('progress',prog);
    document.addEventListener('fullscreenchange',ui); document.addEventListener('webkitfullscreenchange',ui);
    var tid;
    function wake(){ host.classList.remove('vp-idle'); clearTimeout(tid); tid=setTimeout(function(){ host.classList.add('vp-idle') },1500) }
    host.addEventListener('mousemove',wake); host.addEventListener('touchstart',wake,{passive:true});
    ui(); prog(); wake();
    return {toggle:toggle,fs:fsT,mute:mute,wake:wake,seek:function(s){ seekTo((v.currentTime||0)+s) }};
  }
  /* клавиши: пробел — пауза/старт, F — весь экран, M — звук (работают и в русской раскладке) */
  function keys(e,P){
    if(e.code=='Space'||e.key==' '){ if(e.target&&e.target.tagName=='BUTTON') return true; e.preventDefault(); P.toggle(); return true }
    if(e.code=='KeyF'){ P.fs(); return true }
    if(e.code=='KeyM'){ P.mute(); return true }
    return false;
  }

  /* ── страница клипа ── */
  var pv=$('.vd-player video');
  if(pv){
    var PP=player(pv,pv.parentNode);
    pv.addEventListener('playing',function(){ count(pv.getAttribute('data-s')) });
    document.addEventListener('keydown',function(e){ if(typing(e)||e.metaKey||e.ctrlKey||e.altKey) return;
      if(keys(e,PP)) return;
      if(e.key=='ArrowRight'){ e.preventDefault(); PP.seek(5) } else if(e.key=='ArrowLeft'){ e.preventDefault(); PP.seek(-5) } });
    return;
  }

  /* ── сетка: рубрики, сортировка ── */
  var dEl=document.getElementById('vdata'); if(!dEl) return;
  var L=[]; try{L=JSON.parse(dEl.textContent)}catch(e){}
  if(!L.length) return;
  var grid=$('.vd-grid'),cards=$$('.vd-card',grid),none=$('.vd-none'),main=!!(grid&&grid.getAttribute('data-all'));
  var rub='',ord='new',q=location.search,mr=q.match(/[?&]r=([a-z]+)/);
  if(main&&mr&&$('.vd-tabs a[data-r="'+mr[1]+'"]')) rub=mr[1];
  if(/[?&]o=pop/.test(q)) ord='pop';
  var open=false;
  function apply(){
    var arr=cards.slice().sort(function(a,b){
      if(ord=='pop'){ var x=(counts[b.getAttribute('data-s')]||0)-(counts[a.getAttribute('data-s')]||0); if(x) return x }
      var da=a.getAttribute('data-d'),db=b.getAttribute('data-d');
      return da<db?1:da>db?-1:(+a.getAttribute('data-i'))-(+b.getAttribute('data-i'));
    });
    var n=0;
    arr.forEach(function(c){ c.hidden=!!rub&&c.getAttribute('data-r')!=rub; if(!c.hidden) n++; grid.appendChild(c) });
    if(none) none.hidden=n>0;
    if(main) $$('.vd-tabs a').forEach(function(a){ a.classList.toggle('on',a.getAttribute('data-r')==rub) });
    $$('.vd-sort button').forEach(function(b){ var on=b.getAttribute('data-o')==ord; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false') });
    if(!open){ var p=[]; if(main&&rub) p.push('r='+rub); if(ord=='pop') p.push('o=pop');
      try{ history.replaceState(history.state,'',location.pathname+(p.length?'?'+p.join('&'):'')) }catch(e){} }
  }
  if(main) $$('.vd-tabs a').forEach(function(a){ a.addEventListener('click',function(e){ if(e.ctrlKey||e.metaKey||e.shiftKey) return; e.preventDefault(); rub=a.getAttribute('data-r')||''; apply() }) });
  $$('.vd-sort button').forEach(function(b){ b.addEventListener('click',function(){ ord=b.getAttribute('data-o'); apply() }) });
  onCounts.push(function(){ if(ord=='pop') apply() });
  apply();
  function seq(){ return $$('.vd-card',grid).filter(function(c){return !c.hidden}).map(function(c){return +c.getAttribute('data-i')}) }

  /* ── лента (клип на весь экран) ── */
  var order=[],pos=0,pushed=false,shuffled=false,ov,v1,v2,info,OP;
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
  function idx(){return order[pos]}
  function build(){
    ov=document.createElement('div'); ov.className='vd-ov'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','Лента видео');
    ov.innerHTML='<video class="vd-ov-v" playsinline preload="auto"></video><video class="vd-ov-pre" muted playsinline preload="auto" aria-hidden="true"></video>'+
      '<div class="vd-ov-top"><a class="vd-ov-orig" href="#" target="_blank" rel="noopener nofollow ugc" hidden>Оригинал ↗</a><a class="vd-ov-card" href="#">Карточка видео</a><a class="vd-ov-send" href="/video/otpravit/">＋ Своё видео</a><button class="vd-ov-x" type="button" aria-label="Закрыть">✕</button></div>'+
      '<button class="vd-ov-prev" type="button" aria-label="Предыдущее видео">‹</button><button class="vd-ov-next" type="button" aria-label="Следующее видео">›</button>'+
      '<button class="vd-ov-play" type="button" aria-label="Смотреть" hidden>▶</button>'+
      '<div class="vd-ov-info"><b></b><span class="vd-ov-a"></span> · <span class="vd-v vd-ov-n"></span></div>'+
      '<aside class="vd-au vd-ov-au"><div class="vd-au-tag">Клип игрока</div><b class="vd-au-t"></b><div class="vd-au-h"><img class="vd-au-av" alt="" width="64" height="64"><div><b class="vd-au-nm"></b><span class="vd-au-h2"></span></div></div><p class="vd-au-ab"></p>'+
      '<a class="vd-au-btn" target="_blank" rel="noopener nofollow ugc">Instagram-аккаунт ↗</a><a class="vd-au-btn2" target="_blank" rel="noopener nofollow ugc">Смотреть оригинал ↗</a><p class="vd-au-ds"><b>О ролике.</b> <span></span></p><div class="vd-au-n"><span class="vd-au-r"></span> · <span class="vd-v vd-au-v"></span></div></aside>';
    document.body.appendChild(ov);
    v1=$('.vd-ov-v',ov); v2=$('.vd-ov-pre',ov); info=$('.vd-ov-info',ov);
    OP=player(v1,ov);
    $('.vd-ov-x',ov).onclick=close; $('.vd-ov-next',ov).onclick=next; $('.vd-ov-prev',ov).onclick=prev;
    $('.vd-ov-play',ov).onclick=function(){ this.hidden=true; v1.play().catch(function(){}) };
    v1.addEventListener('ended',next);
    v1.addEventListener('playing',function(){ $('.vd-ov-play',ov).hidden=true; count(L[idx()].s) });
    var x0=null,y0=null;
    ov.addEventListener('touchstart',function(e){var t=e.changedTouches[0];x0=t.clientX;y0=t.clientY},{passive:true});
    ov.addEventListener('touchend',function(e){if(x0==null)return;var t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){ if(dx<0) next(); else prev(); }},{passive:true});
  }
  function show(){
    var c=L[idx()];
    v1.src=c.f; v1.poster=c.p;
    $('b',info).textContent=c.t; $('.vd-ov-a',info).textContent='Клип игрока · '+c.a+' · '+c.r;
    var n=$('.vd-ov-n',info); n.setAttribute('data-s',c.s); n.textContent=(c.s in counts)?fmt(counts[c.s]):'';
    $('.vd-ov-card',ov).href=c.u;
    var o=$('.vd-ov-orig',ov); o.hidden=!c.o; o.href=c.o||'#';
    var au=$('.vd-ov-au',ov),av=$('.vd-au-av',au),ib=$('.vd-au-btn',au),ob=$('.vd-au-btn2',au),vv=$('.vd-au-v',au);
    av.hidden=!c.av; if(c.av){ av.src=c.av; av.alt=c.a }
    $('.vd-au-nm',au).textContent=c.nm||c.a; $('.vd-au-h2',au).textContent=c.a; $('.vd-au-r',au).textContent=c.r; $('.vd-au-t',au).textContent=c.t; var ab=$('.vd-au-ab',au); ab.textContent=c.ab||''; ab.hidden=!c.ab; var ds=$('.vd-au-ds',au); $('span',ds).textContent=c.ds||''; ds.hidden=!c.ds;
    ib.hidden=!c.iu; ib.href=c.iu||'#'; ob.hidden=!c.o; ob.href=c.o||'#';
    vv.setAttribute('data-s',c.s); vv.textContent=(c.s in counts)?fmt(counts[c.s]):'';
    var qq='?v='+encodeURIComponent(c.s)+(shuffled?'&mix=1':'');
    try{ history.replaceState(history.state,'',location.pathname+qq) }catch(e){}
    var p=v1.play(); if(p&&p.catch) p.catch(function(){ $('.vd-ov-play',ov).hidden=false });
    OP.wake();
    /* заранее грузим следующий клип */
    var ni=order[(pos+1)%order.length]; if(ni!=null&&L[ni]){ v2.src=L[ni].f; v2.load() }
  }
  function next(){ pos++; if(pos>=order.length){ if(shuffled) order=shuffle(order); pos=0 } show() }
  function prev(){ pos=(pos-1+order.length)%order.length; show() }
  function start(i,mix){
    if(!ov) build();
    var s=seq(); if(!s.length) s=L.map(function(_,k){return k});
    shuffled=!!mix;
    if(mix){ order=shuffle(s); if(i!=null){ var j=order.indexOf(i); if(j>=0) order.splice(j,1); order.unshift(i) } pos=0 }
    else { order=s; pos=order.indexOf(i); if(pos<0){ order=[i].concat(order); pos=0 } }
    if(!open){ open=true; document.body.classList.add('vd-lock'); ov.classList.add('on');
      try{ history.pushState({vd:1},'',location.pathname); pushed=true }catch(e){} }
    show();
  }
  function close(){
    if(!open) return; open=false;
    if(fsEl()){ try{ (document.exitFullscreen||document.webkitExitFullscreen).call(document) }catch(e){} }
    v1.pause(); v1.removeAttribute('src'); v1.load(); v2.removeAttribute('src');
    ov.classList.remove('on'); document.body.classList.remove('vd-lock');
    if(pushed){ pushed=false; history.back() }
    setTimeout(apply,0);
  }
  window.addEventListener('popstate',function(){ if(open){ pushed=false; close() } });
  document.addEventListener('keydown',function(e){ if(!open||typing(e)||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key=='Escape'){ if(!fsEl()) close(); return }
    if(keys(e,OP)) return;
    if(e.key=='ArrowRight') next(); else if(e.key=='ArrowLeft') prev(); });
  cards.forEach(function(a){ a.addEventListener('click',function(e){ if(e.ctrlKey||e.metaKey||e.shiftKey) return; e.preventDefault(); start(+a.getAttribute('data-i'),false) }) });
  $$('.vd-shuf').forEach(function(b){ b.addEventListener('click',function(){ start(null,true) }) });
  /* ссылка на ленту: ?v=slug */
  var m=q.match(/[?&]v=([a-z0-9-]+)/);
  if(m){ var mx=/[?&]mix=1/.test(q); for(var k=0;k<L.length;k++) if(L[k].s==m[1]){ start(k,mx); break } }
})();
