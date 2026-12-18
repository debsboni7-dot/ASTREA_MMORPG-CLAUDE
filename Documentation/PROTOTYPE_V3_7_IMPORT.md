# ASTREA prototype v3.7 - dossier d'intégration

Date de réception : 2026-12-18  
Archive source : `ASTREA_prototype_v3_7.zip`  
Branche de préparation : `integration/prototype-v3.7`

## Décision d'intégration

Le prototype v3.7 est conservé comme base technique de référence pour la prochaine tranche ASTREA. Il utilise Three.js r128 et contient une application web jouable, des scripts de production Blender, des modèles GLB, des contrôles qualité Playwright et un workflow GitHub Actions.

L'intégration est préparée dans une branche distincte. Aucun fichier de `main` n'a été remplacé ou supprimé.

## Inventaire vérifié de l'archive

L'archive contient 136 entrées ZIP, dont 115 fichiers et des entrées de dossiers. Taille totale décompressée annoncée par l'archive : 20 989 434 octets.

| Zone | Contenu |
|---|---|
| `prototype/` | Application web Three.js r128, code du monde, caméra, entrées, joueur, interactions, décors, UI, CSS, images de référence et modèles GLB |
| `quality-control/` | Scripts de vérification, tests Playwright, configuration Chromium, rapports JSON/Markdown et captures |
| `Tools/blender/` | Scripts Python de génération de modèles et textures sources |
| `.github/workflows/pages.yml` | Vérification automatisée et déploiement GitHub Pages |
| `INTEGRATION_LOT1.md` | Note d'intégration et limites connues du lot 1 |

### Modèles GLB présents

- `femme_walk.glb`
- `femme_idle.glb`
- `femme_meshy.glb`
- `human_base_male_01.glb`
- `house_medieval_01.glb`
- `bridge_stone_01.glb`
- `door_wood_01.glb`
- `chest_wood_01.glb`
- `rock_small_01.glb`
- `rock_medium_01.glb`
- `rock_large_01.glb`

## Vérifications documentaires

Le README du prototype indique explicitement que le runtime est Three.js r128, que les commandes tactiles et clavier sont prévues, et que la validation existante concerne Chromium headless, avec mobile émulé. Il précise que les performances réelles Android et iOS ne sont pas mesurées.

Le rapport `INTEGRATION_LOT1.md` décrit les interactions, collisions et animations validées dans une copie de travail. Il précise également les limites : mannequin provisoire, collisions simplifiées, état des portes/coffres non persistant, absence de combat et absence de test sur téléphone réel.

Les résultats de test présents dans l'archive sont des rapports historiques fournis avec celle-ci. Ils ne sont pas présentés comme une nouvelle exécution effectuée pendant cette importation.

## Politique de conservation et limites du transfert

- L'archive originale est conservée comme source immuable.
- Les chemins du prototype seront isolés sous `Prototype/v3.7/` afin d'éviter les collisions avec les dossiers documentaires et d'assets déjà présents sur `main`.
- Le workflow fourni restera d'abord un fichier de référence dans le dossier isolé. Il ne sera pas activé automatiquement depuis son emplacement imbriqué.
- Aucun workflow GitHub Pages existant ne sera remplacé.
- Les gros fichiers binaires (GLB, JPG et PNG) doivent être transférés sans conversion ni corruption. L'interface GitHub disponible dans cette session ne fournit pas de transfert direct de fichiers locaux binaires : ce commit ne prétend donc pas contenir ces fichiers ni l'application exécutable.
- Aucun fichier du dépôt principal n'est écrasé à cette étape.

## Étapes suivantes

1. Transférer les sources textuelles du prototype dans `Prototype/v3.7/`.
2. Transférer les modèles GLB et images binaires à l'identique, en vérifiant leurs tailles et empreintes SHA-256.
3. Ajouter un point d'entrée de démonstration sans modifier le déploiement existant.
4. Exécuter les contrôles statiques et Playwright sur le contenu effectivement importé.
5. Tester sur un véritable appareil Android avant toute affirmation de performance mobile.
6. Après validation, ouvrir une Pull Request vers `main`.

## Statut

- [x] Archive reçue et inventaire ZIP inspecté.
- [x] Contrôle statique local de l'archive : 43/43 vérifications réussies.
- [x] Vérification syntaxique Node.js des fichiers JS/MJS et compilation syntaxique Python réussies.
- [x] Branche d'intégration isolée créée.
- [x] Aucun fichier existant de `main` modifié.
- [x] Archive ZIP testée : aucun membre corrompu.
- [x] SHA-256 de l'archive calculé et enregistré.
- [x] Contrôles statiques exécutés localement : 43/43 réussis.
- [ ] Sources et assets importés dans le dépôt GitHub.
- [ ] Tests Chromium réexécutés depuis le dépôt intégré.
- [ ] Déploiement de démonstration validé.

## Résultat de la tentative de transfert

Le transfert des fichiers vers GitHub n'a pas pu être réalisé depuis cet environnement : le connecteur GitHub disponible sait créer des fichiers texte et des objets Git, mais ne fournit pas de mécanisme de téléversement direct depuis le système de fichiers local pour les 115 fichiers binaires et sources de cette archive. La connexion Git directe depuis le conteneur n'est pas disponible non plus. La branche contient donc uniquement le présent dossier d'intégration et le manifeste SHA-256, pas le prototype lui-même. Aucun faux import ni fichier binaire factice n'a été ajouté.

Les 43 contrôles statiques ont été exécutés sur l'archive extraite localement avec Node.js 22.16.0. Les tests Playwright/Chromium n'ont pas été relancés dans cet environnement. Les rapports de tests fournis dans l'archive restent des résultats historiques, non une nouvelle validation.
