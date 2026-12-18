# ASTREA MMORPG — Architecture maître

> Statut : architecture cible consolidée. Les décisions de runtime et de pipeline sont fixées ; les systèmes fonctionnels seront implémentés et validés par étapes. Ce document ne présente pas comme opérationnelles les fonctionnalités encore à développer.

## 1. Mission et règles directrices

ASTREA est un MMORPG médiéval-fantastique en monde ouvert, multijoueur uniquement et persistant. Le jeu doit devenir une expérience réellement jouable, pas seulement une démonstration visuelle.

Principes non négociables :
- Développement pilotable depuis smartphone et navigateur. Aucun logiciel desktop ne doit être exigé du créateur.
- Claude orchestre la conception, le code, la documentation et les vérifications. GitHub conserve le code, les décisions et l'historique.
- Higgsfield sert aux références et concepts visuels. Meshy sert à générer des modèles 3D lorsque le service est disponible. Blender peut être utilisé dans un environnement cloud contrôlé par Claude si cet environnement existe et est vérifié ; aucune installation locale chez le créateur n'est requise.
- Le runtime client de référence est Three.js r128, déjà utilisé par le prototype v3.7. Il reste le socle de développement actuel ; une migration ne peut être décidée qu'après comparaison et tests reproductibles.
- La physique doit rester indépendante du rendu. Rapier.js 0.21.0 est retenu et son adaptateur AUP initial est présent sous `Runtime/` ; les contrôleurs, matériaux et phénomènes spécifiques ASTREA restent à développer et mesurer.
- Le serveur de jeu commence comme un monolithe modulaire autoritaire distinct du client. Son langage, son framework et la base de données restent à sélectionner après un prototype multijoueur mesuré.
- Prévoir le multijoueur, l'autorité serveur, la persistance et la sécurité dès les fondations.
- Aucune voix off, narration vocale, dialogue parlé, cinématique ou vidéo pré-rendue. Les animations sont réservées au gameplay temps réel.
- Pas d'armes d'hast.
- Ne jamais déclarer une fonction, un asset, une compilation ou un test terminé sans preuve réelle.
- Toute décision majeure de game design ou tout service payant exige l'accord du créateur.

## 2. État réel et distinction entre cible et existant

Le dépôt contient la documentation, le prototype web Three.js r128 v3.7 importé sous `Prototype/v3.7/`, ses scripts de contrôle, 46 ressources visuelles référencées par Git LFS et les premiers noyaux AUC, AUP, AUBE, AUCO et AUE isolés sous `Runtime/`. AUC fournit les contrats de composants/objets, AUP un adaptateur Rapier 3D à pas fixe, AUBE un interpréteur de graphes borné sans exécution de code arbitraire, AUCO un planificateur de recettes et AUE une progression configurable par usage/expérience. Les cinq moteurs, le protocole multijoueur, le dispatcher, le registre de sessions et la passerelle authentifiée sont couverts par 45 tests Node. Ces bases ne prouvent pas l'existence du combat complet, du serveur autoritaire, des comptes ou de la persistance de production. L'architecture ci-dessous décrit la cible complète, pas des fonctions encore à développer.

Les anciennes propositions de systèmes universels sont conservées comme exigences fonctionnelles. Elles seront construites progressivement, uniquement après validation du socle technique et de prototypes mesurables. Ne pas créer immédiatement des dizaines de microservices ou des simulations coûteuses.

## 3. Identité du monde et règles de conception conservées

### Continents initiaux
- **Astrea** : continent de départ, plaines, agriculture, villages et royaumes.
- **Van** : forêts et ressources forestières.
- **Burg** : désert, ressources et monstres de difficulté intermédiaire.
- **Night** : sans monstres ordinaires, centré sur les interactions humaines, la société et la criminalité.
- **Noir** : régions où les monstres sont agressifs.

### Races jouables
- Humain : polyvalent.
- Elfe : bonus nature de 10 %, sans magie noire/démoniaque.
- Nain : bonus défense de 15 %.
- Démon : bonus ténèbres/démoniaque de 20 %, sans lumière/nature.
- Ange : bonus lumière de 20 %, sans magie démoniaque.
- Orc : bonus physique et feu de 14 %, sans lumière/nature.
- Dragonoïde : bonus destruction de 15 %.

Ces bonus et restrictions doivent être des données de règles validées côté serveur, et non des restrictions purement visuelles.

