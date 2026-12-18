# Rapport de vérification ASTREA – prototype

Généré le : 2026-12-14T07:57:40.212Z
Début de l'exécution Playwright : 2026-12-14T07:55:35.965Z

## Statut général : VALIDÉ

- VALIDÉ : tous les tests obligatoires ont réussi et aucun n'a été sauté.
- PARTIELLEMENT VALIDÉ : certains tests n'ont pas pu être exécutés, ou des résultats manquent.
- ÉCHEC : au moins un test obligatoire a échoué.

## Sources de résultats
- reports/static-check.json : présent
- résultats Playwright détaillés (reports/results*.json) : présent (results-desktop-assets.json, results-desktop-menus.json, results-desktop-proto.json, results-mobile-proto.json)
- reports/perf.json : présent

## Vérifications statiques
41/41 réussies, 0 échouée(s).

## Tests navigateur (Chromium / Playwright)
Réussis : 32 · Échoués : 0 · Non exécutés : 0

| Test | Profil | Résultat |
|---|---|---|
| décor : modèles chargés, placés et enregistrés | desktop | RÉUSSI |
| personnage : modèle GLB animé (Idle au repos, Walk en marchant) | desktop | RÉUSSI |
| collision : une roche arrête le personnage | desktop | RÉUSSI |
| maison : porte fermée bloque, ouverte laisse passer, plancher et marches | desktop | RÉUSSI |
| porte : fermeture refusée dans l'ouverture, acceptée ensuite | desktop | RÉUSSI |
| coffre : ouverture du couvercle | desktop | RÉUSSI |
| pont : monter la rampe jusqu'au tablier, rester dessous en passant sous l'arche, parapets | desktop | RÉUSSI |
| captures et mesures de rendu du monde avec décor | desktop | RÉUSSI |
| échelle : personnage à 1,78 m, porte ≈ 2 m, maison entre 3 et 5 fois le personnage | desktop | RÉUSSI |
| menu principal : maquette affichée, Boutique désactivée, Jouer ouvre la sélection | desktop | RÉUSSI |
| sélection : cinq personnages de la maquette, Créer et Supprimer désactivés | desktop | RÉUSSI |
| sélection : Retour revient au menu principal | desktop | RÉUSSI |
| chargement : l'écran de chargement s'affiche puis le jeu démarre | desktop | RÉUSSI |
| chargement sans erreur JavaScript | desktop | RÉUSSI |
| moteur 3D initialisé avec WebGL | desktop | RÉUSSI |
| le monde 3D s'affiche (capture non uniforme) | desktop | RÉUSSI |
| le personnage est présent et visible à l'écran | desktop | RÉUSSI |
| déplacement clavier (W) et orientation relative à la caméra | desktop | RÉUSSI |
| caméra : rotation par glissement et zoom à la molette | desktop | RÉUSSI |
| caméra suit le personnage et reste au-dessus de lui | desktop | RÉUSSI |
| GLB du personnage absent : le placeholder reste, sans erreur bloquante | desktop | RÉUSSI |
| performance : FPS mesuré dans cet environnement | desktop | RÉUSSI |
| chargement sans erreur JavaScript | mobile | RÉUSSI |
| moteur 3D initialisé avec WebGL | mobile | RÉUSSI |
| le monde 3D s'affiche (capture non uniforme) | mobile | RÉUSSI |
| le personnage est présent et visible à l'écran | mobile | RÉUSSI |
| déplacement clavier (W) et orientation relative à la caméra | mobile | RÉUSSI |
| caméra : rotation par glissement et zoom à la molette | mobile | RÉUSSI |
| caméra suit le personnage et reste au-dessus de lui | mobile | RÉUSSI |
| joystick tactile déplace le personnage (mobile) | mobile | RÉUSSI |
| GLB du personnage absent : le placeholder reste, sans erreur bloquante | mobile | RÉUSSI |
| performance : FPS mesuré dans cet environnement | mobile | RÉUSSI |

## Échecs
Aucun.

## Performance mesurée (environnement de test uniquement)
- desktop (1280x720) : 7 FPS, 43560 triangles
- mobile (390x844) : 15 FPS, 43560 triangles

> Rendu logiciel (SwiftShader) sans GPU : ces FPS ne représentent pas un téléphone.

## Captures d'écran
Dossier `quality-control/screenshots/`. Générées uniquement quand Chromium a réellement tourné.

## Limites
- Chromium uniquement. Safari iOS, Firefox et appareils réels non couverts.
- Les collisions ne sont pas implémentées et ne sont pas testées.
- Textures et modèles GLB réels absents : seul le comportement sans GLB est testé.
