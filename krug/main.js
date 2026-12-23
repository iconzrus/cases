(function(){
'use strict';
var doc=document.documentElement;
doc.classList.add('js');
var reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
var hasGsap=!!(window.gsap&&window.ScrollTrigger);

function $(id){return document.getElementById(id);}
function $$(sel,root){return Array.prototype.slice.call((root||document).querySelectorAll(sel));}
function nb(s){return String(s).replace(/(^|\s)([а-яё]{1,2}) /gi,'$1$2\u00a0');}
function applyNb(root){
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;
  while((n=w.nextNode())){
    var p=n.parentElement;
    if(!p||p.closest('script,style,noscript,template,svg'))continue;
    if(n.nodeValue&&/\s/.test(n.nodeValue))n.nodeValue=nb(n.nodeValue);
  }
}
function focusEl(el){
  if(!el)return;
  if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');
  try{el.focus({preventScroll:true});}catch(e){try{el.focus();}catch(e2){}}
}

var FORMATS={
  first:{name:'Первый круг',price:'3\u00a0300\u00a0₽'},
  duo:{name:'Вдвоём',price:'7\u00a0900\u00a0₽'},
  four:{name:'Четыре вечера',price:'11\u00a0900\u00a0₽'}
};
var SHAPES={
  vase:{name:'Ваза',cap:'Ваша ваза',vb:'0 0 170 300'},
  jug:{name:'Кувшин',cap:'Ваш кувшин',vb:'0 0 140 300'},
  bowl:{name:'Миска',cap:'Ваша миска',vb:'0 0 140 90'},
  bottle:{name:'Бутыль',cap:'Ваша бутыль',vb:'0 0 100 230'}
};
var GLAZES={
  cobalt:{name:'Кобальт',cap:'кобальт',color:'#1f45b8'},
  celadon:{name:'Селадон',cap:'селадон',color:'#8fb7a0'},
  milk:{name:'Молочная',cap:'молочная',color:'#f1ece0'},
  copper:{name:'Медная красная',cap:'медная красная',color:'#8e1f1c'}
};
var state={shape:'vase',glaze:'cobalt',format:'first'};

/* hero frames: accepted logic from motion/vase.html */
var hero=null;
function initHero(){
  if(reduced)return;
  var wrap=$('top'),cv=$('hero-canvas'),first=document.querySelector('.hero-first');
  if(!wrap||!cv)return;
  var ctx=cv.getContext('2d');
  var dir=wrap.getAttribute('data-frames')||'frames/';
  var N=parseInt(wrap.getAttribute('data-count'),10)||0;
  if(!ctx||!N)return;
  var FOCUS_D={x:1,y:0.45};
  var FOCUS_M={x:0.67,y:0.5};
  function photoTop(){
    var sc=wrap.querySelector('.hero-screen');
    var v=sc?parseFloat(getComputedStyle(sc).getPropertyValue('--photo-top')):NaN;
    if(!isFinite(v)||v<=0)v=vh/3;
    return Math.max(0,Math.min(v,vh-40));
  }
  var hdDir=wrap.getAttribute('data-hd')||'';
  var frames=[],loading=[],cur=0,target=0,shown=-1,dpr=1,vw=0,vh=0,firstHidden=false;
  function path(i){return dir+String(i).padStart(3,'0')+'.webp';}
  function nearest(i){
    if(frames[i])return i;
    for(var d=1;d<N;d++){
      if(i-d>=0&&frames[i-d])return i-d;
      if(i+d<N&&frames[i+d])return i+d;
    }
    return -1;
  }
  function geom(im){
    var mob=vw<768;
    var top=mob?photoTop():0;
    var box=mob?{x:0,y:top,w:vw,h:vh-top}:{x:0,y:0,w:vw,h:vh};
    var f=mob?FOCUS_M:FOCUS_D;
    var iw=im.naturalWidth,ih=im.naturalHeight;
    var sc=Math.max(box.w/iw,box.h/ih),sw=iw*sc,sh=ih*sc;
    var ox=box.x+box.w/2-f.x*sw,oy=box.y+box.h/2-f.y*sh;
    ox=Math.min(box.x,Math.max(box.x+box.w-sw,ox));
    oy=Math.min(box.y,Math.max(box.y+box.h-sh,oy));
    return {x:ox,y:oy,w:sw,h:sh};
  }
  function beginDraw(){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,vw,vh);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  }
  function paint(im,alpha){
    var g=geom(im),prev=ctx.globalAlpha;
    if(alpha!=null)ctx.globalAlpha=alpha;
    ctx.drawImage(im,g.x,g.y,g.w,g.h);
    ctx.globalAlpha=prev;
  }
  function hideFirst(){
    if(!firstHidden){firstHidden=true;if(first)first.style.display='none';}
  }
  function draw(i){
    i=Math.max(0,Math.min(N-1,i));
    var use=nearest(i);if(use<0)return;
    beginDraw();
    paint(frames[use],1);
    shown=i;cv.dataset.frame=String(i);
    hideFirst();
  }
  /* HD на остановке: лёгкие кадры и их загрузка не меняются */
  var hd={cache:{},order:[],failed:{},timer:null,stopIdx:-1,fade:null,idx:-1};
  if(hdDir)cv.dataset.hd='0';
  function hdNow(){return (window.performance&&window.performance.now)?window.performance.now():Date.now();}
  function hdCan(){
    if(!hdDir||vw<768)return false;
    if(!(vw*dpr>1280))return false;
    try{if(navigator.connection&&navigator.connection.saveData)return false;}catch(e){}
    return true;
  }
  function hdTouch(i){
    var o=hd.order,k=o.indexOf(i);
    if(k>=0)o.splice(k,1);
    o.push(i);
    while(o.length>3){var old=o.shift();delete hd.cache[old];}
  }
  function hdLoad(i,cb){
    if(hd.cache[i]){hdTouch(i);cb(hd.cache[i]);return;}
    if(hd.failed[i])return;
    var im=new Image(),done=false;
    function ok(){if(done)return;done=true;hd.cache[i]=im;hdTouch(i);cb(im);}
    function bad(){if(done)return;done=true;hd.failed[i]=1;}
    im.onerror=bad;
    im.src=hdDir+String(i).padStart(3,'0')+'.webp';
    if(im.decode)im.decode().then(ok,bad);else im.onload=ok;
  }
  function hdClear(want){
    if(hd.timer){clearTimeout(hd.timer);hd.timer=null;}
    hd.stopIdx=-1;
    var had=!!hd.fade||hd.idx>=0;
    hd.fade=null;hd.idx=-1;
    if(hdDir&&cv.dataset.hd!=='0')cv.dataset.hd='0';
    if(had){shown=-1;draw(want);}
  }
  function hdPaint(want,p){
    var f=hd.fade;if(!f)return;
    var a=p*p*(3-2*p);
    var use=nearest(want);
    beginDraw();
    if(use>=0)paint(frames[use],1);
    paint(f.im,a);
    shown=want;cv.dataset.frame=String(want);
    hideFirst();
    if(p>=1){hd.fade=null;cv.dataset.hd='1';}
  }
  function hdStop(want){
    if(hd.fade){hdPaint(want,Math.min(1,(hdNow()-hd.fade.t0)/180));return;}
    if(hd.idx===want)return;
    if(hd.timer&&hd.stopIdx===want)return;
    if(hd.timer){clearTimeout(hd.timer);hd.timer=null;}
    hd.stopIdx=want;
    hd.timer=setTimeout(function(){
      hd.timer=null;
      if(cur!==target||Math.round(cur)!==want)return;
      if(!hdCan()||nearest(want)<0)return;
      hdLoad(want,function(im){
        if(cur!==target||Math.round(cur)!==want)return;
        if(!hdCan()||nearest(want)<0)return;
        hdTouch(want);
        hd.idx=want;
        hd.fade={im:im,t0:hdNow()};
        hdPaint(want,0);
      });
    },140);
  }
  function resize(){
    dpr=Math.min(2,window.devicePixelRatio||1);
    vw=window.innerWidth;vh=window.innerHeight;
    cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);
    shown=-1;draw(Math.round(cur));
    if(hdDir){
      if(hd.timer){clearTimeout(hd.timer);hd.timer=null;}
      hd.stopIdx=-1;hd.fade=null;hd.idx=-1;
      if(cv.dataset.hd!=='0')cv.dataset.hd='0';
      if(cur===target&&nearest(Math.round(cur))>=0)hdStop(Math.round(cur));
    }
  }
  function calc(){
    var total=wrap.offsetHeight-window.innerHeight;
    var top=wrap.getBoundingClientRect().top;
    var p=total>0?Math.min(1,Math.max(0,-top/total)):0;
    target=p*(N-1);
  }
  function tick(){
    calc();
    cur+=(target-cur)*0.12;
    if(Math.abs(target-cur)<0.01)cur=target;
    var want=Math.round(cur);
    var stopped=(cur===target);
    if(!hdDir){
      if(want!==shown)draw(want);
      return;
    }
    if(!stopped){
      if(hd.timer||hd.fade||hd.idx>=0)hdClear(want);
      if(want!==shown)draw(want);
      if(cv.dataset.hd!=='0')cv.dataset.hd='0';
      return;
    }
    if(want!==shown){
      if(hd.fade||hd.idx>=0){hd.fade=null;hd.idx=-1;cv.dataset.hd='0';}
      draw(want);
    }
    if(hd.fade){hdPaint(want,Math.min(1,(hdNow()-hd.fade.t0)/180));return;}
    if(hd.idx!==want&&nearest(want)>=0)hdStop(want);
  }
  function start(){
    resize();
    var f0=new Image();
    f0.onload=function(){frames[0]=f0;if(shown!==0)draw(0);};
    f0.src=path(0);
    var q=1,act=0;
    function pump(){
      while(act<3&&q<N){
        var i=q++;act++;loading[i]=1;
        (function(idx){
          var im=new Image();
          im.onload=function(){frames[idx]=im;act--;if(idx===Math.round(cur)&&shown!==idx)draw(idx);pump();};
          im.onerror=function(){loading[idx]=0;act--;pump();};
          im.src=path(idx);
        })(i);
      }
    }
    pump();
    window.addEventListener('resize',resize);
    if(window.gsap&&window.gsap.ticker){window.gsap.ticker.add(tick);}
    else{(function loop(){tick();window.requestAnimationFrame(loop);})();}
  }
  start();
  hero={resize:resize};
}
/* anchors, menu */
var lenis=null;
function smoothTo(el,cb){
  if(lenis){lenis.scrollTo(el,{duration:1.1,onComplete:cb});}
  else{
    try{el.scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});}catch(e){el.scrollIntoView();}
    if(reduced)cb();else setTimeout(cb,420);
  }
}
function goTo(id,focus){
  var el=document.getElementById(id);
  if(!el)return;
  var h=el.querySelector('h1,h2')||el;
  smoothTo(el,function(){if(focus!==false)focusEl(h);});
}
function initAnchors(){
  document.addEventListener('click',function(e){
    var t=e.target;
    if(!t||!t.closest)return;
    var a=t.closest('a[href^="#"]');
    if(a){
      var id=a.getAttribute('href').slice(1);
      if(!id||!document.getElementById(id))return;
      e.preventDefault();
      if(a.getAttribute('data-gift'))setWho('gift');
      closeMenu(false);
      goTo(id,true);
      if(history.replaceState)history.replaceState(null,'','#'+id);
      return;
    }
    var g=t.closest('[data-go]');
    if(g){
      e.preventDefault();
      var gid=g.getAttribute('data-go').slice(1);
      goTo(gid,true);
    }
  });
}
var menuBtn=$('menu-btn'),menuPanel=$('menu-panel'),menuClose=$('menu-close');
function openMenu(){
  if(!menuPanel)return;
  menuPanel.hidden=false;
  menuBtn.setAttribute('aria-expanded','true');
  var f=menuPanel.querySelector('a');
  if(f)f.focus();
}
function closeMenu(refocus){
  if(!menuPanel||menuPanel.hidden)return;
  menuPanel.hidden=true;
  menuBtn.setAttribute('aria-expanded','false');
  if(refocus!==false)menuBtn.focus();
}
function initMenu(){
  if(!menuBtn||!menuPanel)return;
  menuBtn.addEventListener('click',openMenu);
  if(menuClose)menuClose.addEventListener('click',function(){closeMenu(true);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeMenu(true);});
}

