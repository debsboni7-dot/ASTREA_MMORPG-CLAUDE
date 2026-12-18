# ASTREA – Intégration du lot 1 de modèles 3D dans le prototype (v3)

Statut : **intégré dans une copie isolée du prototype, testé dans Chromium (rendu logiciel). Non testé sur téléphone réel. Rien n'a été poussé sur GitHub.**

## Protection appliquée (conditions du document de conception)
- Travail sur une copie : les archives `ASTREA_prototype_v2.zip` et `ASTREA_prototype_v2_1.zip` sont intactes (empreintes inchangées).
- Tests existants exécutés **avant** modification : 16 vérifications statiques et 19 tests, tous réussis. Résultats conservés dans `quality-control/reports/baseline/`.
- Mêmes tests exécutés **après** : voir `quality-control/reports/comparaison-avant-apres.md`. Aucune régression ; deux tests existants ont dû être adaptés (explications dans ce fichier).

## Ce qui a été ajouté ou modifié
| Fichier | Changement |
|---|---|
| `prototype/assets/models/` | 8 modèles GLB : personnage de base (mannequin Blender **provisoire**), maison, pont, 3 roches, porte, coffre |
| `src/core/layout.js` (nouveau) | Positions des 2 maisons, du pont et de 10 roches |
| `src/gameplay/props.js` (nouveau) | Chargement des modèles, placement, collisions simples (rectangles et cercles), surfaces praticables (plancher, marches, rampes du pont) |
| `src/gameplay/interaction.js` (nouveau) | Ouverture et fermeture des portes et coffres, message d'invite |
| `src/core/world.js` | Plateformes planes sous les bâtiments ; hauteur du terrain inchangée ailleurs |
| `src/gameplay/player.js` | Animations `Idle` / `Walk`, collisions, hauteur du sol sur les surfaces |
| `src/core/input.js`, `index.html` | Touche E et bouton tactile « Interagir » (visible seulement près d'une porte ou d'un coffre) |
| `src/main.js` | Démarrage asynchrone (le jeu démarre sans décor si le chargement échoue), sortie sRGB |
| `Tools/blender/` | Scripts Blender et textures sources qui régénèrent les modèles |

## Ce qui fonctionne (vérifié par test automatisé, Chromium)
- Les 8 modèles se chargent ; le décor est placé (2 maisons, 1 pont, 10 roches, 2 portes, 2 coffres).
- Le personnage utilise le modèle animé : `Idle` à l'arrêt, `Walk` en marchant.
- Une roche arrête le personnage. La porte fermée l'arrête ; ouverte (touche E), il entre et se tient à la hauteur du plancher, après les marches.
- Fermer la porte est refusé tant que le personnage est dans l'ouverture.
- Le couvercle du coffre s'ouvre (110°).
- Le pont : on monte la rampe jusqu'au tablier, on reste au sol sous l'arche, les parapets bloquent.
- Mobile émulé : le bouton « Interagir » n'apparaît que près de la porte et l'ouvre.

## Limites connues
- Les durées de test sont en images de jeu ; le rendu logiciel est lent (≈ 7 images/s). Les performances sur Android ne sont pas mesurées.
- Collisions simples : pas de collision avec les fenêtres, les cheminées ni les parapets des rampes ; rotations des bâtiments limitées à des multiples de 90°.
- Le personnage est un mannequin provisoire. Les personnages humains définitifs (7 races, masculin et féminin) ne sont pas encore faits.
- Pas de rivière sous le pont ; pas de contenu dans les coffres ni de serrures ; l'état ouvert/fermé n'est pas sauvegardé.
- Aucun combat n'est implémenté : le document de conception du combat n'a pas encore reçu votre approbation.
