# Instructions de travail pour Claude

## Mission
Construire ASTREA progressivement comme un MMORPG jouable sous Unreal Engine 5, en préservant les décisions du créateur.

## Avant toute modification
1. Lire README.md et les documents de Documentation/.
2. Inspecter l'état réel du dépôt et les fichiers existants.
3. Vérifier les versions et outils réellement disponibles.
4. Présenter les changements importants avant toute décision qui modifie le game design.

## Architecture et qualité
- Garder les systèmes modulaires, documentés et testables.
- Préférer les systèmes natifs Unreal (Gameplay Framework, Enhanced Input, Gameplay Ability System si pertinent).
- Séparer données, logique, présentation et contenu.
- Prévoir dès le départ la réplication réseau et l'autorité serveur pour les systèmes multijoueurs.
- Ne pas prétendre qu'un MMORPG à très grande échelle est opérationnel avant des tests de charge et une architecture serveur démontrée.
- Ne pas inventer de résultats de compilation, de tests ou de génération d'assets.

## Pipeline d'assets
1. Définir le besoin et les contraintes techniques.
2. Produire une référence conceptuelle avec Higgsfield.
3. Générer ou préparer l'asset 3D avec Meshy.
4. Contrôler topologie, échelle, UV, matériaux, rig et animations dans Blender.
5. Importer dans Unreal et vérifier collisions, matériaux, LOD et performances.
6. Enregistrer la provenance, la licence et le statut de validation.

## Contenu interdit
- Pas de voix off, narration vocale, dialogue parlé.
- Pas de cinématiques ni vidéos pré-rendues.
- Pas de personnages ou environnements placeholders présentés comme assets finaux.
- Pas d'armes d'hast.

## Sécurité Git
- Ne jamais committer de secrets, tokens ou clés API.
- Utiliser Git LFS pour les fichiers binaires volumineux après vérification de sa configuration.
- Ne pas ajouter les builds, caches Unreal, fichiers temporaires ou données locales.
- Faire des commits petits, descriptifs et vérifiables.

## Validation
Toute tâche doit se terminer par : fichiers modifiés, vérifications réellement exécutées, résultats, limites connues et prochaine étape recommandée.
