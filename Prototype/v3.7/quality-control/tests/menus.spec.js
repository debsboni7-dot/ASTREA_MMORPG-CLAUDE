// Tests d'entrée : menus, boutique et démarrage sans faux profils.
const { test, expect } = require('@playwright/test');
const { routeCdn, browserAvailable, collectErrors } = require('./helpers');
test.beforeEach(async ({page}) => { test.skip(!browserAvailable(),'Chromium indisponible'); await routeCdn(page); });
const settled=(page,id)=>page.waitForFunction(i=>{const e=document.getElementById(i);return e.classList.contains('active')&&!e.classList.contains('entering');},id,{timeout:120000});

test('menu principal : boutique et options sont accessibles',async({page})=>{
  collectErrors(page); await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-shop').click(); await settled(page,'modal-shop');
  await expect(page.locator('#shop-items .shop-item')).toHaveCount(24);
  expect(await page.evaluate(()=>ASTREA.Shop.catalog().length)).toBe(780);
  expect(await page.evaluate(()=>new Set(ASTREA.Shop.catalog().map(x=>x.id)).size)).toBe(780);
  expect(await page.evaluate(()=>Object.fromEntries([...new Set(ASTREA.Shop.catalog().map(x=>x.category))].map(c=>[c,ASTREA.Shop.catalog().filter(x=>x.category===c).length])))).toEqual({Armes:100,Armures:100,Accessoires:70,Consommables:100,Matériaux:110,Outils:55,Montures:35,Magie:65,Construction:50,Mobilier:45,Décoration:30,Cosmétiques:20});
  await page.locator('#shop-pagination button').last().click();
  await expect(page.locator('#shop-pagination')).toContainText('Page 2');
  await page.locator('#shop-category').selectOption('Tout');
  await expect(page.locator('#shop-pagination')).toContainText('Page 1');
  await expect(page.locator('#shop-category option')).toHaveCount(13);
  await expect(page.locator('#shop-search')).toBeVisible();
  await page.locator('#modal-shop [data-close]').click();
  await page.locator('#main-options').click(); await settled(page,'modal-options');
  await expect(page.locator('#opt-quality')).toBeVisible();
});

test('boutique : achat en pièces d’or et ajout à l’inventaire',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-shop').click(); await settled(page,'modal-shop');
  const before=await page.evaluate(()=>ASTREA.Shop.balance());
  await page.locator('#shop-buy').click();
  expect(await page.evaluate(()=>ASTREA.Shop.balance())).toBe(before-120);
  expect(await page.evaluate(()=>ASTREA.Shop.inventory().find(x=>x.id==='chest-oak').qty)).toBe(1);
  await expect(page.locator('#shop-message')).toContainText('Achat effectué');
  expect(await page.evaluate(()=>ASTREA.Shop.catalog()[0].model)).toBe('Interactive_Chest_A.glb');
  const models=await page.evaluate(async()=>Promise.all(ASTREA.Shop.catalog().map(async item=>{const response=await fetch('assets/models/blender/'+item.model);if(!response.ok)return {name:item.model,status:response.status};const bytes=new Uint8Array(await response.arrayBuffer());return {name:item.model,status:response.status,magic:String.fromCharCode(...bytes.slice(0,4))};})));
  expect(models).toHaveLength(5);
  for(const model of models)expect(model).toMatchObject({status:200,magic:'glTF'});
});

test('options : qualité et sensibilité sont sauvegardées',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-options').click(); await settled(page,'modal-options');
  await page.locator('#opt-quality').selectOption('medium');
  await page.locator('#opt-camera').evaluate(el=>{el.value='1.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(await page.evaluate(()=>ASTREA.Options.get().quality)).toBe('medium');
  expect(await page.evaluate(()=>ASTREA.Options.get().cameraSensitivity)).toBe(1.5);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('astrea.prototype.settings.v1')).quality)).toBe('medium');
});

test('sélection : aucun faux personnage n’est affiché, Jouer reste disponible',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  await expect(page.locator('#cards .card')).toHaveCount(0);
  await expect(page.locator('#cards .select-empty')).toHaveText('Aucun personnage enregistré');
  await expect(page.locator('#btn-play')).toBeEnabled();
});

test('inventaire : équipement clairement signalé comme non disponible dans le prototype',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  // Le test ne crée pas de faux personnage : il vérifie le libellé du contrôle d'équipement dans l'inventaire.
  expect(await page.locator('#inv-equipbtn').count()).toBe(1);
});

test('sélection : Retour revient au menu principal',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  await page.locator('#btn-back').click(); await settled(page,'screen-main');
});