/* kiln scene */
var kilnProgress=0,curStage=-1,isOpen=false;
function kilnApply(p){
  var stick=$('kiln-stick'),copy=stick?stick.querySelector('.kiln-copy'):null;
  if(!stick)return;
  p=Math.max(0,Math.min(1,p));
  kilnProgress=p;
  var st=p<0.25?0:p<0.55?1:p<0.80?2:3;
  if(st!==curStage){
    curStage=st;
    var stages=$$('.kstage',stick);
    for(var i=0;i<stages.length;i++){
      if(i===st)stages[i].removeAttribute('hidden');else stages[i].setAttribute('hidden','');
    }
  }
  var k=Math.max(0,Math.min(1,(p-0.80)/0.12));
  var f=k*k*k;
  var dl=stick.querySelector('.door-l'),dr=stick.querySelector('.door-r');
  var gone=f>=1;
  if(dl){dl.style.transform='translateX(calc('+(-100*f).toFixed(3)+'% - '+(2*f).toFixed(2)+'px))';dl.style.visibility=gone?'hidden':'';}
  if(dr){dr.style.transform='translateX(calc('+(100*f).toFixed(3)+'% + '+(2*f).toFixed(2)+'px))';dr.style.visibility=gone?'hidden':'';}
  var w=window.innerWidth||1;
  var edge=0.5*w*(1-f);
  var left=copy?copy.getBoundingClientRect().left-stick.getBoundingClientRect().left:0;
  var open=edge<=left;
  if(open!==isOpen){isOpen=open;stick.classList.toggle('is-open',open);}
  if(kilnInst&&kilnInst.setStage){try{kilnInst.setStage(p);}catch(e){}}
}
function initKilnMarkup(){
  if(reduced)return;
  var stages=$$('.kstage',$('kiln'));
  for(var i=1;i<stages.length;i++)stages[i].setAttribute('hidden','');
  kilnApply(0);
}
var kilnST=null;
function kilnScroll(){
  if(!hasGsap||kilnST)return;
  kilnST=window.ScrollTrigger.create({
    trigger:'#kiln',start:'top top',end:'bottom bottom',
    onUpdate:function(self){kilnApply(self.progress);},
    onRefresh:function(self){kilnApply(self.progress);}
  });
  kilnApply(kilnST.progress);
}

