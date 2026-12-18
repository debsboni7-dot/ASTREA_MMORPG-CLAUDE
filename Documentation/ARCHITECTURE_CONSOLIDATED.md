# ASTREA — Architecture consolidée et carte des systèmes

Date : 2026-12-18
Statut : architecture cible consolidée ; les éléments marqués « à intégrer » ne sont pas encore du code opérationnel.
Base de travail : dépôt ASTREA_MMORPG-CLAUDE, branche integration/prototype-v3.7.

## 1. Décisions canoniques

- Jeu : MMORPG médiéval-fantastique en monde ouvert, troisième personne, multijoueur uniquement et persistant.
- Workflow : pilotage depuis smartphone et navigateur ; Claude orchestre le code et les vérifications ; GitHub versionne le projet.
- Runtime client actuel : Three.js r128. Le prototype v3.7 est la base existante, il ne faut pas repartir de zéro.
- Physique : AUP, indépendante du rendu Three.js. Rapier 3D `@dimforge/rapier3d-compat` 0.21.0 est retenu et son adaptateur initial est déjà intégré sous `Runtime/`. Les contrôleurs de personnage, matériaux, phénomènes ASTREA et performances Android restent à développer et mesurer.
- Blender : usage dans l'environnement où il est déjà installé ou dans un environnement cloud contrôlé. Aucun achat de Blender Pro et aucune installation desktop imposée au créateur.
- Serveur : serveur autoritaire séparé du client, initialement sous forme de monolithe modulaire. Langage, framework, hébergement et base de données restent à choisir après prototype.
- Assets : formats GLB/glTF prioritaires, Git LFS pour les binaires lourds, registre unique dans Assets_Source/Asset_Registry.csv.
- Audio et narration : musique, effets et ambiances uniquement ; aucune voix off, aucun dialogue parlé et aucune cinématique.
- Armes : aucune arme d'hast.

Le runtime Three.js est donc choisi comme base de développement immédiate, mais cela ne signifie pas que les performances Android, le multijoueur ou la capacité de production sont déjà validés.

## 2. Règle multijoueur sans ambiguïté

ASTREA ne proposera pas de mode solo autonome. Un lancement local sans serveur est permis uniquement pour tester isolément le rendu, les assets, les contrôles et les outils de création. La première tranche de gameplay complète devra communiquer avec un serveur autoritaire et permettre au minimum deux clients connectés.

Le client envoie des intentions. Le serveur valide les résultats qui ont une valeur de jeu : déplacements autorisés, dégâts, inventaire, butin, progression, fabrication, économie, propriété et permissions. Le client ne peut jamais s'attribuer ces résultats.

Une journée complète dans le monde ASTREA dure 12 heures réelles. Le cycle jour/nuit doit être synchronisé pour tous les joueurs d'un même monde.

## 3. Couches et flux

1. Client Three.js : rendu, caméra, commandes tactiles, interface, animation, audio non vocal, streaming visuel et interpolation.
2. Simulation partagée : règles déterministes et data-driven, sans dépendance obligatoire au DOM ou au moteur de rendu.
3. Serveur autoritaire : sessions, validation des commandes, simulation critique, réplication, anti-triche, limites et audit.
4. Persistance : comptes, personnages, monde, inventaires, constructions, économie, connaissances et événements versionnés.
5. Production et opérations : registre d'assets, outils Claude, scripts Blender, tests, builds, sauvegardes, métriques et modération.

Le serveur commence en monolithe modulaire. Aucun microservice n'est créé sans besoin démontré par la charge, la sécurité ou l'organisation de l'équipe.

## 4. Systèmes universels déjà définis

### 4.1 AUC — ASTREA Universal Core

Rôle : noyau universel des objets, composants, identités, interactions et données persistantes.