### Combat, magie et progression
- Troisième personne, combat d'action multijoueur ; la maîtrise de l'arme et la force contribuent au résultat. Aucune arme d'hast.
- Cinq emplacements de techniques.
- Écoles : feu, eau, vent, terre, glace, foudre, nature, lumière et ténèbres/démoniaque.
- Les compétences progressent par leur utilisation.
- La mort ne retire pas l'expérience acquise.
- Niveau maximum visé : 9999 ; plafond de statistiques visé à long terme : 10 milliards. La courbe, les statistiques, les plafonds et les récompenses doivent rester configurables et testés. Le niveau maximal n'oblige pas à créer 9999 sets d'assets.

### Direction artistique
Neo Fantasy : environnements monumentaux et lumineux, atmosphères distinctes selon les régions, palette adaptable avec accents violet/magenta/bleu, ciels étoilés, forêts, châteaux, eau réfléchissante, magie spectaculaire mais lisible. Personnages anime semi-réalistes avec proportions relativement réalistes. Lisibilité et performances mobiles priment sur les effets coûteux.

## 4. Architecture logique en couches

L'architecture doit être modulaire dans le code, mais rester déployable simplement au début. Commencer par un **monolithe modulaire** côté serveur et des modules client séparés. Extraire un service indépendant seulement lorsqu'une mesure de charge, de sécurité ou d'équipe le justifie.

### Couche A — Client et présentation
Responsabilités :
- rendu 3D, caméra troisième personne, animation et effets ;
- commandes tactiles, interface mobile et accessibilité ;
- interpolation visuelle des états répliqués ;
- inventaire, cartes, menus, chat textuel et interfaces sociales ;
- chargement progressif des scènes et des assets.

Le client envoie des intentions (se déplacer, attaquer, interagir, fabriquer), jamais des résultats faisant autorité (dégâts finaux, butin, monnaie, propriété, progression).

### Couche B — Simulation de jeu
Noyau de règles partagé et testable :
- temps du monde, états et transitions ;
- règles physiques simplifiées ;
- matériaux, objets, interactions et fabrication ;
- combat, magie, progression et compétences ;
- environnement, écologie, PNJ et simulation sociale ;
- règles de propriété, économie et justice.

La simulation critique est validée par le serveur. Les calculs purement visuels ou prédictifs peuvent être exécutés côté client, puis corrigés par l'état serveur.

### Couche C — Serveur autoritaire
Responsabilités :
- authentifier les sessions et autoriser les actions ;
- simuler ou valider les zones actives ;
- arbitrer combat, inventaire, échanges, fabrication, construction et progression ;
- répliquer les états utiles aux clients ;
- appliquer limites, anti-triche, journalisation et sanctions ;
- sauvegarder de façon transactionnelle les changements importants.

### Couche D — Données et persistance
Séparer conceptuellement :
- comptes et personnages ;
- état du monde et zones ;
- inventaires, équipements et ressources ;
- constructions, propriétés et territoires ;
- économie, contrats et transactions ;
- connaissances, plans et découvertes ;
- guildes, communautés, lois et réputation ;
- événements et journaux d'audit.

Les identifiants doivent être stables. Les données importantes sont versionnées, migrables et sauvegardées. Les transactions économiques et de propriété doivent être atomiques ou disposer d'une compensation explicite.

### Couche E — Outils de production et opérations
- registre des assets et pipeline de validation ;
- outils d'administration et de modération ;
- observabilité : logs structurés, métriques, traces et alertes ;
- sauvegardes, restauration, migrations et versionnage des contenus ;
- automatisation de tests et builds reproductibles.

## 5. Modules fonctionnels cibles

Ces modules sont des frontières de responsabilité. Ils ne sont pas obligatoirement des serveurs indépendants.

### 5.1 Noyau de simulation et temps du monde
Gère horloge, événements, règles communes, unités, états, identifiants et version de simulation. Une journée complète dans le monde ASTREA dure 12 heures réelles. Les cycles jour/nuit et saisons doivent rester cohérents et synchronisés pour tous les joueurs d'un même monde ; les règles de fuseaux et d'horloge ne doivent pas faire avancer artificiellement les actions critiques hors ligne.

### 5.2 Physique universelle simplifiée
Propriétés : masse, densité, résistance, élasticité, fragilité, température, conductivité, friction et durabilité. Phénomènes prioritaires : gravité, collisions, empilement, poussée, chute, feu, eau, pression, vent, chaleur, électricité et réactions de matériaux.

