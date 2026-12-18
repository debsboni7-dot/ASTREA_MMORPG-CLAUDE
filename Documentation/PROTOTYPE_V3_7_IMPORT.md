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
- [ ] Import exhaustif des 115 fichiers de l'archive : le code et les assets sont présents, mais 19 captures/rapports historiques ont été ignorés par le .gitignore. Le workflow a été corrigé pour les restaurer avec git add -f.
- [ ] Tests Chromium réexécutés depuis le dépôt intégré.
- [ ] Déploiement de démonstration validé.

## Résultat de l'importation GitHub

L'importation principale a été effectuée dans integration/prototype-v3.7 sous Prototype/v3.7/. Le contrôle de l'arborescence a révélé 96 fichiers suivis sur les 115 fichiers de l'archive : 19 captures d'écran et rapports historiques étaient exclus par le .gitignore du prototype. Le workflow a été corrigé pour les extraire à chaque exécution et les ajouter explicitement avec git add -f. L'import exhaustif n'est donc pas encore déclaré terminé avant la fin de cette synchronisation.

Contrôle LFS : le fichier femme_walk.glb possède un pointeur Git LFS dont l'objet réel a été téléchargé avec succès depuis media.githubusercontent.com. Taille reçue : 4 973 948 octets ; signature glTF valide ; SHA-256 de l'objet : 0eb22993128969b1f03f8af36325d75f26a8394767349ca26b135b772347db08.

Le registre `Assets_Source/Asset_Registry.csv` contient maintenant 46 entrées pour les modèles GLB, références visuelles, maquettes UI et textures de l'archive. Les licences, attributions et outils sources sont explicitement marqués « à vérifier » : leur présence dans l'archive ne vaut pas validation de droits. Trois objets LFS ont été téléchargés et contrôlés par signature : GLB `femme_walk.glb` (4 973 948 octets), image `ref01.jpg` (178 555 octets) et texture `stone_wall_albedo.jpg` (30 858 octets).

Les 43 contrôles statiques locaux de l'archive ont réussi. Les rapports historiques Chromium ne remplacent pas une nouvelle exécution. Le workflow GitHub Actions doit synchroniser les 19 fichiers manquants puis exécuter les contrôles Chromium ; aucun succès navigateur ne doit être annoncé avant son résultat final.

La branche main reste inchangée. La fusion ne doit intervenir qu'après import exhaustif, tests et revue des différences.