Composants :
- Identity : identifiant stable, type, version et métadonnées.
- Physical : masse, volume, dimensions, état et paramètres physiques.
- Material : composition, propriétés et provenance.
- Interaction : actions permises, portée, conditions et coûts.
- Behavior : référence vers un graphe AUBE validé.
- Animation : état et référence d'animation gameplay.
- Ownership : propriétaire, permissions et droits d'utilisation.
- History : événements et historique de transformation.
- Knowledge : découverte, recette, plan et niveau de partage.
- Economy : valeur, coûts, échangeabilité et règles économiques.

Règles : composants composables, schémas versionnés, identifiants stables, validation serveur pour toute donnée critique. Un objet visuel Three.js n'est pas la source d'autorité de son état de jeu.

Dossier cible : Runtime/src/core/objects/, Runtime/src/core/components/, Runtime/src/core/registry/.

### 4.2 AUP — ASTREA Universal Physics

Rôle : simulation physique réutilisable, indépendante du rendu et réglée pour le mobile.

Propriétés : masse, densité, résistance, élasticité, température, conductivité, friction et durabilité.

Phénomènes par priorité : gravité, collisions, chute, empilement, poussée, déformation et rupture simplifiées, feu, eau, pression, vent, chaleur, électricité et réactions entre matériaux.

Modules cibles :
- PhysicsWorld.js
- GravitySystem.js
- CollisionSystem.js
- MaterialPhysics.js
- ThermalSystem.js
- FluidSystem.js
- EnergySystem.js
- CustomPhysics.js

Dossier : `Runtime/src/core/physics/aup-world.js`. L'adaptateur initial utilise Rapier 3D 0.21.0 pour les corps rigides fixes/dynamiques, les collisions de base, la simulation à pas fixe, les instantanés d'état et la libération sûre. Les contrôleurs de personnage, propriétés de matériaux, fluides, chaleur et phénomènes spécifiques ASTREA restent à développer. Three.js ne doit servir qu'à afficher/interpoler les résultats.

Niveaux de fidélité : détaillé près du joueur, simplifié dans la région active, agrégé dans les régions éloignées. Aucun calcul coûteux n'est exécuté en permanence pour chaque objet du monde.

### 4.3 AUBE — ASTREA Universal Behavior Engine

Rôle : moteur de règles composables pour objets, machines, pièges, interactions, créatures, combat, magie, économie et société.

Modules cibles :
- BehaviorEngine.js
- TriggerSystem.js
- ConditionSystem.js
- ActionSystem.js
- BehaviorGraph.js
- BehaviorValidator.js
- BehaviorSandbox.js
- BehaviorOptimizer.js
- BehaviorReplication.js
- BehaviorPersistence.js

Un graphe est composé de déclencheurs, conditions, actions autorisées et résultats. Les graphes de joueurs ne sont jamais exécutés comme du code arbitraire. Validation, quotas de calcul, profondeur, fréquence, permissions, versionnage et retour arrière sont obligatoires. Le serveur décide des résultats critiques.

Dossier cible : Runtime/src/core/behavior/.

### 4.4 AUCO — ASTREA Universal Creation Engine

Rôle : créer et transformer objets, équipements, machines, bâtiments et inventions à partir de composants et matériaux autorisés.

Modules cibles :
- CreationEngine.js
- ObjectBuilder.js
- ComponentRegistry.js
- AssemblySystem.js
- ShapeGenerator.js
- ConstructionSystem.js
- CraftingSystem.js
- EquipmentSystem.js
- BlueprintSystem.js
- OwnershipSystem.js
- CreationValidation.js
- CreationPersistence.js

Dépendances : AUC pour les composants et identités, AUP pour les propriétés et contraintes physiques, AUBE pour les comportements autorisés, persistance pour les créations sauvegardées.

Dossier cible : Runtime/src/creation/.

### 4.5 AUE — ASTREA Universal Evolution Engine

Rôle : évolution contrôlée des personnages, compétences, créatures, populations, matériaux, objets, environnements et civilisations.