Règles de réalisation :
- utiliser des niveaux de fidélité : simulation détaillée près des joueurs, simplifiée à distance, agrégée pour les régions inactives ;
- privilégier les interactions utiles au gameplay plutôt qu'une simulation scientifique exhaustive ;
- imposer budgets CPU, fréquence et nombre d'objets simulés ;
- isoler la physique derrière un adaptateur ; Rapier.js 0.21.0 est retenu et l'adaptateur AUP initial est implémenté ; les extensions restent à valider.
- ne pas confondre le moteur de rendu Three.js avec le moteur physique : ils ont des responsabilités et des cycles de mise à jour distincts.

### 5.3 Système universel de matériaux
Chaque matériau possède un identifiant, des propriétés, une provenance et une version. Les transformations incluent découpe, fusion, refroidissement, mélange, compression, polissage, traitement magique, oxydation, vieillissement, réparation et recyclage.

Une découverte enregistre au minimum : auteur, ingrédients, procédure, conditions, tests, propriétés observées, date logique et version. Les recettes et propriétés découvertes ne deviennent pas automatiquement universelles : leur partage dépend des règles de connaissance et de propriété.

### 5.4 Moteur de comportements et d'interactions
Permet de composer machines, pièges, mécanismes, outils, techniques et systèmes d'irrigation à partir de blocs approuvés :
- déclencheur ;
- conditions ;
- actions autorisées ;
- résultat ;
- coûts et limites.

Aucun script arbitraire fourni par un joueur ne doit s'exécuter sur le serveur. Les graphes sont validés, versionnés, limités en profondeur, fréquence, mémoire et nombre d'actions. Ils disposent d'un bac à sable, d'un coût d'exécution et d'un système de désactivation/retour arrière.

### 5.5 Création, fabrication et construction
Assemblage et transformation d'objets, équipements, outils, machines, bâtiments, meubles, transports, infrastructures et créations magiques. Les créations sont composées de composants et de règles de compatibilité. Elles ont poids, durabilité, réparabilité, matériaux, propriétaire, droits d'utilisation et version de plan.

### 5.6 Évolution et progression
Évolution des personnages, compétences, créatures, objets, techniques, professions, matériaux et civilisations. Distinguer progression individuelle, changement d'une zone et évolution générationnelle. Toute évolution persistante doit être traçable et équilibrable.

### 5.7 Écologie et environnement
Végétation, faune, eau, sols, saisons, climat, ressources, pollution, biodiversité et événements naturels. Les conséquences doivent être cohérentes mais simulées à plusieurs niveaux de détail. Les régions éloignées utilisent des bilans agrégés, pas une simulation par entité en permanence.

### 5.8 Combat et magie
Combat physique et magique, armes autorisées, maîtrise, force, défense, fatigue, portée, collisions, états, résistance, temps de recharge et validation serveur. Les techniques sont des compositions de paramètres et d'effets approuvés, pas des scripts client fiables. Les neuf écoles et les restrictions raciales sont configurées par données. Les cinq emplacements de techniques restent une règle de gameplay.

### 5.9 PNJ et créatures
IA hybride à états, besoins, objectifs, mémoire utile, relations, travail, routines et réactions au monde. Utiliser des comportements déterministes ou paramétrés pour le gameplay critique. Ne pas dépendre d'un appel génératif coûteux pour chaque décision de PNJ. Les populations hors zone active sont agrégées.

### 5.10 Économie et production
Ressources, métiers, production, transport, marchés, offre/demande, contrats, salaires, taxes, monnaies, banques et prêts si validés par le game design. Toutes les transactions sont validées côté serveur, journalisées et protégées contre duplication et double dépense. Les mécanismes monétaires sont simulés et surveillés pour prévenir inflation et exploitation.

### 5.11 Professions et activités
Professions classiques et activités émergentes. Les compétences peuvent évoluer avec l'usage. Les professions ne doivent pas être enfermées dans une liste rigide si les joueurs peuvent développer de nouvelles chaînes de production, sous réserve des règles et limites du moteur de création.

### 5.12 Société, guildes et politique
Communautés, guildes, villes, nations, lois, dirigeants, conseils, élections, diplomatie et relations entre groupes. Séparer les pouvoirs : propriétaire foncier, communauté, dirigeants et résidents ne disposent pas automatiquement des mêmes droits. Les règles de gouvernance sont explicites, consultables et versionnées.

