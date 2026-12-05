/* Blip Guides — раздел «Видео»: сетка клипов, лента-плеер, честный счётчик просмотров (05.12.2026) */
(function(){
  'use strict';
  var API='/api/views';
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  function fmt(n){n=+n||0;var w=n%10==1&&n%100!=11?'просмотр':(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'просмотра':'просмотров');return n.toLocaleString('ru-RU')+' '+w}

  /* ── счётчик: показать числа и засчитать просмотр ── */
  var counts={};
  function paint(){ $$('.vd-v[data-s]').forEach(function(el){var s=el.getAttribute('data-s');el.textContent=(s in counts)?fmt(counts[s]):''}) }
  function load(slugs){
    if(!slugs.length) return;
    fetch(API+'?s='+encodeURIComponent(slugs.join(',')),{credentials:'same-origin'}).then(function(r){return r.ok?r.json():{}})
      .then(function(j){for(var k in j) counts[k]=j[k]; paint()}).catch(function(){});
  }
  var counted={};
  function count(s){
    if(counted[s]) return; counted[s]=1;
    fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({s:s}),credentials:'same-origin'})
      .then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&typeof j.n=='number'){counts[s]=j.n;paint()}}).catch(function(){});
  }
  var slugs=$$('.vd-v[data-s]').map(function(e){return e.getAttribute('data-s')}).filter(function(v,i,a){return a.indexOf(v)==i});
  load(slugs);

  /* ── страница клипа ── */
  var pv=$('.vd-player video');
  if(pv){ pv.addEventListener('playing',function(){count(pv.getAttribute('data-s'))}); return; }

  /* ── сетка и лента ── */
  var dEl=document.getElementById('vdata'); if(!dEl) return;
  var L=[]; try{L=JSON.parse(dEl.textContent)}catch(e){}
  if(!L.length) return;
  var order=[],pos=0,open=false,pushed=false,shuffled=false,ov,v1,v2,info;
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
  function idx(){return order[pos]}
  function build(){
    ov=document.createElement('div'); ov.className='vd-ov'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','Лента видео');
    ov.innerHTML='<video class="vd-ov-v" playsinline preload="auto"></video><video class="vd-ov-pre" muted playsinline preload="auto" aria-hidden="true"></video>'+
      '<div class="vd-ov-top"><a class="vd-ov-card" href="#">Карточка видео</a><a class="vd-ov-send" href="/video/otpravit/">＋ Своё видео</a><button class="vd-ov-x" type="button" aria-label="Закрыть">✕</button></div>'+
      '<button class="vd-ov-prev" type="button" aria-label="Предыдущее видео">‹</button><button class="vd-ov-next" type="button" aria-label="Следующее видео">›</button>'+
      '<button class="vd-ov-play" type="button" aria-label="Смотреть" hidden>▶</button>'+
      '<div class="vd-ov-info"><b></b><span class="vd-ov-a"></span> · <span class="vd-v vd-ov-n"></span></div>';
    document.body.appendChild(ov);
    v1=$('.vd-ov-v',ov); v2=$('.vd-ov-pre',ov); info=$('.vd-ov-info',ov);
    $('.vd-ov-x',ov).onclick=close; $('.vd-ov-next',ov).onclick=next; $('.vd-ov-prev',ov).onclick=prev;
    $('.vd-ov-play',ov).onclick=function(){this.hidden=true; v1.play().catch(function(){})};
    v1.addEventListener('ended',next);
    v1.addEventListener('playing',function(){ $('.vd-ov-play',ov).hidden=true; count(L[idx()].s) });
    v1.addEventListener('click',function(){ if(v1.paused) v1.play().catch(function(){}); else v1.pause() });
    var x0=null,y0=null;
    ov.addEventListener('touchstart',function(e){var t=e.changedTouches[0];x0=t.clientX;y0=t.clientY},{passive:true});
    ov.addEventListener('touchend',function(e){if(x0==null)return;var t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){ if(dx<0) next(); else prev(); }},{passive:true});
  }
  function show(){
    var c=L[idx()];
    v1.src=c.f; v1.poster=c.p;
    $('b',info).textContent=c.t; $('.vd-ov-a',info).textContent=c.a+' · '+c.r;
    var n=$('.vd-ov-n',info); n.setAttribute('data-s',c.s); n.textContent=(c.s in counts)?fmt(counts[c.s]):'';
    $('.vd-ov-card',ov).href=c.u;
    var q='?v='+encodeURIComponent(c.s)+(shuffled?'&mix=1':'');
    try{ history.replaceState(history.state,'',location.pathname+q) }catch(e){}
    var p=v1.play(); if(p&&p.catch) p.catch(function(){ $('.vd-ov-play',ov).hidden=false });
    /* заранее грузим следующий клип */
    var ni=order[(pos+1)%order.length]; if(ni!=null&&L[ni]){ v2.src=L[ni].f; v2.load() }
  }
  function next(){ pos++; if(pos>=order.length){ order=shuffled?shuffle(order):order; pos=0 } show() }
  function prev(){ pos=(pos-1+order.length)%order.length; show() }
  function start(i,mix){
    if(!ov) build();
    shuffled=!!mix;
    if(mix){ order=shuffle(L.map(function(_,k){return k})); if(i!=null){ order.splice(order.indexOf(i),1); order.unshift(i) } pos=0 }
    else { order=L.map(function(_,k){return k}); pos=i||0 }
    if(!open){ open=true; document.body.classList.add('vd-lock'); ov.classList.add('on');
      try{ history.pushState({vd:1},'',location.pathname); pushed=true }catch(e){} }
    show();
  }
  function close(){
    if(!open) return; open=false; v1.pause(); v1.removeAttribute('src'); v1.load(); v2.removeAttribute('src');
    ov.classList.remove('on'); document.body.classList.remove('vd-lock');
    try{ history.replaceState(null,'',location.pathname) }catch(e){}
    if(pushed){ pushed=false; history.back() }
  }
  window.addEventListener('popstate',function(){ if(open){ pushed=false; close() } });
  document.addEventListener('keydown',function(e){ if(!open) return;
    if(e.key=='Escape') close(); else if(e.key=='ArrowRight') next(); else if(e.key=='ArrowLeft') prev(); else if(e.key==' '){ e.preventDefault(); if(v1.paused) v1.play().catch(function(){}); else v1.pause() } });
  $$('.vd-card').forEach(function(a){ a.addEventListener('click',function(e){ if(e.ctrlKey||e.metaKey||e.shiftKey) return; e.preventDefault(); start(+a.getAttribute('data-i'),false) }) });
  $$('.vd-shuf').forEach(function(b){ b.addEventListener('click',function(){ start(null,true) }) });
  /* ссылка на ленту: ?v=slug */
  var m=location.search.match(/[?&]v=([a-z0-9-]+)/);
  if(m){ var mx=/[?&]mix=1/.test(location.search); for(var k=0;k<L.length;k++) if(L[k].s==m[1]){ try{ history.replaceState(null,'',location.pathname) }catch(e){} start(k,mx); break } }
})();
