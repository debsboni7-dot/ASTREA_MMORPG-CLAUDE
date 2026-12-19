// Boutique ASTREA : monnaie de jeu uniquement, catalogue lié aux vrais GLB Blender du dépôt.
window.ASTREA = window.ASTREA || {};
ASTREA.Shop = (function () {
  'use strict';
  const KEY = 'astrea.prototype.economy.v1';
  const CATALOG = [
    { id:'chest-oak', name:'Coffre en chêne', category:'Mobilier', price:120, model:'Interactive_Chest_A.glb', description:'Un coffre robuste pour aménager votre demeure.' },
    { id:'door-oak', name:'Porte médiévale', category:'Construction', price:180, model:'Interactive_Door_A.glb', description:'Une porte en bois pour vos constructions.' },
    { id:'bridge-stone', name:'Pont de pierre', category:'Construction', price:650, model:'Stone_Arch_Bridge_A.glb', description:'Un ouvrage de pierre pour franchir les rivières.' },
    { id:'house-village', name:'Maison du village', category:'Construction', price:900, model:'Village_House_A.glb', description:'Une maison médiévale issue des assets Blender.' },
    { id:'rock-set', name:'Rochers décoratifs', category:'Décoration', price:90, model:'Weathered_Rock_A.glb', description:'Un lot de rochers pour vos paysages.' }
  ];
  const CATEGORIES = ['Tout','Construction','Mobilier','Décoration'];
  const MAX_ITEMS = 200;
  let previewRequest = 0;
  let state = { gold: 1200, items: [] }, selected = CATALOG[0], renderer = null, previewScene = null, previewCamera = null, previewModel = null, raf = 0, last = 0;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Number.isSafeInteger(parsed.gold) && parsed.gold >= 0 && Array.isArray(parsed.items)) {
          state.gold = parsed.gold;
          state.items = [];
          parsed.items.forEach(function (x) {
            const item = CATALOG.find(function (v) { return v.id === x.id; });
            const total = state.items.reduce(function (n, v) { return n + v.qty; }, 0);
            if (item && Number.isSafeInteger(x.qty) && x.qty > 0 && total < MAX_ITEMS) state.items.push({ id:item.id, name:item.name, category:item.category, model:item.model, qty:Math.min(x.qty, MAX_ITEMS-total) });
          });
        }
      }
    } catch (e) { console.warn('[ASTREA shop] Sauvegarde locale indisponible', e); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('[ASTREA shop] Sauvegarde impossible', e); } }
  function catalog() { return CATALOG.map(function (x) { return Object.assign({}, x); }); }
  function inventory() { return state.items.map(function (x) { return Object.assign({}, x); }); }
  function balance() { return state.gold; }
  function count(id) { return state.items.filter(function (x) { return x.id === id; }).reduce(function (n,x) { return n + x.qty; },0); }
  function buy(id) {
    const item = CATALOG.find(function (x) { return x.id === id; });
    if (!item) return { ok:false, reason:'Objet introuvable.' };
    if (state.items.reduce(function(n,x){return n+x.qty;},0) >= MAX_ITEMS) return { ok:false, reason:'Inventaire plein (200 objets maximum).'};
    if (state.gold < item.price) return { ok:false, reason:'Pas assez de pièces d’or.' };
    state.gold -= item.price;
    const owned = state.items.find(function (x) { return x.id === id; });
    if (owned) owned.qty += 1;
    else state.items.push({ id:item.id, name:item.name, category:item.category, model:item.model, qty:1 });
    save(); render(); if (ASTREA.Inventory) ASTREA.Inventory.refresh();
    return { ok:true, item:item, gold:state.gold };
  }
  function animatePreview(now) {\n    const modal=document.getElementById('modal-shop');\n    if(!modal||!modal.classList.contains('active')){raf=0;return;}\n    raf=requestAnimationFrame(animatePreview);\n    const dt=last?Math.min(.05,(now-last)/1000):0;last=now;\n    if(previewModel)previewModel.rotation.y+=dt*.35;\n    const canvas=document.getElementById('shop-preview');\n    if(canvas&&renderer){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix();}renderer.render(previewScene,previewCamera);}\n  }\n  function renderPreview(item) {
    selected = item;
    const title = document.getElementById('shop-preview-name');
    const desc = document.getElementById('shop-preview-desc');
    const canvas = document.getElementById('shop-preview');
    if (title) title.textContent = item.name;
    if (desc) desc.textContent = item.description;
    if (!canvas || !window.THREE || !THREE.GLTFLoader) return;
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas:canvas, alpha:true, antialias:true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
      renderer.outputEncoding = THREE.sRGBEncoding;
      previewScene = new THREE.Scene();
      previewScene.add(new THREE.HemisphereLight(0xffffff,0x554477,1.8));
      const light = new THREE.DirectionalLight(0xffffff,2.1); light.position.set(3,5,4); previewScene.add(light);
      previewCamera = new THREE.PerspectiveCamera(35,1,0.1,100);
      previewCamera.position.set(3,2.3,4); previewCamera.lookAt(0,0.6,0);
      const floor = new THREE.Mesh(new THREE.CircleGeometry(1.8,48),new THREE.MeshStandardMaterial({color:0x27213a,roughness:0.9}));
      floor.rotation.x=-Math.PI/2; floor.position.y=-0.04; previewScene.add(floor);

        const dt=last?Math.min(.05,(now-last)/1000):0; last=now;
        if(previewModel) previewModel.rotation.y += dt*.35;
        const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
        if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio())) {
          renderer.setSize(w,h,false); previewCamera.aspect=w/h; previewCamera.updateProjectionMatrix();
        }
        renderer.render(previewScene,previewCamera);
      }
      raf=requestAnimationFrame(loop);
    }
    if (previewModel) {
      previewScene.remove(previewModel);
      previewModel.traverse(function(o){if(o.geometry)o.geometry.dispose();});
      previewModel=null;
    }
    new THREE.GLTFLoader().load('assets/models/blender/'+item.model,function(gltf){
      previewModel=gltf.scene;
      const box=new THREE.Box3().setFromObject(previewModel), size=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
      const max=Math.max(size.x,size.y,size.z)||1;
      previewModel.scale.setScalar(2.3/max);
      previewModel.position.set(-center.x*previewModel.scale.x,-box.min.y*previewModel.scale.y,-center.z*previewModel.scale.z);
      previewScene.add(previewModel);
    },undefined,function(err){if(requestId===previewRequest){const desc=document.getElementById('shop-preview-desc');if(desc)desc.textContent='Aperçu 3D indisponible. Le modèle Blender sera vérifié au chargement.';}console.warn('[ASTREA shop] Aperçu Blender indisponible',item.model,err);});
  }
  function render() {
    const grid=document.getElementById('shop-items'); if(!grid)return;
    const category=document.getElementById('shop-category').value;
    grid.innerHTML='';
    CATALOG.filter(function(x){return category==='Tout'||x.category===category;}).forEach(function(item){
      const b=document.createElement('button'); b.type='button'; b.className='shop-item'+(selected.id===item.id?' selected':'');
      const n=document.createElement('strong');n.textContent=item.name;
      const p=document.createElement('span');p.textContent=item.price+' pièces d’or';
      const c=document.createElement('small');c.textContent=item.category+' · possédé : '+count(item.id);
      b.append(n,p,c);b.addEventListener('click',function(){renderPreview(item);render();});
      grid.appendChild(b);
    });
    document.getElementById('shop-gold').textContent=String(state.gold);
    document.getElementById('shop-owned').textContent=String(state.items.reduce(function(n,x){return n+x.qty;},0));
    const buyButton=document.getElementById('shop-buy');
    buyButton.disabled=!selected||state.gold<selected.price;
    buyButton.textContent=selected?'Acheter · '+selected.price+' PO':'Choisir un objet';
  }
  function init() {
    load();
    const category=document.getElementById('shop-category');
    category.innerHTML='';
    CATEGORIES.forEach(function(x){const o=document.createElement('option');o.value=x;o.textContent=x;category.appendChild(o);});
    category.addEventListener('change',render);
    document.getElementById('shop-buy').addEventListener('click',function(){
      if(!selected)return;
      const result=buy(selected.id);
      const msg=document.getElementById('shop-message');
      msg.textContent=result.ok?'Achat effectué : '+result.item.name+'.':result.reason;
    });
    render();if(ASTREA.Inventory)ASTREA.Inventory.refresh();
  }
  function destroy() { if(raf)cancelAnimationFrame(raf); if(renderer){renderer.dispose();renderer=null;} }
  return {init:init, show:function(){renderPreview(selected);}, catalog:catalog, inventory:inventory, balance:balance, buy:buy, destroy:destroy, addGold:function(amount){if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(state.gold+amount))throw new TypeError('Montant invalide');state.gold+=amount;save();render();}};
})();
