# ASTREA MMORPG — Plan technique d'implémentation

> Ce document transforme MASTER_ARCHITECTURE.md en ordre de développement concret. Il décrit les étapes à réaliser, leurs dépendances et leurs critères d'acceptation. Il ne signifie pas que ces fonctionnalités sont déjà développées.

## 1. Règle d'exécution

Construire un jeu jouable par petites tranches verticales. À chaque étape, le dépôt doit rester dans un état compréhensible et vérifiable.

Ordre obligatoire :
1. auditer le dépôt et choisir un runtime adapté au smartphone ;
2. obtenir une scène 3D web jouable et stable ;
3. ajouter un personnage contrôlable et les interactions ;
4. ajouter la première boucle de combat ;
5. établir le serveur autoritaire et la persistance ;
6. ajouter la progression et le contenu ;
7. construire les systèmes universels et le monde vivant ;
8. étendre les régions et la capacité après mesures.

Ne pas commencer les systèmes politiques, économiques, écologiques complexes ou les inventions libres avant d'avoir une boucle de jeu stable, une persistance fiable et des tests réseau.

## 2. Étape préalable — Audit du dépôt

Avant de coder :
- inventorier tous les fichiers et sous-dossiers, notamment les assets déjà déposés ;
- vérifier les formats, tailles, licences, versions et statuts dans Asset_Registry.csv ;
- repérer les éventuels prototypes, scripts, scènes, dépendances et workflows GitHub Actions ;
- identifier les éléments réellement exécutables et ceux qui sont seulement documentaires ;
- repérer les fichiers manquants ou les liens d'assets cassés ;
- ne pas écraser, déplacer ou supprimer les assets existants sans raison et sans trace.

Livrable : Documentation/REPOSITORY_AUDIT.md avec inventaire, preuves, risques et décisions ouvertes.

Critère de sortie : l'équipe sait précisément ce qui existe déjà, ce qui fonctionne, ce qui est incomplet et ce qui reste conceptuel.

## 3. Étape préalable — Sélection du moteur/runtime

Le moteur est volontairement non décidé dans le dépôt. Ne pas prendre une décision sur la seule popularité d'un moteur.

Comparer au minimum :
- Three.js ;
- Babylon.js ;
- PlayCanvas ;
- toute autre solution web/cloud pertinente identifiée pendant l'audit.

Évaluer chaque candidat sur :
1. jouabilité dans Chrome Android ;
2. qualité 3D et gestion des scènes ;
3. import GLB/glTF, armatures et animations ;
4. contrôles tactiles et caméra troisième personne ;
5. streaming d'environnements et niveaux de détail ;
6. multijoueur temps réel et serveur dédié ;
7. automatisation du build et tests navigateur ;
8. ergonomie pour Claude et développement depuis téléphone ;
9. compatibilité avec un Blender exécuté uniquement dans un environnement cloud, si ce pipeline est disponible ;
10. coût et facilité d'exploitation.

Faire un prototype technique court avec le candidat le mieux noté : charger une scène, afficher un modèle GLB, déplacer une caméra, gérer une entrée tactile et ouvrir le build dans Chrome Android.

Livrable : Documentation/ENGINE_EVALUATION.md avec tableau comparatif, prototype, limites, coût estimé et recommandation motivée.

Critère de sortie : choix documenté après test réel. Le créateur conserve le dernier mot sur ce choix. Ne pas installer une dépendance lourde ni lancer un service payant sans accord.

## 4. Fondation du projet technique

Une fois le runtime validé :
- établir la structure de code conforme aux conventions du moteur ;
- fixer les versions des dépendances ;
- définir les environnements développement, test et production ;
- configurer le build web et son hébergement de prévisualisation ;
- configurer les contrôles qualité et tests automatisés ;
- ajouter une scène de démarrage minimale ;
- documenter comment Claude modifie, lance, teste et publie le projet.

Ne pas créer une architecture de microservices à ce stade. Le serveur doit commencer comme une application modulaire unique, séparée du client.

Critères :
- installation reproductible dans l'environnement choisi ;
- build web réussi ;
- scène de démarrage chargée sur Chrome Android ;
- aucune clé secrète dans le dépôt ;
- procédure de reprise documentée.