Modules cibles :
- EvolutionEngine.js
- CharacterEvolution.js
- SkillEvolution.js
- CreatureEvolution.js
- PopulationEvolution.js
- MaterialEvolution.js
- ObjectEvolution.js
- CivilizationEvolution.js
- EnvironmentalEvolution.js
- GenerationSystem.js
- WorldHistory.js
- EvolutionPersistence.js

L'évolution est versionnée, traçable et équilibrable. Les zones distantes utilisent des calculs agrégés et des événements résumés, pas une simulation détaillée permanente.

Dossier cible : Runtime/src/evolution/.

## 5. Autres domaines fonctionnels

Ces domaines sont des modules du jeu, pas nécessairement des moteurs indépendants ou des services réseau séparés.

- Personnage et races : données des sept races, attributs, équipement, apparence, permissions et restrictions raciales validées par le serveur.
- Combat : attaques, défense, portée, collisions, états, maîtrise, fatigue, dégâts et validation serveur. Pas d'armes d'hast.
- Magie : neuf écoles (feu, eau, vent, terre, glace, foudre, nature, lumière, ténèbres/démoniaque), techniques composables et cinq emplacements.
- Progression : compétences évoluant par usage ; la mort ne retire pas l'expérience ; niveau maximum visé 9999, avec courbe configurable.
- Écologie et environnement : climat, saisons, eau, sols, végétation, faune, ressources, pollution, événements naturels et conséquences des actions des joueurs.
- PNJ et créatures : besoins, objectifs, routines, mémoire utile, relations et comportements déterministes pour les règles critiques.
- Professions et économie : récolte, transformation, fabrication, transport, marchés, contrats, monnaie, taxes et prévention de la duplication.
- Construction et territoires : parcelles, bâtiments, routes, infrastructures, propriété, permissions et limites de densité.
- Société et politique : communautés, guildes, lois, dirigeants, conseils, diplomatie et gouvernance.
- Justice : infractions, preuves, arbitrage, sanctions, appels et journaux vérifiables.
- Connaissances et exploration : livres, découvertes, cartographie, secrets, enseignement, quêtes et événements.
- Réseau et persistance : sessions, réplication, reconnexion, transactions, migrations, sauvegardes et audit.

Dossiers cibles :
- Runtime/src/character/
- Runtime/src/gameplay/combat/
- Runtime/src/gameplay/magic/
- Runtime/src/gameplay/interaction/
- Runtime/src/progression/
- Runtime/src/world/ecology/
- Runtime/src/world/npc/
- Runtime/src/world/economy/
- Runtime/src/world/society/
- Runtime/src/world/territories/
- Runtime/src/world/knowledge/
- Runtime/src/multiplayer/
- Runtime/src/persistence/
- Runtime/src/ai/
- Runtime/src/assets/
- Runtime/tests/

### 5.1 Contraintes canoniques du monde et du gameplay

**Continents de départ :**
- **Astrea :** continent de départ, plaines, agriculture et pays organisés ; zone d'apprentissage.
- **Van :** forêt et ressources liées au bois.
- **Burg :** désert, ressources et monstres de difficulté intermédiaire.
- **Night :** pas de monstres ordinaires ; priorité aux activités criminelles et sociales.
- **Noir :** monstres particulièrement agressifs.

Le monde est persistant, sans réinitialisation périodique des progrès des joueurs. Une journée complète dans le monde dure 12 heures réelles. L'objectif d'échelle annoncé à long terme pour Astrea est d'environ 6,9 millions de km² ; il s'agit d'une cible de conception, pas d'une surface déjà simulée ou mesurée.