### 5.13 Justice et contrats
Lois locales, infractions, preuves, tribunaux, arbitrage, appels, contrats et sanctions. Les systèmes de justice doivent conserver des journaux vérifiables, limiter les abus de pouvoir et permettre des recours. Les règles locales ne peuvent pas contourner les protections globales du serveur.

### 5.14 Territoires et infrastructures
Parcelles, propriété, maisons, villes, routes, ponts, réseaux, défenses et urbanisme. Les changements de propriété et de permissions sont validés par le serveur. Les constructions sont soumises à limites de densité, de taille, de coût et de performance.

### 5.15 Diplomatie et conflits
Traités, alliances, logistique, armées, sièges, conflits, cessez-le-feu et paix. Les conflits ont des états et conditions de résolution. Les systèmes politiques ne doivent pas être réduits à un pouvoir absolu du roi ou d'un joueur.

### 5.16 Connaissances, recherche et découvertes
Livres, archives, enseignement, langues, recherche, cartographie, secrets et transmission. Une connaissance peut être personnelle, partagée avec un groupe, publique ou protégée. Les droits de lecture, d'usage, de copie, de vente et de publication sont des permissions distinctes.

### 5.17 Exploration, quêtes et événements
Exploration de régions, ruines, ressources inconnues, archéologie, secrets, contrats de joueurs, événements écrits et événements émergents. Les quêtes peuvent être produites par les systèmes du monde et les joueurs, mais restent soumises à validation, modération et limites anti-abus.

### 5.18 Réputation et identité
Réputation distincte par domaine : commerce, artisanat, recherche, combat, politique, exploration et communauté. Éviter un score unique qui résume toute la personnalité d'un personnage.

### 5.19 Monde persistant, génération et streaming
Génération des régions, chargement/déchargement, partitionnement logique et sauvegarde. Les zones actives sont simulées en détail ; les zones éloignées en mode agrégé. Les mises à jour du monde doivent préserver les données des joueurs et utiliser des migrations versionnées.

### 5.20 Réseau et sécurité
Serveur autoritaire, validation d'entrée, limites de fréquence, permissions, protection contre duplication, anti-triche, modération, journaux d'audit et gestion de reconnexion. Ne jamais faire confiance au client pour les dégâts, récompenses, monnaies, inventaires, propriété ou progression.

### 5.21 Interface, rendu et audio
Interface tactile lisible, caméra troisième personne, effets de magie lisibles, options de qualité, LOD, instancing, compression et chargement progressif. Audio : musique, effets et ambiances uniquement, sans voix parlées ni narration. Prévoir paramètres d'accessibilité et de confort.

### 5.22 Exploitation, progression des versions et compatibilité
Gestion des serveurs, métriques, incidents, sauvegardes, restauration, migrations de données, compatibilité des contenus, mises à jour et retours arrière. Les changements de règles doivent être versionnés et testés sur données représentatives.

## 6. Système d'invention émergente des joueurs

C'est une caractéristique centrale d'ASTREA : les joueurs doivent pouvoir expérimenter, combiner, découvrir, améliorer, enseigner, publier, protéger ou vendre leurs créations.

Cycle de vie :
1. Le joueur assemble ou transforme des composants autorisés.
2. Le système vérifie matériaux, permissions, coûts et limites.
3. La création est testée dans le monde simulé.
4. Les résultats sont observés et enregistrés.
5. Le joueur peut conserver, améliorer, documenter, enseigner, licencier ou publier la création selon ses droits.
6. D'autres joueurs peuvent apprendre ou reproduire la création selon les permissions applicables.
7. Les créations adoptées peuvent influencer la société, l'économie ou les technologies du monde.
8. Les archives permettent la redécouverte d'inventions oubliées.

Les droits dépendent de la nature de la création :
- un plan ou une animation peut être privé ou licencié ;
- une règle sportive peut être publique tandis que l'équipement est vendu ;
- une loi territoriale relève d'une gouvernance collective ;
- un bâtiment peut avoir un propriétaire et des permissions d'accès ;
- un savoir peut être public, partagé ou protégé.

Le système ne promet pas la possibilité de réaliser littéralement toute action du monde réel. Il fournit un ensemble extensible de composants, propriétés, événements et actions sûrs. Toute nouvelle capacité technique doit être ajoutée et testée par l'équipe, jamais exécutée librement depuis une donnée joueur.

