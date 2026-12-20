// Options ASTREA : préférences locales et profils graphiques adaptatifs.
window.ASTREA = window.ASTREA || {};
ASTREA.Options = (function () {
  'use strict';
  const KEY='astrea.prototype.settings.v1';
  const DEFAULTS={quality:'high',shadows:true,cameraSensitivity:1,invertY:false,uiScale:1,showFps:false};
  let settings=Object.assign({},DEFAULTS),runtime={renderer:null,camera:null,scenery:null};
  function load(){
    try {
      const raw=localStorage.getItem(KEY);
      if(raw){
        const v=JSON.parse(raw);
        settings={
          quality:['low','medium','high'].includes(v.quality)?v.quality:DEFAULTS.quality,
          shadows:typeof v.shadows==='boolean'?v.shadows:DEFAULTS.shadows,
          cameraSensitivity:Number.isFinite(Number(v.cameraSensitivity))?Math.max(.5,Math.min(2,Number(v.cameraSensitivity))):DEFAULTS.cameraSensitivity,
          invertY:typeof v.invertY==='boolean'?v.invertY:DEFAULTS.invertY,
          uiScale:Number.isFinite(Number(v.uiScale))?Math.max(.85,Math.min(1.2,Number(v.uiScale))):DEFAULTS.uiScale,
          showFps:typeof v.showFps==='boolean'?v.showFps:DEFAULTS.showFps
        };
      }
    } catch(e) { settings=Object.assign({},DEFAULTS); console.warn('[ASTREA options] Préférences locales indisponibles',e); }
    return get();
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(settings));}catch(e){console.warn('[ASTREA options] Sauvegarde impossible',e);}}
  function get(){return Object.assign({},settings);}
  function pixelRatioCap(){
    const mobile=window.matchMedia('(pointer: coarse)').matches||window.innerWidth<700;
    if(settings.quality==='low')return mobile ? 0.8 : 1;
    if(settings.quality==='medium')return mobile?1:1.25;
    return mobile?1.2:1.5;
  }
  function apply(){
    if(runtime.renderer)runtime.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,pixelRatioCap()));
    if(runtime.scenery&&runtime.scenery.setShadows)runtime.scenery.setShadows(!!settings.shadows,settings.quality);
    document.documentElement.style.setProperty('--astrea-ui-scale',String(settings.uiScale));
    document.documentElement.style.fontSize=(16*settings.uiScale)+'px';
    document.body.classList.toggle('astrea-show-fps',!!settings.showFps);
    const fps=document.getElementById('astrea-fps');
    if(fps)fps.hidden=!settings.showFps;
  }
  function set(key,value){
    if(!(key in DEFAULTS))return false;
    if(key==='quality'&&!['low','medium','high'].includes(value))return false;
    if(key==='cameraSensitivity'){value=Number(value);if(!Number.isFinite(value))return false;value=Math.max(.5,Math.min(2,value));}
    if(key==='uiScale'){value=Number(value);if(!Number.isFinite(value))return false;value=Math.max(.85,Math.min(1.2,value));}
    if(key==='shadows'||key==='invertY'||key==='showFps')value=!!value;
    settings[key]=value;save();apply();return true;
  }
  function attach(services){runtime=Object.assign(runtime,services||{});apply();}
  function init(){
    load();
    const q=document.getElementById('opt-quality'),s=document.getElementById('opt-shadows'),c=document.getElementById('opt-camera'),y=document.getElementById('opt-invert-y'),u=document.getElementById('opt-ui-scale'),f=document.getElementById('opt-fps');
    q.value=settings.quality;s.checked=settings.shadows;c.value=String(settings.cameraSensitivity);y.checked=settings.invertY;u.value=String(settings.uiScale);f.checked=settings.showFps;
    q.addEventListener('change',function(){set('quality',q.value);});
    s.addEventListener('change',function(){set('shadows',s.checked);});
    c.addEventListener('input',function(){set('cameraSensitivity',c.value);});
    y.addEventListener('change',function(){set('invertY',y.checked);});
    u.addEventListener('change',function(){set('uiScale',u.value);});
    f.addEventListener('change',function(){set('showFps',f.checked);});
    document.getElementById('opt-reset').addEventListener('click',function(){settings=Object.assign({},DEFAULTS);save();initValues();apply();});
    function initValues(){q.value=settings.quality;s.checked=settings.shadows;c.value=String(settings.cameraSensitivity);y.checked=settings.invertY;u.value=String(settings.uiScale);f.checked=settings.showFps;}
    apply();
  }
  return {init:init,load:load,get:get,set:set,attach:attach,apply:apply,pixelRatioCap:pixelRatioCap};
})();