/* hours silhouettes grow once */
function initHours(){
  if(!hasGsap||reduced)return;
  var sils=$$('.hours-grid .sil');
  if(!sils.length)return;
  window.gsap.set(sils,{scaleY:0,transformOrigin:'50% 100%'});
  window.ScrollTrigger.create({
    trigger:'#hours .hours-grid',start:'top 70%',once:true,
    onEnter:function(){window.gsap.to(sils,{scaleY:1,duration:0.4,stagger:0.06,ease:'power2.out'});}
  });
}

function initStack(){
  if(!hasGsap)return;
  var gsap=window.gsap;
  gsap.registerPlugin(window.ScrollTrigger);
  var mm=gsap.matchMedia();
  mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)',function(){
    if(window.Lenis){
      lenis=new window.Lenis({lerp:0.25,wheelMultiplier:1,touchMultiplier:1,smoothWheel:true});
      lenis.on('scroll',window.ScrollTrigger.update);
      gsap.ticker.add(function(t){lenis.raf(t*1000);});
      gsap.ticker.lagSmoothing(0);
    }
    initHours();
    kilnScroll();
    return function(){
      if(kilnST){kilnST.kill();kilnST=null;}
      if(lenis){lenis.destroy();lenis=null;}
    };
  });
  mm.add('(max-width: 767px) and (prefers-reduced-motion: no-preference)',function(){
    initHours();
    kilnScroll();
    return function(){if(kilnST){kilnST.kill();kilnST=null;}};
  });
  mm.add('(prefers-reduced-motion: reduce)',function(){
    return function(){};
  });
  var refreshAll=function(){try{window.ScrollTrigger.refresh();}catch(e){}resizeVases();};
  if(document.fonts&&document.fonts.ready){
    document.fonts.ready.then(refreshAll);
  }
  window.addEventListener('load',refreshAll);
}
/* vase3d integration */
var modPromise=null,vaseMod=null,lastShape=null;
var sculptInst=null,kilnInst=null,sculptTried=false,kilnTried=false,snapWanted=false,snapTimer=null;
var sculptActive=false,kilnActive=false,firstTouch=false;
var TEXT_A='Потяните стенку вазы в сторону. Глина поддаётся сразу.';
var TEXT_B='Так и на занятии: форму выбираете вы, мастер страхует.';