## 7. Simulation à grande échelle et performance

Objectif : conserver un monde cohérent et persistant, sans réinitialisation périodique des progrès, sans simuler chaque détail partout et tout le temps.

Les objectifs de conception long terme sont un continent Astrea d'environ 6,9 millions de km² et jusqu'à un million de joueurs enregistrés par serveur. « Enregistrés » ne signifie pas « connectés simultanément ». Ces objectifs ne sont ni des capacités actuelles ni des promesses de charge : ils exigent partitionnement, simulation agrégée et tests de charge avant toute validation.

Niveaux de simulation :
- **Niveau 0 — proximité** : objets et acteurs visibles, interactions détaillées.
- **Niveau 1 — région active** : mises à jour simplifiées pour les acteurs proches mais non visibles.
- **Niveau 2 — région éloignée** : bilans agrégés de population, ressources, production et événements.
- **Niveau 3 — historique** : événements archivés et états résumés, sans simulation continue.

Règles :
- commencer avec une petite zone de test et une population de test mesurée ;
- profiler CPU, mémoire, réseau, stockage et temps de chargement sur appareils cibles ;
- partitionner le monde en zones logiques indépendantes lorsque le prototype le justifie ;
- éviter les promesses de millions de joueurs simultanés avant tests de charge ;
- définir des budgets par système et des mécanismes de dégradation contrôlée.

## 8. Données, versionnage et sécurité

- Les règles gameplay sont data-driven lorsque cela facilite l'équilibrage et l'ajout de contenu.
- Chaque définition possède un identifiant stable et une version.
- Les sauvegardes et événements critiques sont validés côté serveur.
- Les changements de schéma disposent de migrations et de procédures de retour arrière.
- Les actions économiques, de propriété et de progression sont auditables.
- Les graphes créés par les joueurs sont sandboxés et soumis à quotas.
- Les secrets et clés API ne sont jamais stockés dans Git.
- Les outils d'administration utilisent des permissions minimales et des journaux d'action.

## 9. Pipeline des assets et intégration

Conserver le pipeline existant :
1. Claude définit le besoin gameplay, les contraintes, le nommage et le prompt.
2. Higgsfield produit les concepts et références 2D.
3. Le créateur valide la direction et la silhouette.
4. Meshy génère le modèle 3D si nécessaire.
5. Contrôle du format, échelle, orientation, géométrie, textures, matériaux, poids, polycount, rigging et animations.
6. Dépôt dans Assets_Source/ et inscription dans Assets_Source/Asset_Registry.csv.
7. Import dans le runtime choisi.
8. Test réel dans la scène et validation.

Statuts : IDEA → CONCEPT → GENERATED → CHECKED → IN_GAME → VALIDATED, ou REJECTED. Une référence visuelle n'est pas un asset final. Ne jamais écraser une version validée. Garder rareté, niveau requis, rang d'amélioration et statistiques comme données distinctes.

## 10. Moteur et technologies retenus

Les décisions suivantes sont prises pour la base technique actuelle :
- **Développement et orchestration :** Claude.
- **Création et préparation des assets :** Blender dans l'environnement déjà disponible ou dans un environnement cloud contrôlé ; aucune dépendance à Blender Pro.
- **Runtime de jeu et rendu :** Three.js r128, déjà utilisé par le prototype v3.7. Ne pas le remplacer sans preuve issue de tests comparatifs et validation explicite.
- **Physique :** Rapier.js 0.21.0 est retenu et un adaptateur AUP initial est intégré ; les phénomènes spécifiques ASTREA et le contrôleur de personnage restent à développer et tester.
- **Assets :** GLB/glTF, avec Git LFS pour les binaires lourds.
- **Serveur :** serveur autoritaire en monolithe modulaire, séparé du client. Langage, framework, protocole réseau, base de données et hébergement restent à choisir après un prototype mesuré.
- **Moteur Unreal :** aucune dépendance Unreal dans cette architecture.

La comparaison des moteurs n'est plus une étape préalable. Elle ne sera rouverte que si une limite réelle et mesurée de Three.js r128 le justifie.

## 11. Feuille de route d'implémentation

### Phase 0 — Audit et choix du runtime (terminée)
- audit du dépôt initial ;
- sélection de Three.js r128 comme runtime de référence ;
- import du prototype v3.7 et des premiers assets ;
- consolidation des documents et du registre d'assets.

