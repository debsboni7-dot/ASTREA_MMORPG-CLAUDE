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

  // Extension du catalogue : 780 références au total, avec des volumes adaptés à chaque métier.
  const TARGETS = {'Armes':100,'Armures':100,'Accessoires':70,'Consommables':100,'Matériaux':110,'Outils':55,'Montures':35,'Magie':65,'Construction':50,'Mobilier':45,'Décoration':30,'Cosmétiques':20};
  const RECIPES = {
    'Armes':{roots:['Épée','Hache','Dague','Espadon','Lance','Arc','Arbalète','Bâton','Sceptre','Marteau','Masse','Faux','Rapière','Sabre','Bouclier'],mods:['de fer','d’acier','de bronze','d’argent','de mithril','du gardien','du voyageur','des anciens','runique','des cendres'],types:['Arme','Arme lourde','Arme légère','Arme à distance'],icon:'⚔️'},
    'Armures':{roots:['Heaume','Capuche','Couronne','Plastron','Cotte de mailles','Tunique','Manteau','Jambières','Grèves','Bottes','Gantelets','Gants','Cape','Épaulières','Brassards'],mods:['de cuir','de fer','d’acier','de bronze','de chevalier','du gardien','du rôdeur','des anciens','renforcé','runique'],types:['Protection','Casque','Torse','Jambières','Bottes','Gants'],icon:'🛡️'},
    'Accessoires':{roots:['Bague','Amulette','Collier','Bracelet','Boucles d’oreilles','Pendentif','Broche','Talisman','Médaillon','Anneau','Perle','Torque'],mods:['de vitalité','de mana','de vigueur','de fortune','de sagesse','de protection','du voyageur','des anciens','d’argent','de cristal'],types:['Bijou','Bague','Amulette','Talisman'],icon:'💍'},
    'Consommables':{roots:['Potion de vie','Potion de mana','Potion d’endurance','Élixir','Antidote','Pain','Ration','Viande séchée','Soupe','Infusion','Tonique','Fiole'],mods:['mineure','ordinaire','concentrée','majeure','supérieure','royale','revigorante','fortifiante','purifiée','du voyage'],types:['Potion','Nourriture','Remède','Élixir'],icon:'🧪'},
    'Matériaux':{roots:['Bois de chêne','Bois de pin','Bloc de pierre','Minerai de fer','Lingot d’acier','Peau tannée','Étoffe de lin','Herbe médicinale','Cristal arcanique','Éclat d’âme','Cuir souple','Sable fin','Argile','Charbon','Plume'],mods:['brut','raffiné','pur','ancien','dense','rare','de qualité','béni','imprégné','sculpté'],types:['Ressource','Minerai','Bois','Métal','Tissu','Composant'],icon:'💎'},
    'Outils':{roots:['Pioche','Hache de bûcheron','Canne à pêche','Marteau','Scie','Pelle','Serpe','Couteau de récolte','Enclume portative','Kit de réparation','Aiguille','Filet','Burins','Lampe de mineur'],mods:['de novice','renforcé','de fer','d’acier','de maître','de précision','robuste','léger','de qualité','artisanal'],types:['Outil','Extraction','Récolte','Artisanat','Entretien'],icon:'🔨'},
    'Montures':{roots:['Cheval','Loup','Cerf','Sanglier','Faucon géant','Lion','Renne','Destrier','Poney','Chameau','Panthère','Bison'],mods:['des plaines','des forêts','du désert','du nord','royal','cendré','argenté','nocturne','des montagnes','ancien'],types:['Monture terrestre','Monture rare','Monture de voyage'],icon:'🐎'},
    'Magie':{roots:['Parchemin de feu','Parchemin de soin','Rune de protection','Rune de vitesse','Grimoire','Cristal de sort','Sceau arcanique','Poudre magique','Orbe','Catalyseur','Gemme élémentaire','Encre runique'],mods:['mineur','ancien','raffiné','supérieur','interdit','oublié','pur','instable','royal','primordial'],types:['Parchemin','Rune','Composant magique','Catalyseur'],icon:'✨'},
    'Construction':{roots:['Mur en pierre','Mur en bois','Fondation','Escalier','Porte fortifiée','Fenêtre','Toit','Tour de garde','Pont','Palissade','Portail','Clôture','Pavillon','Atelier'],mods:['simple','renforcé','taillé','rustique','fortifié','orné','modulaire','ancien','royal','de frontière'],types:['Structure','Bâtiment','Élément architectural'],icon:'🏰'},
    'Mobilier':{roots:['Table','Chaise','Banc','Lit','Armoire','Étagère','Coffre','Commode','Bureau','Tabouret','Établi','Bibliothèque'],mods:['en chêne','en pin','en noyer','sculpté','rustique','royal','de voyage','renforcé','ancien','artisanal'],types:['Meuble','Rangement','Mobilier'],icon:'🪑'},
    'Décoration':{roots:['Lanterne','Bannière','Statue','Vase','Tapisserie','Fontaine','Brasero','Jardinière','Sculpture','Carillon','Totem','Bougeoir'],mods:['des anciens','royal','des plaines','des forêts','doré','de pierre','en bois','orné','lumineux','artisanal'],types:['Décor intérieur','Décor extérieur','Éclairage'],icon:'🏮'},
    'Cosmétiques':{roots:['Teinture','Cape d’apparat','Masque','Coiffure','Motif de visage','Aura','Emote','Apparence d’arme','Tenue','Ornement'],mods:['azur','cramoisi','émeraude','argenté','doré','lunaire','solaire','des étoiles','royal','ancestral'],types:['Apparence','Teinture','Ornement','Effet visuel'],icon:'🎨'}
  };
  Object.keys(TARGETS).forEach(function(category){
    const recipe=RECIPES[category], existing=CATALOG.filter(function(x){return x.category===category;}).length;
    let needed=Math.max(0,TARGETS[category]-existing), index=0;
    for(let m=0;needed>0&&m<recipe.mods.length;m++)for(let r=0;r<recipe.roots.length&&needed>0;r++){
      const name=recipe.roots[r]+' '+recipe.mods[m], id='catalog-'+category.toLocaleLowerCase('fr').replace('é','e').replace('è','e').replace('ê','e').replace('à','a').replace(/[^a-z0-9]+/g,'-')+'-'+String(index+1).padStart(3,'0');
      if(CATALOG.some(function(x){return x.name===name||x.id===id;}))continue;
      const rarity=['Commun','Commun','Rare','Rare','Épique','Légendaire'][index%6], price=(35+(index%17)*23)*(1+Math.floor(index/20));
      CATALOG.push({id:id,name:name,category:category,type:recipe.types[index%recipe.types.length],price:price,icon:recipe.icon,rarity:rarity,description:name+' : référence de la boutique ASTREA, disponible auprès des marchands spécialisés.'});
      index++;needed--;
    }
    if(needed>0)throw new Error('Catalogue insuffisant pour '+category+' : '+needed+' objets manquants.');
  });
  const DETAIL = {
    'Armes': (x,i)=>({utility:'Arme équipée pour infliger des dégâts en combat.',effect:'Dégâts '+(8+(i%13)*3)+' ; vitesse '+(0.75+(i%5)*0.12).toFixed(2)+' ; portée '+(1.5+(i%4)*0.5).toFixed(1),slot:x.type==='Bouclier'?'Main gauche':'Main droite',levelRequirement:Math.floor(i/10)*5,stackLimit:1,acquisition:'Armurier, artisanat ou butin de créature humanoïde.',tradeable:true}),
    'Armures': (x,i)=>({utility:'Pièce d’équipement qui réduit les dégâts reçus.',effect:'Défense '+(4+(i%12)*2)+' ; résistance '+(1+i%6)+'%',slot:x.slot||(['Tête','Torse','Jambes','Pieds','Mains','Dos'][i%6]),levelRequirement:Math.floor(i/10)*5,stackLimit:1,acquisition:'Armurier, artisanat ou butin.',tradeable:true}),
    'Accessoires': (x,i)=>({utility:'Bijou équipé qui apporte un bonus passif.',effect:['Vitalité +','Mana +','Endurance +','Défense +','Chance de récolte +'][i%5]+(2+i%9)+'%',slot:'Accessoire',levelRequirement:Math.floor(i/8)*5,stackLimit:1,acquisition:'Joaillier, coffre ou quête.',tradeable:true}),
    'Consommables': (x,i)=>({utility:'Objet à usage limité : soin, nourriture, récupération ou antidote.',effect:x.type==='Potion'?'Restaure '+(50+(i%8)*25)+' points de ressource.':x.type==='Remède'?'Retire un effet négatif courant.':'Bonus temporaire de récupération pendant '+(5+i%6)+' minutes.',levelRequirement:0,stackLimit:20,acquisition:'Marchand, cuisine ou alchimie.',tradeable:true}),
    'Matériaux': (x,i)=>({utility:'Ressource utilisée dans les recettes d’artisanat, de construction ou d’enchantement.',effect:'Composant de recette ; qualité '+(['standard','soignée','fine','exceptionnelle'][i%4])+'.',levelRequirement:0,stackLimit:99,acquisition:'Récolte, extraction, chasse ou marchand.',tradeable:true}),
    'Outils': (x,i)=>({utility:'Outil nécessaire à une activité de récolte, de fabrication ou d’entretien.',effect:'Efficacité '+(5+(i%10)*3)+'% ; durabilité '+(40+(i%7)*20)+'.',levelRequirement:Math.floor(i/12)*5,stackLimit:1,acquisition:'Artisan ou fabrication.',tradeable:true}),
    'Montures': (x,i)=>({utility:'Monture invoquée pour accélérer les déplacements terrestres.',effect:'Vitesse +'+(15+(i%8)*5)+'% ; endurance '+(60+(i%6)*20)+'.',levelRequirement:Math.floor(i/7)*10,stackLimit:1,acquisition:'Écurie, apprivoisement ou quête.',tradeable:true}),
    'Magie': (x,i)=>({utility:'Sort, rune ou catalyseur utilisé pour apprendre, lancer ou renforcer une magie.',effect:'Puissance magique +'+(4+(i%10)*3)+'% ou déverrouille un sort de rang '+(1+i%5)+'.',levelRequirement:Math.floor(i/10)*5,stackLimit:x.type==='Parchemin'?5:20,acquisition:'Arcaniste, exploration ou fabrication runique.',tradeable:true}),
    'Construction': (x,i)=>({utility:'Élément à placer dans une parcelle pour bâtir ou améliorer une structure.',effect:'Coût de pose '+(20+(i%10)*15)+' matériaux ; durabilité '+(100+(i%8)*50)+'.',levelRequirement:0,stackLimit:50,acquisition:'Marchand bâtisseur ou métier de construction.',tradeable:true}),
    'Mobilier': (x,i)=>({utility:'Meuble plaçable dans une habitation ou un bâtiment personnel.',effect:'Décoration intérieure ; rangement '+(x.type==='Rangement'?5+(i%6)*5:0)+' emplacements.',levelRequirement:0,stackLimit:20,acquisition:'Menuisier ou marchand de mobilier.',tradeable:true}),
    'Décoration': (x,i)=>({utility:'Objet décoratif plaçable dans une propriété ou un espace public autorisé.',effect:'Personnalisation visuelle ; '+(x.type==='Éclairage'?'éclairage activable.':'aucun bonus de combat.'),levelRequirement:0,stackLimit:20,acquisition:'Artisan décorateur, marchand ou événement.',tradeable:true}),
    'Cosmétiques': (x,i)=>({utility:'Personnalisation visuelle sans avantage de puissance en combat.',effect:'Apparence uniquement ; aucun bonus de dégâts ou de défense.',levelRequirement:0,stackLimit:10,acquisition:'Marchand cosmétique, succès ou événement.',tradeable:true})
  };
  CATALOG.forEach(function(x,i){
    Object.assign(x,DETAIL[x.category](x,i));
    x.rarityColor=({'Commun':'#b8c0cc','Rare':'#4f9cff','Épique':'#b36bff','Légendaire':'#ffb84d','Mythique':'#ff5d83'})[x.rarity]||'#b8c0cc';
    x.sellPrice=Math.floor(x.price*0.35);
    x.weight=x.category==='Matériaux'?0.2+(i%8)*0.15:x.category==='Consommables'?0.1+(i%4)*0.1:x.category==='Montures'?0:1+(i%5)*0.5;
    x.bindOnPickup=false;
    x.model3d=x.model?('assets/models/blender/'+x.model):null;
    x.obtainment=x.acquisition;
    x.description=x.description+' '+x.utility;
  });
  if(CATALOG.length!==780)throw new Error('Le catalogue doit contenir exactement 780 objets, trouvé : '+CATALOG.length);
  if(new Set(CATALOG.map(function(x){return x.id;})).size!==CATALOG.length)throw new Error('Identifiants du catalogue non uniques.');

  const CATEGORIES = ['Tout','Armes','Armures','Accessoires','Consommables','Matériaux','Outils','Montures','Magie','Construction','Mobilier','Décoration','Cosmétiques'];
  const MAX_ITEMS = 200;
  let previewRequest = 0, pageIndex = 0;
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
    const pageSize=24, pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
    pageIndex=Math.min(pageIndex,pageCount-1);
    const visible=filtered.slice(pageIndex*pageSize,(pageIndex+1)*pageSize);
    grid.innerHTML='';
    visible.forEach(function(item){
      const b=document.createElement('button');b.type='button';b.className='shop-item'+(selected.id===item.id?' selected':'');b.dataset.rarity=item.rarity;
      const icon=document.createElement('span');icon.className='shop-item-icon';icon.textContent=item.icon;
      const n=document.createElement('strong');n.textContent=item.name;
      const p=document.createElement('span');p.textContent=item.price+' PO';
      const c=document.createElement('small');c.textContent=item.category+' · '+item.rarity+' · possédé : '+count(item.id);
      b.append(icon,n,p,c);b.addEventListener('click',function(){renderPreview(item);render();});grid.appendChild(b);
    });
    let pager=document.getElementById('shop-pagination');
    if(!pager){pager=document.createElement('div');pager.id='shop-pagination';grid.insertAdjacentElement('afterend',pager);}
    pager.innerHTML='';
    const prev=document.createElement('button');prev.type='button';prev.className='btn';prev.textContent='Précédent';prev.disabled=pageIndex===0;prev.addEventListener('click',function(){pageIndex--;render();});
    const status=document.createElement('span');status.textContent='Page '+(pageIndex+1)+' / '+pageCount;
    const next=document.createElement('button');next.type='button';next.className='btn';next.textContent='Suivant';next.disabled=pageIndex>=pageCount-1;next.addEventListener('click',function(){pageIndex++;render();});
    pager.append(prev,status,next);
    const empty=document.getElementById('shop-empty');if(empty)empty.style.display=filtered.length?'none':'block';
    const countLabel=document.getElementById('shop-count');if(countLabel)countLabel.textContent=filtered.length+' articles · '+visible.length+' affichés';
    document.getElementById('shop-gold').textContent=String(state.gold);
    document.getElementById('shop-owned').textContent=String(state.items.reduce(function(n,x){return n+x.qty;},0));
    const buyButton=document.getElementById('shop-buy');buyButton.disabled=!selected||state.gold<selected.price;buyButton.textContent=selected?'Acheter · '+selected.price+' PO':'Choisir un objet';
  }
  function init(){
    load();
    const category=document.getElementById('shop-category');category.innerHTML='';
    CATEGORIES.forEach(function(x){const o=document.createElement('option');o.value=x;o.textContent=x;category.appendChild(o);});
    category.addEventListener('change',function(){pageIndex=0;render();});
    document.getElementById('shop-search').addEventListener('input',function(){pageIndex=0;render();});
    document.getElementById('shop-buy').addEventListener('click',function(){if(!selected)return;const result=buy(selected.id);const msg=document.getElementById('shop-message');msg.textContent=result.ok?'Achat effectué : '+result.item.name+'.':result.reason;});
    renderPreview(selected);render();if(ASTREA.Inventory)ASTREA.Inventory.refresh();
  }
  function destroy(){if(raf)cancelAnimationFrame(raf);if(renderer){renderer.dispose();renderer=null;}}
  return{init:init,show:function(){renderPreview(selected);if(!raf){last=0;raf=requestAnimationFrame(animatePreview);}},previewRunning:function(){return !!raf;},catalog:catalog,inventory:inventory,balance:balance,buy:buy,destroy:destroy,addGold:function(amount){if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(state.gold+amount))throw new TypeError('Montant invalide');state.gold+=amount;save();render();}};
})();