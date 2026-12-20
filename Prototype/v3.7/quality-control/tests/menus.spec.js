// Tests d'entrée : menus, boutique et démarrage sans faux profils.
const { test, expect } = require('@playwright/test');
const { routeCdn, browserAvailable, collectErrors } = require('./helpers');
test.beforeEach(async ({page}) => { test.skip(!browserAvailable(),'Chromium indisponible'); await routeCdn(page); });
const settled=(page,id)=>page.waitForFunction(i=>{const e=document.getElementById(i);return e.classList.contains('active')&&!e.classList.contains('entering')&&!ASTREA.Screens.isBusy();},id,{timeout:120000});

test('menu principal : boutique et options sont accessibles',async({page})=>{
  collectErrors(page); await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-shop').click(); await settled(page,'modal-shop');
  expect(await page.evaluate(()=>ASTREA.Shop.previewRunning())).toBe(true);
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
  const models=await page.evaluate(async()=>Promise.all([...new Set(ASTREA.Shop.catalog().map(item=>item.model).filter(Boolean))].map(async name=>{const response=await fetch('assets/models/blender/'+name);if(!response.ok)return {name,status:response.status};const bytes=new Uint8Array(await response.arrayBuffer());return {name,status:response.status,magic:String.fromCharCode(...bytes.slice(0,4))};})));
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
  await expect(page.locator('#cards .select-empty')).toContainText('Aucun personnage enregistré');
  await expect(page.locator('#btn-play')).toBeEnabled();
});

test('inventaire : équipement clairement signalé comme non disponible dans le prototype',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await expect(page.locator('#inv-equipbtn')).toBeDisabled();
  await expect(page.locator('#inv-equipbtn')).toHaveText('Équipement indisponible');
});

test('sélection : Retour revient au menu principal',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  await page.locator('#btn-back').click(); await settled(page,'screen-main');
});


test('création : un profil masculin ou féminin est sauvegardé et ajouté à la sélection',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  await expect(page.locator('#btn-create')).toBeEnabled();
  await page.locator('#btn-create').click();
  await settled(page,'modal-character-editor');
  await page.locator('#editor-name').fill('Lyria');
  await page.locator('[data-editor-gender="female"]').click();
  await page.locator('#editor-race').selectOption('elf');
  await page.locator('#editor-save').click();
  await page.waitForFunction(()=>!document.getElementById('modal-character-editor').classList.contains('active'));
  await expect(page.locator('#cards .card')).toHaveCount(1);
  await expect(page.locator('#cards .card')).toContainText('Lyria');
  const profile=await page.evaluate(()=>ASTREA.Select.selectedProfile());
  expect(profile).toMatchObject({name:'Lyria',gender:'female',race:'elf',appearanceKey:'human_female',level:1});
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('astrea.character-roster.v1')).length)).toBe(1);
});

test('suppression : demande une confirmation puis retire réellement le profil',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  await page.locator('#btn-create').click(); await settled(page,'modal-character-editor');
  await page.locator('#editor-name').fill('Kael');
  await page.locator('#editor-save').click();
  await page.waitForFunction(()=>!document.getElementById('modal-character-editor').classList.contains('active'));
  await page.locator('#btn-delete').click();
  await expect(page.locator('#btn-delete')).toHaveText('Confirmer ?');
  await page.locator('#btn-delete').click();
  await expect(page.locator('#cards .card')).toHaveCount(0);
  await expect(page.locator('#cards .select-empty')).toContainText('Créer');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('astrea.character-roster.v1')).length)).toBe(0);
  await expect(page.locator('#btn-delete')).toBeDisabled();
});

test('jouer sans personnage démarre le monde local du prototype',async({page})=>{
  await page.goto('/'); await page.waitForFunction(()=>window.ASTREA&&ASTREA.UI&&ASTREA.UI.ready());
  await page.locator('#main-play').click(); await settled(page,'screen-select');
  await page.locator('#btn-play').click();
  await page.waitForFunction(()=>ASTREA.Game.started()&&!ASTREA.Screens.isBusy(),null,{timeout:15000});
  await expect(page.locator('#screen-hud')).toHaveClass(/active/);
});