### Phase 1 — Stabilisation du prototype existant
- restaurer exhaustivement l'archive v3.7 et ses preuves de test ;
- corriger les défauts bloquants des contrôles statiques et Chromium ;
- préserver le personnage, les animations, les contrôles tactiles et les assets ;
- mesurer les performances sur navigateur mobile et appareil Android réel lorsque disponible ;
- valider les fondations AUC/AUP/AUBE/AUCO/AUE déjà présentes et préparer leur intégration au serveur autoritaire.

Le mode local de cette phase est un banc de test interne uniquement, pas un mode de jeu livrable.

### Phase 2 — Vertical slice multijoueur autoritaire
- session, personnage persistant et reconnexion ;
- serveur autoritaire pour mouvement critique, combat, inventaire et progression ;
- deux clients qui se voient et interagissent ;
- tests réseau avec latence et déconnexion.

### Phase 3 — Boucle de jeu et contenu
- équipement, ressources, fabrication, compétences et progression ;
- créatures et IA de base ;
- pipeline de sauvegarde et outils de test ;
- zone verticale représentative et premiers objectifs de jeu.

### Phase 4 — Systèmes universels prioritaires
- matériaux et transformations ;
- physique simplifiée ;
- création et comportements par graphes sécurisés ;
- découverte, plans et partage des connaissances ;
- économie et professions de base.

### Phase 5 — Monde vivant
- écologie, PNJ, territoires, construction ;
- guildes, justice, lois, politique et diplomatie ;
- événements émergents et simulation hors zone active.

### Phase 6 — Extension et exploitation
- autres continents, races, créatures et écoles ;
- partitionnement du monde et tests de charge ;
- outils de modération, observabilité, sauvegardes et migrations ;
- optimisation continue et compatibilité des versions.

Chaque phase doit produire une version jouable ou une preuve testable. Ne pas passer à l'échelle suivante si la précédente n'est pas stable.

## 12. Stratégie de tests et critères de validation

Chaque fonctionnalité doit avoir :
- tests unitaires des règles ;
- tests d'intégration des modules ;
- tests client/serveur et permissions ;
- tests de persistance, reprise et migration ;
- tests de performance sur appareils cibles ;
- preuve de test : environnement, version, étapes, résultat et limites.

Tests essentiels :
- un client ne peut pas s'attribuer des dégâts, objets, monnaie, XP ou propriété ;
- deux joueurs ne peuvent pas dépenser deux fois la même ressource ;
- déconnexion/reconnexion ne duplique ni ne perd une transaction validée ;
- une création joueur ne peut pas dépasser quotas ou exécuter du code arbitraire ;
- une région éloignée peut être mise à jour de façon agrégée sans incohérence majeure ;
- un asset passe à VALIDATED uniquement après intégration et test réels ;
- l'interface reste utilisable sur téléphone et le jeu conserve une fréquence d'images mesurée et documentée.

## 13. Règles de travail pour Claude

Avant toute modification :
1. lire README.md, CLAUDE.md et les documents concernés ;
2. vérifier la branche, l'état du dépôt et les fichiers réellement présents ;
3. distinguer explicitement existant, prototype, planifié et idée ;
4. proposer le changement minimal qui respecte l'architecture ;
5. ne pas réécrire le projet ni changer le moteur sans décision validée ;
6. ne pas supprimer les règles de game design existantes ;
7. ne pas ajouter de service payant sans approbation ;
8. ne jamais inventer de test, build, asset ou résultat ;
9. exécuter les vérifications réellement disponibles et rapporter leurs limites ;
10. résumer les fichiers modifiés, les résultats et les prochaines étapes.

## 14. Documents liés

- README.md : présentation et contraintes générales.
- CLAUDE.md : instructions de travail pour Claude.
- Documentation/PROJECT_OVERVIEW.md : identité et règles de jeu.
- Documentation/TECHNICAL_DECISIONS.md : décisions techniques datées.
- Documentation/MULTIPLAYER_ARCHITECTURE.md : principes réseau initiaux.
- Documentation/ART_DIRECTION.md : direction artistique.
- Documentation/ASSET_PIPELINE.md : production et validation des assets.
- Documentation/CONTENT_ROADMAP.md : étapes de contenu.
- Documentation/TEST_STRATEGY.md : stratégie de tests.

Toute contradiction doit être résolue en mettant à jour les documents concernés. Le créateur reste l'autorité finale sur le game design.