function loadVaseMod(){
  if(!modPromise){
    modPromise=import('./vase3d.js').then(function(m){return m;}).catch(function(){return null;});
  }
  return modPromise;
}
function onFirstTouch(){
  if(firstTouch)return;
  firstTouch=true;
  var t=$('sculpt-text');
  if(t)t.textContent=nb(TEXT_B);
}
function setSilhouettes(key){
  var s=SHAPES[key];if(!s)return;
  ['sculpt-sil','kiln-sil','booking-sil'].forEach(function(id){
    var el=$(id);if(!el)return;
    el.setAttribute('viewBox',s.vb);
    var u=el.querySelector('use');
    if(u)u.setAttribute('href','#sh-'+key);
  });
}
function presetShape(){
  if(vaseMod&&vaseMod.PRESETS&&vaseMod.PRESETS[state.shape])return vaseMod.PRESETS[state.shape];
  return lastShape||null;
}
function resizeVases(){
  if(sculptInst&&sculptInst.resize){try{sculptInst.resize();}catch(e){}}
  if(kilnInst&&kilnInst.resize){try{kilnInst.resize();}catch(e){}}
}
function ensureSculpt(){
  if(sculptTried)return;sculptTried=true;
  loadVaseMod().then(function(m){
    if(!m||!m.createVase){return;}
    vaseMod=m;
    var shape=lastShape||presetShape();
    var inst;
    try{inst=m.createVase($('sculpt-canvas'),{mode:'sculpt',shape:shape,reduced:reduced});}catch(e){inst=null;}
    if(!inst||inst.ok===false){vaseMod=m;return;}
    sculptInst=inst;lastShape=shape||lastShape;
    $('sculpt-stage').classList.add('has3d');
    try{inst.resize();inst.render();}catch(e){}
    if(inst.onChange)inst.onChange(function(){
      var sh=inst.getShape();
      lastShape=sh;
      if(kilnInst&&kilnInst.setShape){try{kilnInst.setShape(sh,60);}catch(e){}}
      scheduleSnapshot(300);
    });
    if(inst.onFirstTouch)inst.onFirstTouch(onFirstTouch);
    try{inst.setActive(sculptActive);inst.render();}catch(e){}
  });
}
function ensureKiln(){
  if(kilnTried)return;kilnTried=true;
  loadVaseMod().then(function(m){
    if(!m||!m.createVase){return;}
    vaseMod=m;
    var shape=lastShape||presetShape();
    var inst;
    try{inst=m.createVase($('kiln-canvas'),{mode:'kiln',shape:shape,reduced:reduced});}catch(e){inst=null;}
    if(!inst||inst.ok===false){vaseMod=m;return;}
    kilnInst=inst;lastShape=shape||lastShape;
    $('kiln-stage').classList.add('has3d');
    try{inst.resize();}catch(e){}
    try{
      inst.setGlaze(state.glaze);
      inst.setStage(reduced?1:kilnProgress);
      inst.setActive(kilnActive);
      inst.render();
    }catch(e){}
    takeSnapshot();
  });
}
function scheduleSnapshot(delay){
  snapWanted=true;
  if(snapTimer)clearTimeout(snapTimer);
  snapTimer=setTimeout(function(){
    snapTimer=null;
    if(!snapWanted)return;
    if(!kilnInst){ensureKiln();return;}
    takeSnapshot();
  },delay||300);
}
function takeSnapshot(){
  snapWanted=false;
  if(!kilnInst||!kilnInst.snapshot)return;
  var prev=reduced?1:kilnProgress;
  var url=null;
  try{
    kilnInst.setStage(1);
    kilnInst.render();
    url=kilnInst.snapshot(900,1100);
  }catch(e){url=null;}
  try{kilnInst.setStage(prev);kilnInst.render();}catch(e){}
  if(!url)return;
  var img=$('booking-photo'),sil=$('booking-sil');
  if(!img)return;
  trimSnapshot(url,function(cu){
    if(!cu)return;
    img.onload=function(){img.hidden=false;if(sil)sil.setAttribute('hidden','');};
    img.src=cu;
  });
}
function trimSnapshot(url,cb){
  var im=new Image();
  im.onerror=function(){cb(url);};
  im.onload=function(){
    try{
      var c=document.createElement('canvas');
      c.width=im.naturalWidth||1;c.height=im.naturalHeight||1;
      var x=c.getContext('2d');
      x.drawImage(im,0,0);
      var d=x.getImageData(0,0,c.width,c.height).data;
      var top=c.height,bot=-1,left=c.width,right=-1;
      for(var y=0;y<c.height;y++)for(var xx=0;xx<c.width;xx++){
        if(d[(y*c.width+xx)*4+3]>16){
          if(y<top)top=y;if(y>bot)bot=y;
          if(xx<left)left=xx;if(xx>right)right=xx;
        }
      }
      if(bot<0||right<0){cb(url);return;}
      var pad=2;
      left=Math.max(0,left-pad);top=Math.max(0,top-pad);
      right=Math.min(c.width-1,right+pad);bot=Math.min(c.height-1,bot+pad);
      var w=right-left+1,h=bot-top+1;
      var o=document.createElement('canvas');
      o.width=w;o.height=h;
      o.getContext('2d').drawImage(c,left,top,w,h,0,0,w,h);
      cb(o.toDataURL('image/png'));
    }catch(e){cb(url);}
  };
  im.src=url;
}
function updateCap(){
  var cap=$('vase-cap');
  if(!cap)return;
  var s=SHAPES[state.shape]||SHAPES.vase;
  var g=GLAZES[state.glaze]||GLAZES.cobalt;
  cap.textContent=nb(s.cap+', глазурь '+g.cap);
}
function setGlaze(key){
  if(!GLAZES[key])return;
  state.glaze=key;
  var k=$('kiln'),b=$('booking');
  if(k)k.style.setProperty('--glaze',GLAZES[key].color);
  if(b)b.style.setProperty('--glaze',GLAZES[key].color);
  $$('.glaze').forEach(function(b2){b2.setAttribute('aria-pressed',b2.getAttribute('data-glaze')===key?'true':'false');});
  updateCap();
  if(kilnInst&&kilnInst.setGlaze){try{kilnInst.setGlaze(key);}catch(e){}}
  scheduleSnapshot(380);
}
function setShape(key){
  if(!SHAPES[key])return;
  state.shape=key;
  $$('.shape[data-shape]').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-shape')===key?'true':'false');});
  updateCap();
  var sh=(vaseMod&&vaseMod.PRESETS&&vaseMod.PRESETS[key])||null;
  if(sh){
    lastShape=sh;
    if(sculptInst&&sculptInst.setShape){try{sculptInst.setShape(sh,450);}catch(e){}}
    if(kilnInst&&kilnInst.setShape){try{kilnInst.setShape(sh,450);}catch(e){}}
    scheduleSnapshot(650);
  }else{
    setSilhouettes(key);
  }
}
function nearWatch(el,cb){
  if(!el)return;
  if(!('IntersectionObserver' in window)){cb();return;}
  var io=new IntersectionObserver(function(es){
    for(var i=0;i<es.length;i++){if(es[i].isIntersecting){io.disconnect();cb();return;}}
  },{rootMargin:'150% 0px 150% 0px'});
  io.observe(el);
}
function activeWatch(el,set){
  if(!el||!('IntersectionObserver' in window))return;
  var io=new IntersectionObserver(function(es){
    var on=!!es[0].isIntersecting;
    set(on);
  },{threshold:0.01});
  io.observe(el);
}
function initVase(){
  var sculpt=$('sculpt'),kiln=$('kiln'),booking=$('booking');
  nearWatch(sculpt,ensureSculpt);
  nearWatch(kiln,ensureKiln);
  nearWatch(booking,function(){if(!kilnInst)ensureKiln();});
  activeWatch($('sculpt-stage'),function(on){
    sculptActive=on;
    if(sculptInst&&sculptInst.setActive){try{sculptInst.setActive(on);}catch(e){}}
    if(on&&sculptInst&&sculptInst.resize){try{sculptInst.resize();}catch(e){}}
  });
  activeWatch($('kiln-stick'),function(on){
    kilnActive=on;
    if(kilnInst&&kilnInst.setActive){try{kilnInst.setActive(on);}catch(e){}}
    if(on&&kilnInst&&kilnInst.resize){try{kilnInst.resize();}catch(e){}}
  });
  var st=$('sculpt-stage');
  if(st&&!reduced&&!('IntersectionObserver' in window))sculptActive=true;
  window.addEventListener('resize',resizeVases);
  if('ResizeObserver' in window){
    var mkRO=function(canvasId,getInst){
      var ro=new ResizeObserver(function(){
        var c=$(canvasId),inst=getInst();
        if(!c||!inst||!inst.resize)return;
        if(!c.clientWidth||!c.clientHeight)return;
        try{inst.resize();}catch(e){}
      });
      var cv=$(canvasId);
      if(cv)ro.observe(cv);
    };
    mkRO('sculpt-canvas',function(){return sculptInst;});
    mkRO('kiln-canvas',function(){return kilnInst;});
  }
  $$('.shape[data-shape]').forEach(function(b){
    b.addEventListener('click',function(){
      if(!firstTouch)onFirstTouch();
      setShape(b.getAttribute('data-shape'));
    });
  });
  var reset=$('sculpt-reset');
  if(reset)reset.addEventListener('click',function(){onFirstTouch();setShape('vase');});
  $$('.glaze').forEach(function(b){
    b.addEventListener('click',function(){setGlaze(b.getAttribute('data-glaze'));});
  });
}

