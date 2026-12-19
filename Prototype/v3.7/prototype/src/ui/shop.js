// Boutique ASTREA : catalogue MMORPG, monnaie de jeu uniquement.
window.ASTREA = window.ASTREA || {};
ASTREA.Shop = (function () {
  'use strict';
  const KEY = 'astrea.prototype.economy.v1';
  const CATALOG = [
    // Construction et mobilier : seuls les modèles réellement présents sont annoncés en 3D.
    {id:'chest-oak',name:'Coffre en chêne',category:'Mobilier',type:'Rangement',price:120,model:'Interactive_Chest_A.glb',icon:'🧰',rarity:'Commun',description:'Un coffre robuste pour aménager votre demeure.'},
    {id:'door-oak',name:'Porte médiévale',category:'Construction',type:'Structure',price:180,model:'Interactive_Door_A.glb',icon:'🚪',rarity:'Commun',description:'Une porte en bois pour vos constructions.'},
    {id:'bridge-stone',name:'Pont de pierre',category:'Construction',type:'Structure',price:650,model:'Stone_Arch_Bridge_A.glb',icon:'🌉',rarity:'Rare',description:'Un ouvrage de pierre pour franchir les rivières.'},
    {id:'house-village',name:'Maison du village',category:'Construction',type:'Bâtiment',price:900,model:'Village_House_A.glb',icon:'🏠',rarity:'Rare',description:'Une maison médiévale issue des assets Blender.'},
    {id:'rock-set',name:'Rochers décoratifs',category:'Décoration',type:'Décor extérieur',price:90,model:'Weathered_Rock_A.glb',icon:'🪨',rarity:'Commun',description:'Un lot de rochers pour vos paysages.'},
    // Armes
    {id:'sword-iron',name:'Épée de fer',category:'Armes',type:'Épée',slot:'Main droite',price:260,icon:'⚔️',rarity:'Commun',description:'Une lame équilibrée pour les premiers combats.'},
    {id:'sword-steel',name:'Épée d’acier',category:'Armes',type:'Épée',slot:'Main droite',price:780,icon:'⚔️',rarity:'Rare',description:'Une épée fiable forgée dans un acier de qualité.'},
    {id:'greatsword',name:'Espadon du gardien',category:'Armes',type:'Espadon',slot:'Main droite',price:1450,icon:'🗡️',rarity:'Épique',description:'Une lourde lame à deux mains.'},
    {id:'battle-axe',name:'Hache de bataille',category:'Armes',type:'Hache',slot:'Main droite',price:520,icon:'🪓',rarity:'Commun',description:'Une hache de combat au tranchant redoutable.'},
    {id:'daggers',name:'Dagues jumelles',category:'Armes',type:'Dagues',slot:'Main droite',price:640,icon:'🔪',rarity:'Rare',description:'Deux dagues légères pour les attaques rapides.'},
    {id:'longbow',name:'Arc long',category:'Armes',type:'Arc',slot:'Main droite',price:590,icon:'🏹',rarity:'Commun',description:'Un arc puissant pour le combat à distance.'},
    {id:'crossbow',name:'Arbalète de chasse',category:'Armes',type:'Arbalète',slot:'Main droite',price:850,icon:'🎯',rarity:'Rare',description:'Une arbalète précise à rechargement manuel.'},
    {id:'staff-ash',name:'Bâton de frêne',category:'Armes',type:'Bâton magique',slot:'Main droite',price:700,icon:'🪄',rarity:'Rare',description:'Un catalyseur simple pour les sorts.'},
    {id:'wand-crystal',name:'Sceptre de cristal',category:'Armes',type:'Sceptre',slot:'Main droite',price:1550,icon:'✨',rarity:'Épique',description:'Un sceptre amplifiant la magie.'},
    {id:'shield-wood',name:'Bouclier en bois',category:'Armes',type:'Bouclier',slot:'Main gauche',price:210,icon:'🛡️',rarity:'Commun',description:'Une protection légère pour débuter.'},
    {id:'shield-steel',name:'Pavois d’acier',category:'Armes',type:'Bouclier',slot:'Main gauche',price:920,icon:'🛡️',rarity:'Rare',description:'Un grand bouclier conçu pour tenir une ligne.'},
    // Armures et vêtements
    {id:'helm-leather',name:'Capuche de cuir',category:'Armures',type:'Casque',slot:'Tête',price:180,icon:'🥷',rarity:'Commun',description:'Une capuche souple et discrète.'},
    {id:'helm-iron',name:'Heaume de fer',category:'Armures',type:'Casque',slot:'Tête',price:480,icon:'⛑️',rarity:'Commun',description:'Un heaume simple qui protège la tête.'},
    {id:'chest-leather',name:'Tunique renforcée',category:'Armures',type:'Torse',slot:'Torse',price:320,icon:'🥋',rarity:'Commun',description:'Une tunique renforcée de pièces de cuir.'},
    {id:'chest-chain',name:'Cotte de mailles',category:'Armures',type:'Torse',slot:'Torse',price:980,icon:'🦺',rarity:'Rare',description:'Une armure souple composée d’anneaux métalliques.'},
    {id:'chest-plate',name:'Plastron d’acier',category:'Armures',type:'Torse',slot:'Torse',price:1750,icon:'🛡️',rarity:'Épique',description:'Une protection lourde pour les combattants.'},
    {id:'legs-leather',name:'Jambières de cuir',category:'Armures',type:'Jambières',slot:'Jambes',price:240,icon:'👖',rarity:'Commun',description:'Des jambières souples pour voyager.'},
    {id:'legs-plate',name:'Grèves d’acier',category:'Armures',type:'Jambières',slot:'Jambes',price:760,icon:'🦿',rarity:'Rare',description:'Des protections métalliques pour les jambes.'},
    {id:'boots-travel',name:'Bottes de voyage',category:'Armures',type:'Bottes',slot:'Pieds',price:190,icon:'🥾',rarity:'Commun',description:'Des bottes solides pour les longues routes.'},
    {id:'gloves-guard',name:'Gantelets du garde',category:'Armures',type:'Gants',slot:'Mains',price:430,icon:'🧤',rarity:'Commun',description:'Des gants renforcés pour le combat.'},
    {id:'cape-blue',name:'Cape azur',category:'Armures',type:'Cape',slot:'Dos',price:680,icon:'🧣',rarity:'Rare',description:'Une cape bleue résistante aux intempéries.'},
    // Accessoires et bijoux
    {id:'ring-copper',name:'Anneau de cuivre',category:'Accessoires',type:'Bague',slot:'Accessoire',price:160,icon:'💍',rarity:'Commun',description:'Un anneau discret à porter au doigt.'},
    {id:'ring-sapphire',name:'Bague au saphir',category:'Accessoires',type:'Bague',slot:'Accessoire',price:1250,icon:'💎',rarity:'Épique',description:'Un bijou serti d’un saphir bleu.'},
    {id:'amulet-life',name:'Amulette de vitalité',category:'Accessoires',type:'Amulette',slot:'Accessoire',price:840,icon:'📿',rarity:'Rare',description:'Une amulette ancienne gravée de runes.'},
    {id:'earrings-silver',name:'Boucles d’argent',category:'Accessoires',type:'Bijou',slot:'Accessoire',price:390,icon:'✨',rarity:'Commun',description:'Des boucles d’oreilles finement travaillées.'},
    // Consommables
    {id:'potion-health-s',name:'Potion de vie',category:'Consommables',type:'Potion',price:45,icon:'🧪',rarity:'Commun',description:'Restaure une petite quantité de points de vie.'},
    {id:'potion-health-m',name:'Grande potion de vie',category:'Consommables',type:'Potion',price:120,icon:'🧪',rarity:'Rare',description:'Restaure une quantité importante de points de vie.'},
    {id:'potion-mana',name:'Potion de mana',category:'Consommables',type:'Potion',price:65,icon:'🔮',rarity:'Commun',description:'Restaure une partie de la réserve de mana.'},
    {id:'potion-stamina',name:'Potion d’endurance',category:'Consommables',type:'Potion',price:55,icon:'🍶',rarity:'Commun',description:'Restaure rapidement l’endurance.'},
    {id:'antidote',name:'Antidote',category:'Consommables',type:'Remède',price:75,icon:'💧',rarity:'Commun',description:'Neutralise les poisons ordinaires.'},
    {id:'bread',name:'Pain de campagne',category:'Consommables',type:'Nourriture',price:12,icon:'🍞',rarity:'Commun',description:'Une miche nourrissante pour la route.'},
    {id:'roast-meat',name:'Viande rôtie',category:'Consommables',type:'Nourriture',price:38,icon:'🍖',rarity:'Commun',description:'Un repas consistant préparé au feu.'},
    {id:'travel-ration',name:'Ration de voyage',category:'Consommables',type:'Nourriture',price:28,icon:'🥖',rarity:'Commun',description:'Des provisions faciles à transporter.'},
    // Matériaux d'artisanat
    {id:'wood-oak',name:'Bois de chêne',category:'Matériaux',type:'Bois',price:18,icon:'🪵',rarity:'Commun',description:'Bois solide utilisé en menuiserie et construction.'},
    {id:'stone-block',name:'Bloc de pierre',category:'Matériaux',type:'Pierre',price:24,icon:'🧱',rarity:'Commun',description:'Pierre taillée pour les bâtiments.'},
    {id:'iron-ore',name:'Minerai de fer',category:'Matériaux',type:'Minerai',price:32,icon:'⛏️',rarity:'Commun',description:'Minerai brut à fondre chez le forgeron.'},
    {id:'steel-ingot',name:'Lingot d’acier',category:'Matériaux',type:'Métal',price:110,icon:'🔩',rarity:'Rare',description:'Un lingot prêt pour la forge.'},
    {id:'leather-roll',name:'Peau tannée',category:'Matériaux',type:'Cuir',price:42,icon:'🟫',rarity:'Commun',description:'Cuir préparé pour les vêtements et armures.'},
    {id:'linen',name:'Étoffe de lin',category:'Matériaux',type:'Tissu',price:26,icon:'🧵',rarity:'Commun',description:'Tissu léger pour vêtements et bandages.'},
    {id:'herbs',name:'Herbes médicinales',category:'Matériaux',type:'Herbe',price:20,icon:'🌿',rarity:'Commun',description:'Plantes utilisées dans les préparations.'},
    {id:'crystal',name:'Cristal arcanique',category:'Matériaux',type:'Cristal',price:190,icon:'🔷',rarity:'Épique',description:'Un cristal chargé d’énergie magique.'},
    {id:'soul-shard',name:'Éclat d’âme',category:'Matériaux',type:'Composant magique',price:260,icon:'💠',rarity:'Légendaire',description:'Un fragment rare employé dans les rituels.'},
    // Outils
    {id:'pickaxe',name:'Pioche de mineur',category:'Outils',type:'Extraction',price:140,icon:'⛏️',rarity:'Commun',description:'Outil de base pour extraire les minerais.'},
    {id:'hatchet',name:'Hache de bûcheron',category:'Outils',type:'Récolte',price:130,icon:'🪓',rarity:'Commun',description:'Permet de couper le bois.'},
    {id:'fishing-rod',name:'Canne à pêche',category:'Outils',type:'Pêche',price:115,icon:'🎣',rarity:'Commun',description:'Une canne simple pour pêcher.'},
    {id:'smith-hammer',name:'Marteau de forgeron',category:'Outils',type:'Forge',price:220,icon:'🔨',rarity:'Commun',description:'Un marteau robuste pour travailler le métal.'},
    {id:'repair-kit',name:'Kit de réparation',category:'Outils',type:'Entretien',price:95,icon:'🧰',rarity:'Commun',description:'Un nécessaire pour entretenir son équipement.'},
    // Montures
    {id:'mount-horse',name:'Monture cheval',category:'Montures',type:'Monture terrestre',price:2400,icon:'🐎',rarity:'Rare',description:'Un cheval de voyage pour parcourir les routes.'},
    {id:'mount-wolf',name:'Monture loup',category:'Montures',type:'Monture terrestre',price:4200,icon:'🐺',rarity:'Épique',description:'Un compagnon rapide et endurant.'},
    {id:'mount-deer',name:'Monture cerf',category:'Montures',type:'Monture forestière',price:3600,icon:'🦌',rarity:'Épique',description:'Une monture élégante adaptée aux forêts.'},
    // Magie
    {id:'scroll-fire',name:'Parchemin : Flamme',category:'Magie',type:'Parchemin',price:340,icon:'📜',rarity:'Rare',description:'Un parchemin permettant d’apprendre un sort de feu.'},
    {id:'scroll-heal',name:'Parchemin : Soin',category:'Magie',type:'Parchemin',price:310,icon:'📜',rarity:'Rare',description:'Un parchemin contenant un sort de soin.'},
    {id:'rune-protection',name:'Rune de protection',category:'Magie',type:'Rune',price:560,icon:'🔯',rarity:'Épique',description:'Une rune gravée pour les enchantements défensifs.'},
    {id:'magic-dust',name:'Poussière magique',category:'Magie',type:'Composant',price:150,icon:'✨',rarity:'Rare',description:'Une poudre utilisée dans les enchantements.'},
    // Cosmétiques et décoration
    {id:'banner-royal',name:'Bannière royale',category:'Cosmétiques',type:'Bannière',price:520,icon:'🚩',rarity:'Rare',description:'Une bannière décorative pour afficher vos couleurs.'},
    {id:'dye-blue',name:'Teinture azur',category:'Cosmétiques',type:'Teinture',price:85,icon:'🎨',rarity:'Commun',description:'Une teinture pour personnaliser vos vêtements.'},
    {id:'pet-rabbit',name:'Compagnon lapin',category:'Cosmétiques',type:'Compagnon',price:1800,icon:'🐇',rarity:'Épique',description:'Un compagnon décoratif qui vous suit.'},
    {id:'lantern',name:'Lanterne ancienne',category:'Décoration',type:'Éclairage',price:150,icon:'🏮',rarity:'Commun',description:'Une lanterne pour éclairer votre demeure.'},
    {id:'table-oak',name:'Table en chêne',category:'Mobilier',type:'Meuble',price:240,icon:'🪑',rarity:'Commun',description:'Une table rustique pour votre intérieur.'},
    {id:'bed-simple',name:'Lit de voyage',category:'Mobilier',type:'Meuble',price:310,icon:'🛏️',rarity:'Commun',description:'Un lit simple pour aménager une chambre.'}
  ];
  const CATEGORIES = ['Tout','Armes','Armures','Accessoires','Consommables','Matériaux','Outils','Montures','Magie','Construction','Mobilier','Décoration','Cosmétiques'];
  const MAX_ITEMS = 200;
  let previewRequest = 0;
  let state = {gold:1200,items:[]}, selected = CATALOG[0], renderer=null, previewScene=null, previewCamera=null, previewModel=null, raf=0, last=0;
  function load() {
    try {
      const raw=localStorage.getItem(KEY);
      if(raw){const parsed=JSON.parse(raw);if(Number.isSafeInteger(parsed.gold)&&parsed.gold>=0&&Array.isArray(parsed.items)){
        state.gold=parsed.gold;state.items=[];
        parsed.items.forEach(function(x){const item=CATALOG.find(function(v){return v.id===x.id;});const total=state.items.reduce(function(n,v){return n+v.qty;},0);if(item&&Number.isSafeInteger(x.qty)&&x.qty>0&&total<MAX_ITEMS)state.items.push(Object.assign({},item,{qty:Math.min(x.qty,MAX_ITEMS-total)}));});
      }}
    }catch(e){console.warn('[ASTREA shop] Sauvegarde locale indisponible',e);}
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){console.warn('[ASTREA shop] Sauvegarde impossible',e);}}
  function catalog(){return CATALOG.map(function(x){return Object.assign({},x);});}
  function inventory(){return state.items.map(function(x){return Object.assign({},x);});}
  function balance(){return state.gold;}
  function count(id){return state.items.filter(function(x){return x.id===id;}).reduce(function(n,x){return n+x.qty;},0);}
  function buy(id){
    const item=CATALOG.find(function(x){return x.id===id;});
    if(!item)return{ok:false,reason:'Objet introuvable.'};
    if(state.items.reduce(function(n,x){return n+x.qty;},0)>=MAX_ITEMS)return{ok:false,reason:'Inventaire plein (200 objets maximum).'};
    if(state.gold<item.price)return{ok:false,reason:'Pas assez de pièces d’or.'};
    state.gold-=item.price;
    const owned=state.items.find(function(x){return x.id===id;});
    if(owned)owned.qty+=1;else state.items.push(Object.assign({},item,{qty:1}));
    save();render();if(ASTREA.Inventory)ASTREA.Inventory.refresh();
    return{ok:true,item:item,gold:state.gold};
  }
  function animatePreview(now){
    const modal=document.getElementById('modal-shop');
    if(!modal||!modal.classList.contains('active')){raf=0;return;}
    raf=requestAnimationFrame(animatePreview);
    const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
    if(previewModel)previewModel.rotation.y+=dt*.35;
    const canvas=document.getElementById('shop-preview');
    if(canvas&&renderer&&canvas.style.display!=='none'){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix();}renderer.render(previewScene,previewCamera);}
  }
  function renderPreview(item){
    selected=item;
    const title=document.getElementById('shop-preview-name'),desc=document.getElementById('shop-preview-desc');
    const canvas=document.getElementById('shop-preview'),placeholder=document.getElementById('shop-preview-placeholder');
    if(title)title.textContent=item.icon+' '+item.name;
    if(desc)desc.textContent=item.description;
    const meta=document.getElementById('shop-preview-meta');
    if(meta)meta.textContent=item.category+' · '+item.type+' · '+item.rarity+(item.slot?' · '+item.slot:'');
    if(!item.model){previewRequest++;if(previewModel&&previewScene)previewScene.remove(previewModel);previewModel=null;if(canvas)canvas.style.display='none';if(placeholder){placeholder.style.display='flex';placeholder.textContent=item.icon;}return;}
    if(canvas)canvas.style.display='block';if(placeholder)placeholder.style.display='none';
    if(!canvas||!window.THREE||!THREE.GLTFLoader)return;
    if(!renderer){
      renderer=new THREE.WebGLRenderer({canvas:canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputEncoding=THREE.sRGBEncoding;
      previewScene=new THREE.Scene();previewScene.add(new THREE.HemisphereLight(0xffffff,0x554477,1.8));
      const light=new THREE.DirectionalLight(0xffffff,2.1);light.position.set(3,5,4);previewScene.add(light);
      previewCamera=new THREE.PerspectiveCamera(35,1,.1,100);previewCamera.position.set(3,2.3,4);previewCamera.lookAt(0,.6,0);
      const floor=new THREE.Mesh(new THREE.CircleGeometry(1.8,48),new THREE.MeshStandardMaterial({color:0x27213a,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;previewScene.add(floor);
    }
    if(previewModel){previewScene.remove(previewModel);previewModel.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){m.dispose();});});previewModel=null;}
    const requestId=++previewRequest;
    new THREE.GLTFLoader().load('assets/models/blender/'+item.model,function(gltf){
      if(requestId!==previewRequest){gltf.scene.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){m.dispose();});});return;}
      previewModel=gltf.scene;const box=new THREE.Box3().setFromObject(previewModel),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z)||1;
      previewModel.scale.setScalar(2.3/max);previewModel.position.set(-center.x*previewModel.scale.x,-box.min.y*previewModel.scale.y,-center.z*previewModel.scale.z);previewScene.add(previewModel);
    },undefined,function(err){if(requestId===previewRequest&&desc)desc.textContent='Aperçu 3D Blender indisponible pour ce modèle.';console.warn('[ASTREA shop] Aperçu Blender indisponible',item.model,err);});
  }
  function render(){
    const grid=document.getElementById('shop-items');if(!grid)return;
    const category=document.getElementById('shop-category').value;
    const search=(document.getElementById('shop-search')?.value||'').trim().toLocaleLowerCase('fr');
    const filtered=CATALOG.filter(function(x){return(category==='Tout'||x.category===category)&&(!search||(x.name+' '+x.type+' '+x.description+' '+x.rarity).toLocaleLowerCase('fr').includes(search));});
    grid.innerHTML='';
    filtered.forEach(function(item){
      const b=document.createElement('button');b.type='button';b.className='shop-item'+(selected.id===item.id?' selected':'');b.dataset.rarity=item.rarity;
      const icon=document.createElement('span');icon.className='shop-item-icon';icon.textContent=item.icon;
      const n=document.createElement('strong');n.textContent=item.name;
      const p=document.createElement('span');p.textContent=item.price+' PO';
      const c=document.createElement('small');c.textContent=item.category+' · '+item.rarity+' · possédé : '+count(item.id);
      b.append(icon,n,p,c);b.addEventListener('click',function(){renderPreview(item);render();});grid.appendChild(b);
    });
    const empty=document.getElementById('shop-empty');if(empty)empty.style.display=filtered.length?'none':'block';
    const countLabel=document.getElementById('shop-count');if(countLabel)countLabel.textContent=filtered.length+' / '+CATALOG.length+' articles';
    document.getElementById('shop-gold').textContent=String(state.gold);
    document.getElementById('shop-owned').textContent=String(state.items.reduce(function(n,x){return n+x.qty;},0));
    const buyButton=document.getElementById('shop-buy');buyButton.disabled=!selected||state.gold<selected.price;buyButton.textContent=selected?'Acheter · '+selected.price+' PO':'Choisir un objet';
  }
  function init(){
    load();
    const category=document.getElementById('shop-category');category.innerHTML='';
    CATEGORIES.forEach(function(x){const o=document.createElement('option');o.value=x;o.textContent=x;category.appendChild(o);});
    category.addEventListener('change',render);
    document.getElementById('shop-search').addEventListener('input',render);
    document.getElementById('shop-buy').addEventListener('click',function(){if(!selected)return;const result=buy(selected.id);const msg=document.getElementById('shop-message');msg.textContent=result.ok?'Achat effectué : '+result.item.name+'.':result.reason;});
    renderPreview(selected);render();if(ASTREA.Inventory)ASTREA.Inventory.refresh();
  }
  function destroy(){if(raf)cancelAnimationFrame(raf);if(renderer){renderer.dispose();renderer=null;}}
  return{init:init,show:function(){renderPreview(selected);},catalog:catalog,inventory:inventory,balance:balance,buy:buy,destroy:destroy,addGold:function(amount){if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(state.gold+amount))throw new TypeError('Montant invalide');state.gold+=amount;save();render();}};
})();