**Races et affinités :**
- Humain : profil de référence, sans bonus racial spécialisé.
- Elfe : +10 % nature ; accès interdit aux écoles ténèbres/démoniaque.
- Nain : +15 % défense, bonus limité à la défense de base.
- Démon : +20 % ténèbres/démoniaque ; accès interdit à lumière et nature.
- Ange : +20 % lumière ; accès interdit aux techniques démoniaques.
- Orc : +14 % physique et feu ; accès interdit à lumière et nature.
- Dragonoïde : +15 % destruction.

Les restrictions et bonus sont des règles de gameplay à valider côté serveur, jamais de simples filtres d'interface.

**Combat, magie et progression :**
- Troisième personne ; aucune arme d'hast.
- Maîtrise des armes et force contribuent au combat.
- Cinq emplacements de techniques.
- Neuf écoles : feu, eau, vent, terre, glace, foudre, nature, lumière, ténèbres/démoniaque.
- Progression des compétences par usage ; la mort ne retire pas l'expérience.
- Niveau maximal visé : 9999 ; statistiques pouvant atteindre 10 milliards dans les objectifs de progression de très long terme. Ces plafonds exigent une économie numérique et un équilibrage dédiés, ils ne sont pas encore implémentés.

**Capacité et population :**
L'objectif de très grande population (jusqu'à environ un million de joueurs enregistrés par serveur dans la vision long terme) est une ambition d'architecture, pas une promesse de capacité. Il faudra partitionner le monde, agréger la simulation distante et démontrer les performances par des tests de charge avant toute affirmation de capacité.

## 6. Structure cible du code

~~~text
Runtime/
  client/
    rendering/three/
    camera/
    input/
    ui/
    audio/
    streaming/
  server/
    application/
    sessions/
    authority/
    replication/
    security/
    operations/
  src/
    core/
      objects/
      components/
      registry/
      physics/
      behavior/
    creation/
    evolution/
    character/
    gameplay/
      combat/
      magic/
      interaction/
    progression/
    world/
      environment/
      ecology/
      npc/
      economy/
      society/
      territories/
      knowledge/
      history/
    multiplayer/
    persistence/
    ai/
    assets/
  shared/
    schemas/
    rules/
    protocols/
  tests/
    unit/
    integration/
    network/
    performance/
~~~

Cette structure est une cible de migration, pas une affirmation que ces fichiers existent déjà. Les responsabilités partagées doivent rester indépendantes du DOM et du rendu Three.js. Les modules client et serveur peuvent importer des règles partagées, mais seul le serveur détient l'autorité.

## 7. Ordre d'implémentation sans contradiction

1. Consolider v3.7 : préserver le prototype, les assets, les rapports et les contrôles ; vérifier le build et le navigateur.
2. Séparer le noyau : extraire progressivement AUC des objets visuels et de l'interface.
3. Étendre AUP : l'adaptateur Rapier 3D initial est déjà intégré et testé. Ajouter ensuite les contrôleurs de personnage, les propriétés de matériaux et les phénomènes ASTREA, avec mesures mobiles.
4. AUBE minimal : interactions et comportements validés, sandboxés et limités.
5. Vertical slice connecté : personnage, déplacement, interaction, inventaire, combat simple et magie, avec serveur autoritaire et deux clients.
6. Persistance : sauvegarde des personnages, inventaires et états critiques, reconnexion et migrations.
7. AUCO : fabrication, construction, plans et créations versionnées.
8. AUE et monde vivant : progression, écologie, PNJ, populations et simulation agrégée.
9. Économie et société : professions, commerce, propriété, territoires, justice, politique et diplomatie.
10. Expansion : régions, continents et montée en charge après mesures réelles.

## 8. Règles de migration depuis v3.7

- Conserver Prototype/v3.7/ comme référence historique et banc de test jusqu'à ce que son remplacement soit vérifié.
- Ne pas copier l'ancien code global dans les nouveaux modules sans analyse ; extraire une responsabilité à la fois.
- Remplacer progressivement l'espace global window.ASTREA par des modules explicites, sans casser l'application historique.
- Distinguer les données de gameplay des objets Three.js et des éléments DOM.
- Conserver les contrôles tactiles, le chargement GLB et les optimisations déjà présentes.
- Les assets binaires restent dans Git LFS ; vérifier l'objet LFS réel, son empreinte et son chargement, pas seulement la présence d'un pointeur Git.
- Aucun dossier cible n'est considéré comme implémenté tant que le code, les tests et les preuves ne sont pas présents.