/* booking form */
var WEEK=['вс','пн','вт','ср','чт','пт','сб'];
var MONTH=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function buildDays(){
  var box=$('days');if(!box)return;
  var d=new Date();d.setHours(0,0,0,0);
  var count=0,guard=0;
  while(count<10&&guard<70){
    d.setDate(d.getDate()+1);guard++;
    if(d.getDay()===1)continue;
    var iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    var label=WEEK[d.getDay()]+', '+d.getDate()+' '+MONTH[d.getMonth()];
    var lab=document.createElement('label');lab.className='day';
    var inp=document.createElement('input');inp.className='sr';inp.type='radio';inp.name='day';inp.value=iso;
    inp.setAttribute('data-label',label);
    var sp=document.createElement('span');sp.textContent=nb(label);
    lab.appendChild(inp);lab.appendChild(sp);box.appendChild(lab);
    count++;
  }
}
function setWho(val){
  var form=$('booking-form');if(!form)return;
  var r=form.querySelector('input[name="who"][value="'+val+'"]');
  if(r&&!r.checked){r.checked=true;syncWho();}
}
function syncWho(){
  var form=$('booking-form');if(!form)return;
  var r=form.querySelector('input[name="who"]:checked');
  var gift=!!r&&r.value==='gift';
  var cf=$('cert-field');if(cf)cf.hidden=!gift;
}
function markInput(el,ok,errId){
  if(!el)return;
  if(ok){el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');}
  else{el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby',errId);}
}
function focusRadio(inp){
  if(!inp)return;
  var lab=inp.closest('label');
  if(lab){lab.classList.add('force-ring');inp.addEventListener('blur',function h(){lab.classList.remove('force-ring');inp.removeEventListener('blur',h);});}
  try{inp.focus({preventScroll:false});}catch(e){inp.focus();}
}
function initForm(){
  var form=$('booking-form'),result=$('booking-result');
  if(!form)return;
  buildDays();
  $$('.price-row').forEach(function(b){
    b.addEventListener('click',function(){
      var f=b.getAttribute('data-format');
      var r=form.querySelector('input[name="format"][value="'+f+'"]');
      if(r){r.checked=true;state.format=f;}
      goTo('booking',true);
    });
  });
  $$('input[name="who"]',form).forEach(function(r){r.addEventListener('change',syncWho);});
  syncWho();
  form.addEventListener('submit',function(ev){
    ev.preventDefault();
    var name=$('f-name'),contact=$('f-contact');
    var dayR=form.querySelector('input[name="day"]:checked');
    var timeR=form.querySelector('input[name="time"]:checked');
    var okDay=!!dayR,okTime=!!timeR;
    var okName=name.value.trim().length>0,okContact=contact.value.trim().length>0;
    function show(id,on){var e=$(id);if(!e)return;if(on)e.removeAttribute('hidden');else e.setAttribute('hidden','');}
    show('err-day',!okDay);show('err-time',!okTime);show('err-name',!okName);show('err-contact',!okContact);
    var fsDay=$('fs-day'),fsTime=$('fs-time');
    if(okDay){fsDay.removeAttribute('aria-describedby');fsDay.removeAttribute('aria-invalid');}
    else{fsDay.setAttribute('aria-describedby','err-day');fsDay.setAttribute('aria-invalid','true');}
    if(okTime){fsTime.removeAttribute('aria-describedby');fsTime.removeAttribute('aria-invalid');}
    else{fsTime.setAttribute('aria-describedby','err-time');fsTime.setAttribute('aria-invalid','true');}
    markInput(name,okName,'err-name');markInput(contact,okContact,'err-contact');
    var first=null;
    if(!okDay)first=first||form.querySelector('input[name="day"]');
    if(!okTime)first=first||form.querySelector('input[name="time"]');
    if(!okName)first=first||name;
    if(!okContact)first=first||contact;
    if(first){if(first.type==='radio')focusRadio(first);else try{first.focus();}catch(e){}return;}
    submitOk(form,result,dayR,timeR);
  });
  var again=$('again');
  if(again)again.addEventListener('click',function(){
    if(result)result.hidden=true;
    form.hidden=false;
    var r=form.querySelector('input[name="who"]');
    if(r)focusRadio(r);
  });
}
function submitOk(form,result,dayR,timeR){
  var name=$('f-name').value.trim();
  var contact=$('f-contact').value.trim();
  var fmt=FORMATS[form.querySelector('input[name="format"]:checked')?form.querySelector('input[name="format"]:checked').value:'first']||FORMATS.first;
  var timeVal=timeR.value;
  var dayLabel=dayR.getAttribute('data-label')||'';
  var lines=[
    ['Имя',name],
    ['Контакт',contact],
    ['Формат',fmt.name],
    ['Цена',fmt.price],
    ['День и время',dayLabel+', '+timeVal],
    ['Форма вазы',SHAPES[state.shape]?SHAPES[state.shape].name:'Ваза'],
    ['Глазурь',GLAZES[state.glaze]?GLAZES[state.glaze].name:'Кобальт']
  ];
  var who=form.querySelector('input[name="who"]:checked');
  if(who&&who.value==='gift'){
    var cert=$('f-cert')?$('f-cert').value.trim():'';
    lines.push(['Кому','в подарок'+(cert?', сертификат на имя '+cert:'')]);
  }
  var box=$('result-lines');
  if(box){
    box.textContent='';
    lines.forEach(function(pair){
      var p=document.createElement('p');
      p.textContent=nb(pair[0]+': '+pair[1]);
      box.appendChild(p);
    });
  }
  form.hidden=true;
  if(result)result.hidden=false;
  if(result)focusEl(result.querySelector('h3'));
}

function init(){
  applyNb(document.body);
  initMenu();
  initAnchors();
  initForm();
  setSilhouettes(state.shape);
  updateCap();
  if(reduced){var k=$('kiln');if(k)k.style.setProperty('--glaze',GLAZES[state.glaze].color);}
  var b=$('booking');if(b)b.style.setProperty('--glaze',GLAZES[state.glaze].color);
  if(!reduced)initKilnMarkup();
  initVase();
  initHero();
  initStack();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();


})();
