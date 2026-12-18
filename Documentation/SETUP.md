# Démarrage depuis un téléphone

## Objectif
Tout le pilotage du projet doit être possible depuis un smartphone et un navigateur. Aucun logiciel desktop n'est requis pour le créateur.

## Outils de travail
- GitHub : dépôt et historique du code.
- Claude : développement, analyse et coordination.
- Higgsfield : concepts et références visuelles via le Web.
- Meshy : génération 3D via le Web, selon les fonctions disponibles.
- Environnement cloud/web : exécution, prévisualisation et tests du jeu.

## Choix du moteur
Le runtime de référence est Three.js r128, déjà utilisé dans `Prototype/v3.7/prototype/`. Le prototype doit être lancé via un serveur HTTP local/cloud, pas en ouvrant directement `index.html` depuis le système de fichiers.

La prochaine étape est de stabiliser ce socle et de mesurer son fonctionnement sur Chrome Android. Une migration vers Babylon.js, PlayCanvas ou un autre moteur n'est envisagée que si une comparaison reproductible démontre un bénéfice net.

La physique doit être isolée derrière une interface. Rapier.js est le moteur physique retenu pour les corps rigides et collisions, mais son intégration et ses performances restent à vérifier. Le serveur multijoueur et la base de données ne sont pas encore sélectionnés.

## Première étape
Stabiliser le prototype Three.js r128 existant, vérifier les tests Chromium, puis préparer le premier vertical slice connecté à un serveur autoritaire. Aucun mode solo ne sera considéré comme une version jouable finale.
