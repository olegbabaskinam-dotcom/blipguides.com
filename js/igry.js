/* Blip Guides — мини-игры (28.11.2026): угадай персонажа, реальность или выдумка, угадай место на карте. */
(function(){
var box=document.querySelector('.game'),el=document.getElementById('gdata');if(!box||!el)return;
var D=JSON.parse(el.textContent),MODE=box.dataset.mode,N=10,Q=[],k=0,score=0,map=null,lay=null,done=false;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function shuf(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function pick(){
  var q=shuf(D.q);
  if(MODE==='real'){var r=q.filter(function(x){return x.r}),g=q.filter(function(x){return !x.r});var nr=Math.min(r.length,Math.floor(N/2)+(Math.random()<.5?0:1));return shuf(r.slice(0,nr).concat(g.slice(0,N-nr)))}
  if(MODE==='who'){var out=[],cnt={};q.forEach(function(x){if(out.length<N&&(cnt[x.a]||0)<3){out.push(x);cnt[x.a]=(cnt[x.a]||0)+1}});return out}
  return q.slice(0,N);
}
function img(x){return '<div class="gimg"><img src="/img/'+x.i+'.webp" onerror="this.onerror=null;this.src=\'/img/'+x.i+'.jpg\'" alt="Кадр для угадывания" width="1600" height="900"></div>'}
function head(){return '<div class="ghead"><span>Вопрос '+(k+1)+' / '+Q.length+'</span><span>Очки: <b>'+score+'</b></span></div>'}
function start(){Q=pick();k=0;score=0;show()}
function show(){
  done=false;var x=Q[k],h=head()+img(x);
  if(MODE==='who'){
    var opts=[x.a],pool=shuf(D.names.filter(function(n){return n!==x.a}));opts=shuf(opts.concat(pool.slice(0,3)));
    h+='<p class="gq">Кто на кадре?</p><div class="gopts">'+opts.map(function(o){return '<button type="button" data-v="'+esc(o)+'">'+esc(o)+'</button>'}).join('')+'</div>';
  }else if(MODE==='real'){
    h+='<p class="gq">Это реальное фото или кадр из GTA 6?</p><div class="gopts g2o"><button type="button" data-v="1">📷 Реальное фото</button><button type="button" data-v="0">🎮 GTA 6</button></div>';
  }else{
    h+='<p class="gq">Где это на карте Леониды? Нажмите на карту.</p><div class="gmap"></div>';
  }
  h+='<div class="gres" hidden></div>';
  box.innerHTML=h;
  box.querySelectorAll('.gopts button').forEach(function(b){b.onclick=function(){answer(b)}});
  if(MODE==='geo')geo();
  box.scrollIntoView({block:'nearest'});
}
function res(ok,html,cls){
  var r=box.querySelector('.gres');r.hidden=false;r.className='gres '+(cls||(ok?'ok':'no'));
  r.innerHTML=html+'<button type="button" class="btn gnext">'+(k+1<Q.length?'Дальше →':'Итог')+'</button>';
  r.querySelector('.gnext').onclick=function(){k++;if(k<Q.length)show();else fin()};
  var im=box.querySelector('.gimg img');if(im)im.alt=Q[k].c||'';
}
function answer(b){
  if(done)return;done=true;var x=Q[k],ok;
  box.querySelectorAll('.gopts button').forEach(function(z){z.disabled=true});
  if(MODE==='who'){
    ok=b.dataset.v===x.a;if(ok)score+=10;
    box.querySelectorAll('.gopts button').forEach(function(z){if(z.dataset.v===x.a)z.classList.add('right');else if(z===b)z.classList.add('wrong')});
    res(ok,'<b>'+(ok?'Верно!':'Нет.')+'</b> Это '+esc(x.a)+'. '+(x.c?'<span class="gcap">'+esc(x.c)+'</span> ':'')+'<a href="/'+x.u+'">О персонаже →</a>');
  }else{
    ok=(b.dataset.v==='1')===!!x.r;if(ok)score+=10;
    box.querySelectorAll('.gopts button').forEach(function(z){if((z.dataset.v==='1')===!!x.r)z.classList.add('right');else if(z===b)z.classList.add('wrong')});
    res(ok,'<b>'+(ok?'Верно!':'Нет.')+'</b> '+(x.r?'Это реальное фото':'Это кадр из GTA 6')+': '+esc(x.c)+'. <span class="gcap">'+esc(x.s)+'</span> <a href="/'+x.u+'">Сравнение «'+esc(x.h)+'» →</a>');
  }
}
function leaflet(cb){if(window.L)return cb();var l=document.createElement('link');l.rel='stylesheet';l.href='/js/leaflet/leaflet.css';document.head.appendChild(l);var s=document.createElement('script');s.src='/js/leaflet/leaflet.js';s.onload=cb;document.head.appendChild(s)}
function geo(){
  leaflet(function(){
    var W=D.W,H=D.H,B=[[0,0],[H,W]],me=box.querySelector('.gmap');
    map=L.map(me,{crs:L.CRS.Simple,minZoom:-1.5,maxZoom:1.5,zoomSnap:.25,attributionControl:false,maxBounds:[[-250,-250],[H+250,W+250]]});
    L.imageOverlay('/img/map/leonida-sm.webp',B).addTo(map);var full=null;
    map.on('zoomend',function(){if(!full&&map.getZoom()>=.5){full=L.imageOverlay('/img/map/leonida.webp',B).addTo(map)}});
    map.fitBounds(B);lay=L.layerGroup().addTo(map);
    map.on('click',function(e){
      if(done)return;done=true;var x=Q[k],gx=e.latlng.lng,gy=H-e.latlng.lat,d=Math.sqrt((gx-x.x)*(gx-x.x)+(gy-x.y)*(gy-x.y));
      var c=d<=x.t?'g':(d<=x.t+150?'y':'r'),col={g:'#2ecc71',y:'#F5C518',r:'#e63946'}[c],pts={g:100,y:50,r:0}[c];score+=pts;
      var T=[H-x.y,x.x];
      L.circle(T,{radius:x.t,color:col,weight:2,fillOpacity:.18}).addTo(lay);
      L.circleMarker(T,{radius:6,color:'#fff',weight:2,fillColor:col,fillOpacity:1}).addTo(lay);
      L.circleMarker(e.latlng,{radius:6,color:'#000',weight:2,fillColor:'#fff',fillOpacity:1}).addTo(lay);
      L.polyline([e.latlng,T],{color:col,weight:2,dashArray:'6 6'}).addTo(lay);
      map.fitBounds(L.latLngBounds([e.latlng,T]).pad(.6),{maxZoom:.5});
      var msg={g:'Попали!',y:'Близко!',r:'Далеко.'}[c];
      res(c==='g','<b>'+msg+' +'+pts+'</b> Это '+(x.l==='регион'?'регион ':'')+esc(x.n)+'. <span class="gcap">'+esc(x.c)+' · '+esc(x.s)+'</span>',{g:'ok',y:'mid',r:'no'}[c]);
    });
  });
}
function fin(){
  var max=MODE==='geo'?Q.length*100:Q.length*10,p=score/max;
  var t=p>=.9?'Вы знаете Леониду как свои пять пальцев.':p>=.6?'Хороший результат!':p>=.3?'Неплохо, но есть куда расти.':'Попробуйте ещё раз — вопросы будут другие.';
  box.innerHTML='<div class="gfin"><div class="gscore">'+score+' <small>из '+max+'</small></div><p>'+t+'</p><button type="button" class="btn gagain">Сыграть ещё</button></div>';
  box.querySelector('.gagain').onclick=start;
}
start();
})();