## 5. Vertical slice 1 — Déplacement et monde

Objectif : entrer dans une petite zone du continent Astrea et se déplacer librement.

Fonctions :
- une scène extérieure légère représentant une vallée/plaine de départ ;
- terrain, ciel, éclairage, végétation et quelques éléments de décor ;
- un personnage temporaire correctement orienté ;
- caméra troisième personne ;
- marche, course, rotation et saut si le contrôleur le permet ;
- commandes tactiles adaptées au téléphone ;
- collision de base avec le sol et les obstacles ;
- chargement et affichage de l'interface minimale.

Ne pas créer le continent complet. La zone est un terrain de validation du rendu, des déplacements et des performances.

Critères :
- le personnage ne tombe pas à travers le terrain ;
- le joystick et les boutons répondent sans inversion ;
- caméra et personnage restent contrôlables sur écran tactile ;
- les commandes clavier peuvent rester disponibles pour le test navigateur ;
- la scène fonctionne après rechargement ;
- performance mesurée sur l'appareil cible, avec les réglages et limites consignés.

## 6. Vertical slice 2 — Personnage et équipement

Fonctions :
- intégrer un modèle de personnage validé depuis le pipeline d'assets ;
- vérifier l'échelle, l'orientation, le squelette et les animations ;
- ajouter les animations de déplacement temps réel ;
- préparer la structure de personnalisation sans construire immédiatement toutes les races ;
- afficher un équipement simple ;
- définir les données du personnage séparément du modèle visuel.

Commencer avec une seule race et un seul personnage. Les six autres races seront ajoutées lorsque le système de personnage et ses données seront stables.

Critères :
- modèle et animations fonctionnent dans le runtime ;
- pas de déformation majeure du squelette ;
- équipement attaché aux bons points ;
- les données de personnage ne dépendent pas du nom du fichier 3D ;
- remplacement du modèle possible sans réécrire le contrôleur.

## 7. Vertical slice 3 — Interaction et boucle de jeu minimale

Fonctions :
- cibler un objet interactif ;
- afficher une indication d'interaction ;
- ramasser une ressource ;
- ajouter et retirer un objet d'un inventaire simple ;
- afficher la quantité ;
- utiliser une ressource sur une interaction autorisée.

Critères :
- règles d'inventaire centralisées ;
- aucune duplication par double clic ou latence ;
- feedback visuel clair ;
- inventaire séparé de l'interface ;
- tests de quantités, limites et objets invalides.

## 8. Vertical slice 4 — Combat et magie

Commencer avec un ennemi simple et une seule arme autorisée, puis une compétence magique.

Fonctions :
- ciblage et portée ;
- attaque de base ;
- dégâts, défense, santé et mort ;
- réaction et animation de l'ennemi ;
- une compétence magique avec coût, portée, temps de recharge et effet ;
- affichage de santé et feedback de combat ;
- première base de données des armes, attributs et compétences.

Ne pas implémenter simultanément les neuf écoles, toutes les races et tous les ennemis. Le but est de valider une boucle de combat complète.

Critères :
- dégâts reproductibles et testables ;
- règles de combat hors de l'interface ;
- validation côté serveur dès que le serveur de jeu existe ;
- aucune attaque ne peut être déclenchée hors portée ou sans ressource ;
- effets visuels lisibles sur téléphone.

## 9. Vertical slice 5 — Serveur et multijoueur

Le multijoueur est une exigence fondamentale, mais doit être ajouté après validation de la boucle solo technique.

Première version :
- connexion de deux clients ;
- création ou chargement d'un personnage ;
- déplacement répliqué ;
- visibilité des autres joueurs ;
- interactions de base ;
- reconnexion après perte de réseau.

Ensuite :
- serveur autoritaire pour combat, santé, inventaire, butin et progression ;
- synchronisation des états ;
- validation des commandes client ;
- limitation des fréquences et tailles de messages ;
- gestion des déconnexions ;
- journalisation et gestion d'erreurs.

