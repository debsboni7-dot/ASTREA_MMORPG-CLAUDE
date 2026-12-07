# Pipeline de production des assets

## Étapes
1. Fiche de besoin : rôle gameplay, dimensions, plateforme, budget polygonal, contraintes d'animation.
2. Référence 2D : Higgsfield, avec validation artistique.
3. Génération 3D : Meshy, avec paramètres documentés.
4. Nettoyage : Blender (topologie, normales, UV, échelle, pivots, matériaux, rig).
5. Import Unreal : collisions, matériaux, LOD/Nanite selon pertinence, sockets et validation.
6. Tests en jeu : animation, éclairage, réseau si applicable, performances.
7. Traçabilité : source, licence, date, version, statut.

## Statuts
- IDEA : idée non produite.
- CONCEPT : référence visuelle.
- GENERATED : sortie brute d'un générateur.
- CLEANUP : nettoyage en cours.
- IN_ENGINE : importé dans Unreal.
- VALIDATED : vérifié dans le jeu.
- REJECTED : non retenu.

Aucun asset ne doit être marqué VALIDATED sans vérification réelle dans Unreal.
