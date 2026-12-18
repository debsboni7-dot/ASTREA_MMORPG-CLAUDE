# Rapport de vérification ASTREA – prototype

Généré le : 2026-12-13T05:05:55.143Z
Début de l'exécution Playwright : 2026-12-13T05:04:45.891Z

## Statut général : VALIDÉ

- VALIDÉ : tous les tests obligatoires ont réussi et aucun n'a été sauté.
- PARTIELLEMENT VALIDÉ : certains tests n'ont pas pu être exécutés, ou des résultats manquent.
- ÉCHEC : au moins un test obligatoire a échoué.

## Sources de résultats
- reports/static-check.json : présent
- reports/results.json (résultats Playwright détaillés) : présent
- reports/perf.json : présent

## Vérifications statiques
16/16 réussies, 0 échouée(s).

## Tests navigateur (Chromium / Playwright)
Réussis : 19 · Échoués : 0 · Non exécutés : 0

| Test | Profil | Résultat |
|---|---|---|
| chargement sans erreur JavaScript | desktop | RÉUSSI |
| moteur 3D initialisé avec WebGL | desktop | RÉUSSI |
| le monde 3D s'affiche (capture non uniforme) | desktop | RÉUSSI |
| le personnage est présent et visible à l'écran | desktop | RÉUSSI |
| déplacement clavier (W) et orientation relative à la caméra | desktop | RÉUSSI |
| caméra : rotation par glissement et zoom à la molette | desktop | RÉUSSI |
| caméra suit le personnage et reste au-dessus de lui | desktop | RÉUSSI |
| GLB absent : le placeholder reste, sans erreur bloquante | desktop | RÉUSSI |
| performance : FPS mesuré dans cet environnement | desktop | RÉUSSI |
| chargement sans erreur JavaScript | mobile | RÉUSSI |
| moteur 3D initialisé avec WebGL | mobile | RÉUSSI |
| le monde 3D s'affiche (capture non uniforme) | mobile | RÉUSSI |
| le personnage est présent et visible à l'écran | mobile | RÉUSSI |
| déplacement clavier (W) et orientation relative à la caméra | mobile | RÉUSSI |
| caméra : rotation par glissement et zoom à la molette | mobile | RÉUSSI |
| caméra suit le personnage et reste au-dessus de lui | mobile | RÉUSSI |
| joystick tactile déplace le personnage (mobile) | mobile | RÉUSSI |
| GLB absent : le placeholder reste, sans erreur bloquante | mobile | RÉUSSI |
| performance : FPS mesuré dans cet environnement | mobile | RÉUSSI |

## Échecs
Aucun.

## Performance mesurée (environnement de test uniquement)
- desktop (1280x720) : 10 FPS, 32816 triangles
- mobile (390x844) : 17 FPS, 32816 triangles

> Rendu logiciel (SwiftShader) sans GPU : ces FPS ne représentent pas un téléphone.

## Captures d'écran
Dossier `quality-control/screenshots/`. Générées uniquement quand Chromium a réellement tourné.

## Limites
- Chromium uniquement. Safari iOS, Firefox et appareils réels non couverts.
- Les collisions ne sont pas implémentées et ne sont pas testées.
- Textures et modèles GLB réels absents : seul le comportement sans GLB est testé.