## 9. Critères de validation

Un module est validé seulement si :
- son contrat, ses entrées, sorties et dépendances sont documentés ;
- ses règles critiques sont testées côté serveur ;
- les tests unitaires et d'intégration passent ;
- les budgets CPU, mémoire et réseau sont mesurés ;
- les états persistants disposent de schémas et migrations ;
- les résultats visuels sont vérifiés dans Chromium et sur un appareil Android réel lorsque pertinent ;
- les limitations et les tests non exécutés sont clairement indiqués.

## 10. État réel à cette date

- Présent : prototype Three.js r128 v3.7, 115/115 fichiers importés, code client local, interactions de portes/coffres, caméra, entrées clavier/tactiles, décor, modèles GLB et textures via Git LFS, scripts et tests Playwright. Validation : 43/43 contrôles statiques et 44/44 tests Chromium réussis, aucun ignoré.
- Présent : premier noyau AUC isolé sous Runtime/, avec registre de composants validés, objets composables, IDs stables, sérialisation et 6 tests AUC réussis.
- Présent : registre de sessions en mémoire avec expiration/révocation et passerelle qui dérive l'identité depuis une session créée après authentification externe ; aucune authentification, persistance de session ou socket réseau n'est encore fourni. 7 tests dédiés réussissent.
- Présent : premier adaptateur AUP utilisant Rapier 3D 0.21.0, simulation à pas fixe, corps rigides fixes/dynamiques, lecture d'état et libération sûre ; 5 tests AUP réussis. AUBE dispose d'un interpréteur de graphes de règles borné et sans exécution de code arbitraire, avec 6 tests dédiés. AUCO fournit le premier planificateur de recettes et matérialise les objets via AUC sans modifier directement l'inventaire. AUE fournit une progression configurable par expérience et usage, conserve l'expérience à la mort et plafonne les statistiques. Les cinq moteurs sont des socles initiaux, pas encore les systèmes complets du monde ASTREA. Couverture actuelle : AUC 6 tests, AUP 5, AUBE 6, AUCO 6, AUE 5, protocole multijoueur 5, dispatcher serveur 5 et registre de sessions/passerelle authentifiée 7, le contrat de réplication du monde ajoute 6 tests et l'historique borné/reprise ajoute 6 tests, soit 57 tests Node au total après validation CI.
- Présent : contrat de réplication indépendant du transport avec messages snapshot/delta/reprise, validation des révisions et limite de 256 Ko ; historique de deltas borné, vérification de continuité et décision de reprise (deltas manquants ou snapshot requis). 12 tests dédiés ajoutés. Cela ne constitue pas encore un transport réseau.
- Présent comme documentation : architecture maître, plan d'implémentation, architecture multijoueur, décisions techniques et cette carte des systèmes.
- À développer : compléter AUC et AUP (contrôleur de personnage, matériaux, fluides, chaleur et phénomènes ASTREA), connecter AUBE aux actions autoritaires, intégrer AUCO aux transactions d'inventaire et AUE à la persistance des personnages, puis développer combat, magie, serveur autoritaire complet, écologie, PNJ, économie et systèmes sociaux.
- Non validé : performances sur téléphone Android réel, serveur multijoueur opérationnel (le dispatcher et la passerelle ne sont pas un transport réseau), fournisseur d'authentification, persistance de production, capacité de charge et MMORPG complet.

Cette architecture consolide le travail antérieur. Elle ne remplace ni la vision du jeu ni le prototype existant ; elle organise leur évolution progressive.
