/* Blip Guides — форма «Отправь своё видео» (05.12.2026). Файл уходит напрямую в приватный бакет R2 по подписанной ссылке. */
(function(){
  'use strict';
  var f=document.getElementById('vform'); if(!f) return;
  var msg=f.querySelector('.vf-msg'), bar=f.querySelector('.vf-bar'), btn=f.querySelector('button[type=submit]');
  var MAXB=100*1024*1024, MAXS=60, TYPES=['video/mp4','video/quicktime','video/webm'], EXT=/\.(mp4|mov|webm)$/i;
  var tsId=null, dur=null;
  function say(t,bad){ msg.textContent=t; msg.className='vf-msg'+(bad?' bad':'') }
  function okLink(u){
    try{ var x=new URL(u) }catch(e){ return false }
    if(x.protocol!='https:'&&x.protocol!='http:') return false;
    var h=x.hostname.toLowerCase().replace(/^(www\.|m\.)/,''), p=x.pathname;
    if(h=='tiktok.com'||h=='vm.tiktok.com'||h=='vt.tiktok.com') return true;
    if(h=='instagram.com') return /^\/(reel|reels)\//.test(p);
    if(h=='youtube.com') return /^\/shorts\//.test(p);
    return false;
  }
  /* Turnstile: ключ сайта берём из функции /api/config */
  fetch('/api/config').then(function(r){return r.ok?r.json():{}}).then(function(c){
    if(!c.turnstile){ say('Форма скоро заработает: идёт настройка защиты от спама.',true); btn.disabled=true; return }
    window.vfTs=function(){ tsId=turnstile.render('#vf-ts',{sitekey:c.turnstile,theme:'dark',language:'ru'}) };
    var s=document.createElement('script'); s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=vfTs'; s.async=true; document.head.appendChild(s);
  }).catch(function(){ say('Не удалось загрузить форму. Обновите страницу.',true) });
  /* длительность файла — проверяем в браузере до отправки */
  var fi=f.elements.file;
  fi.addEventListener('change',function(){
    dur=null; var file=fi.files[0]; if(!file) return;
    if(!(TYPES.indexOf(file.type)>=0||EXT.test(file.name))){ say('Подходят только файлы mp4, mov или webm.',true); return }
    if(file.size>MAXB){ say('Файл больше 100 МБ. Сожмите видео или пришлите ссылку.',true); return }
    var v=document.createElement('video'); v.preload='metadata'; var u=URL.createObjectURL(file);
    v.onloadedmetadata=function(){ dur=v.duration; URL.revokeObjectURL(u); if(!(dur>0)) dur=null;
      if(dur&&dur>MAXS+0.5) say('Видео длиннее 60 секунд ('+Math.round(dur)+' с). Обрежьте его и выберите снова.',true); else say('') };
    v.onerror=function(){ URL.revokeObjectURL(u); dur=null; say('Не получилось прочитать длительность видео. Попробуйте mp4.',true) };
    v.src=u;
  });
  /* экран «Заявка отправлена» вместо формы */
  function done(){
    var d=document.createElement('div'); d.className='vf-done'; d.setAttribute('role','status'); d.tabIndex=-1;
    d.innerHTML='<div class="vf-ok" aria-hidden="true">✓</div><div class="vf-title">Заявка отправлена!</div>'+
      '<p>Спасибо, что поделились своим клипом с Blip Guides. Мы получили его и посмотрим в ближайшее время. Если клип пройдёт отбор, он появится на сайте с вашим ником.</p>'+
      '<div class="vd-top"><button class="btn vf-again" type="button">Отправить ещё одно видео</button><a class="btn vd-send" href="/video/">Смотреть видео игроков</a></div>';
    f.hidden=true; f.parentNode.insertBefore(d,f); d.focus(); d.scrollIntoView({behavior:'smooth',block:'center'});
    d.querySelector('.vf-again').onclick=function(){ d.remove(); f.hidden=false; f.elements.nick.focus() };
  }
  function upload(url,file,ct){
    return new Promise(function(res,rej){
      var x=new XMLHttpRequest(); x.open('PUT',url); x.setRequestHeader('Content-Type',ct);
      bar.hidden=false; var sp=bar.querySelector('span');
      x.upload.onprogress=function(e){ if(e.lengthComputable) sp.style.width=Math.round(e.loaded/e.total*100)+'%' };
      x.onload=function(){ x.status>=200&&x.status<300?res():rej(new Error('upload '+x.status)) };
      x.onerror=function(){ rej(new Error('network')) }; x.send(file);
    });
  }
  f.addEventListener('submit',function(e){
    e.preventDefault(); say('');
    var E=f.elements, nick=E.nick.value.trim(), link=E.link.value.trim(), file=fi.files[0];
    if(nick.length<2) return say('Укажите ник (от 2 символов).',true);
    if(!file&&!link) return say('Прикрепите файл или вставьте ссылку.',true);
    if(file&&link) return say('Нужно что-то одно: файл или ссылка.',true);
    if(link&&!okLink(link)) return say('Подходят только ссылки на TikTok, Instagram Reels или YouTube Shorts.',true);
    if(file){
      if(!(TYPES.indexOf(file.type)>=0||EXT.test(file.name))) return say('Подходят только файлы mp4, mov или webm.',true);
      if(file.size>MAXB) return say('Файл больше 100 МБ.',true);
      if(dur==null) return say('Подождите: проверяем длительность видео.',true);
      if(dur>MAXS+0.5) return say('Видео длиннее 60 секунд.',true);
    }
    var ch=E.channel.value.trim(); if(ch&&!/^https?:\/\/\S+\.\S+/.test(ch)) return say('Ссылка на канал должна начинаться с https://',true);
    if(!E.rights.checked||!E.age18.checked) return say('Отметьте обе галочки.',true);
    var tok=window.turnstile&&tsId!=null?turnstile.getResponse(tsId):''; if(!tok) return say('Подтвердите, что вы не робот.',true);
    var ct=file?(file.type||({mov:'video/quicktime',webm:'video/webm'}[(file.name.split('.').pop()||'').toLowerCase()]||'video/mp4')):'';
    var body={nick:nick,link:link,rubric:E.rubric.value,desc:E.desc.value.trim(),channel:ch,rights:true,age18:true,token:tok,
      file:file?{name:file.name.slice(0,120),size:file.size,type:ct,duration:Math.round(dur*10)/10}:null};
    btn.disabled=true; btn.textContent='Отправляем…'; say(file?'Готовим загрузку…':'Отправляем заявку…');
    fetch('/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){return r.json().then(function(j){ if(!r.ok) throw new Error(j.error||'Ошибка'); return j })})
      .then(function(j){
        if(!file) return j;
        say('Загружаем видео…');
        return upload(j.upload,file,ct).then(function(){
          return fetch('/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({done:j.id,sig:j.sig})})
            .then(function(r){return r.json().then(function(k){ if(!r.ok) throw new Error(k.error||'Ошибка'); return k })});
        });
      })
      .then(function(){ f.reset(); dur=null; bar.hidden=true; say(''); done() })
      .catch(function(err){ say((err&&err.message&&!/^(upload|network)/.test(err.message))?err.message:'Не получилось отправить. Попробуйте ещё раз.',true) })
      .then(function(){ btn.disabled=false; btn.textContent='Отправить'; try{ turnstile.reset(tsId) }catch(e){} });
  });
})();