Critères :
- deux clients peuvent se voir et se déplacer dans la même zone ;
- un client ne peut pas s'attribuer des objets, dégâts, XP ou monnaie ;
- perte de connexion et reconnexion ne corrompent pas l'état ;
- latence et fréquence de mise à jour sont mesurées ;
- résultats reproductibles avec environnement de test décrit.

## 10. Vertical slice 6 — Persistance et progression

Fonctions :
- sauvegarde du personnage ;
- position de retour sûre ;
- inventaire et équipement ;
- niveau, expérience et compétences ;
- progression par utilisation des compétences ;
- règle de conservation de l'expérience à la mort ;
- version des données et migration.

Critères :
- les données persistent après fermeture de session ;
- les transactions importantes sont atomiques ;
- les sauvegardes peuvent être restaurées en environnement de test ;
- les anciennes versions disposent d'une stratégie de migration ;
- tests contre duplication et perte de données.

## 11. Systèmes universels — ordre de construction

Ne pas tout lancer d'un coup. Développer les systèmes dans cet ordre de dépendance :

### Lot A — Objets et matériaux
1. registre d'objets et définitions data-driven ;
2. propriétés physiques simples ;
3. matériaux et inventaire de composants ;
4. transformations et recettes ;
5. fabrication, durabilité et réparation.

### Lot B — Interactions émergentes
1. catalogue d'actions approuvées ;
2. graphe déclencheur/conditions/actions ;
3. validation des graphes ;
4. limites de calcul et sandbox ;
5. créations des joueurs, tests et versions ;
6. plans, partage, droits et licences.

### Lot C — Monde vivant
1. ressources et récolte ;
2. cycles simples de végétation ;
3. faune et créatures ;
4. besoins et routines PNJ ;
5. simulation agrégée des zones éloignées ;
6. événements et changements persistants.

### Lot D — Société
1. commerce et contrats ;
2. professions et chaînes de production ;
3. guildes et communautés ;
4. propriété et permissions ;
5. lois, justice et recours ;
6. gouvernance, diplomatie et conflits.

Chaque lot exige des tests de persistance, de sécurité et de performance avant de devenir une partie permanente du monde.

## 12. Monde et contenus — ordre d'expansion

1. terminer une petite zone du continent Astrea ;
2. étendre progressivement villages, routes, ressources et créatures ;
3. ajouter les autres zones d'Astrea ;
4. ajouter les systèmes nécessaires au gameplay avant de créer les cinq continents complets ;
5. ouvrir Van, Burg, Night et Noir lorsque le streaming, la sauvegarde et les outils de contenu sont stables.

Les continents doivent être des régions de données et de contenu, pas des copies de code spécifiques à chaque continent.

## 13. Performance et montée en charge

Objectifs de test :
- appareils Android modestes et appareils plus puissants ;
- chargement initial et transitions de zones ;
- mémoire, CPU, GPU et réseau ;
- nombre d'acteurs et d'objets actifs ;
- taille des messages réseau ;
- fréquence des sauvegardes ;
- coût des simulations par zone.

Ajouter niveaux de détail, instancing, culling, streaming, budgets de simulation et simulation agrégée. Les objectifs de très grande population sont des objectifs à long terme et ne doivent pas être annoncés comme acquis sans tests de charge.

## 14. Définition de « terminé »

Une tâche est terminée uniquement si :
- le code ou document est dans le bon dépôt et la bonne branche ;
- les changements sont limités et relisibles ;
- les tests pertinents ont été réellement exécutés ;
- le résultat visuel est vérifié dans le navigateur lorsque la tâche est visuelle ;
- les limites et tests non exécutés sont signalés ;
- les documents et registres concernés sont mis à jour ;
- aucun asset ou fonctionnalité n'est marqué validé sans preuve.

## 15. Première tâche à exécuter après ce plan

**Tâche 1 : audit complet du dépôt et inventaire des assets.**

Ne pas commencer par écrire le moteur du jeu. Lire le dépôt, produire REPOSITORY_AUDIT.md, identifier les assets déjà disponibles et vérifier les workflows. Puis préparer ENGINE_EVALUATION.md à partir des contraintes réelles et du prototype de comparaison.

Cette première tâche ne doit supprimer ni déplacer aucun fichier existant.
