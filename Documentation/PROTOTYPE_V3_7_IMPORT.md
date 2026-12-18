# ASTREA prototype v3.7 — dossier d'intégration

Date : 2026-12-18  
Dépôt : `debsboni7-dot/ASTREA_MMORPG-CLAUDE`  
Branche : `integration/prototype-v3.7`  
Chemin : `Prototype/v3.7/`

## Source vérifiée

- Archive : `ASTREA_prototype_v3_7.zip`
- Taille : 19 232 556 octets
- SHA-256 : `dd6dcda51a0892a48f8f099e47b7dfabc8a9cec248319e0eb6ea6986274cd7ae`
- Test ZIP : aucun membre corrompu
- Inventaire : 136 entrées ZIP, dont exactement 115 fichiers
- Taille décompressée annoncée : 20 989 434 octets

## Résultat de l'import GitHub

**Import complet vérifié.**

Les 115 fichiers de l'archive sont présents sous `Prototype/v3.7/`. La comparaison automatisée entre le contenu ZIP et l'arborescence GitHub a confirmé :

- 115 fichiers attendus ;
- 115 fichiers suivis ;
- 0 fichier manquant ;
- 0 fichier supplémentaire dans le dossier importé.

Les 19 rapports et captures auparavant exclus par le `.gitignore` ont été restaurés explicitement. La synchronisation a été exécutée par le workflow GitHub Actions `Synchronize ASTREA v3.7 archive`, run [50295728497](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions/runs/50295728497), terminé avec succès.

## Contenu importé

- Application web Three.js r128 : monde, caméra, contrôles, personnage, interactions et interface.
- 11 modèles GLB.
- 26 textures JPG.
- 7 références visuelles JPG.
- 2 maquettes UI JPG.
- Scripts Blender Python et outils de build.
- 44 tests Playwright, scripts de contrôle, rapports et captures.
- Workflow Pages conservé dans le dossier du prototype ; il n'a pas remplacé le workflow racine du dépôt.

Les 46 ressources visuelles sont inscrites dans `Assets_Source/Asset_Registry.csv`. Les provenances, licences et attributions inconnues restent marquées « à vérifier » : l'import dans Git ne constitue pas une validation des droits de redistribution.

## Vérification Git LFS

Les fichiers binaires sont stockés par Git LFS. Trois objets représentatifs ont été téléchargés depuis GitHub et vérifiés comme vrais fichiers, pas seulement comme pointeurs LFS :

| Fichier | Taille reçue | Signature |
|---|---:|---|
| `femme_walk.glb` | 4 973 948 octets | `glTF` |
| `ref01.jpg` | 178 555 octets | JPEG |
| `stone_wall_albedo.jpg` | 30 858 octets | JPEG |

SHA-256 de `femme_walk.glb` : `0eb22993128969b1f03f8af36325d75f26a8394767349ca26b135b772347db08`.

## Contrôles qualité

- Contrôles statiques Node : **43/43 réussis**.
- Syntaxe JS/MJS et Python : vérifiée dans le contrôle initial.
- Première exécution Chromium/Playwright : 34/44 tests réussis. Les 10 échecs venaient de deux tests obsolètes : l'assertion des colliders du décor (10 attendus contre 119 générés) et des tests UI qui contournaient le menu principal. Les tests ont été corrigés.
- Nouvelle exécution GitHub Actions [50297460477](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions/runs/50297460477) : **44/44 tests Chromium réussis, aucun test sauté**, en 7,1 minutes. Les contrôles statiques sont également à **43/43**.
- [Rapports et captures de cette exécution](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions/runs/50297460477/artifacts/17227716573).
- Les rapports de test contenus dans l'archive sont des résultats historiques et ne remplacent pas une nouvelle exécution.
- Aucune validation sur appareil Android physique n'a été effectuée.

Les campagnes de validation sont consultables dans [GitHub Actions](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions). La synchronisation des fichiers est terminée ; la validation navigateur corrigée reste un point bloquant avant fusion.

## Limites fonctionnelles connues du lot v3.7

Le prototype constitue une base technique web, pas un MMORPG complet. Il reste notamment à développer ou valider :

- serveur autoritaire et connexion multijoueur ;
- comptes, personnages persistants et sauvegardes ;
- combat et magie complets ;
- persistance des portes, coffres et états du monde ;
- simulation universelle AUC/AUP/AUBE/AUCO/AUE ;
- performances sur appareil Android réel.

Le mannequin actuel est provisoire et les collisions sont simplifiées. Ces limites sont conservées comme tâches de développement, pas masquées par l'import.

## Protection de main

La branche `main` n'a été ni modifiée ni fusionnée. Le prototype et les documents consolidés restent sur `integration/prototype-v3.7`. Aucune Pull Request n'est fusionnée à ce stade.

## Checklist

- [x] Archive originale vérifiée par SHA-256.
- [x] 115/115 fichiers importés et comparés.
- [x] 19 rapports/captures restaurés.
- [x] Modèles et textures stockés via Git LFS.
- [x] Trois objets LFS réels téléchargés et vérifiés.
- [x] 46 ressources visuelles inscrites au registre.
- [x] Contrôles statiques : 43/43.
- [x] Nouvelle campagne Chromium/Playwright : 44/44 réussis, 0 ignoré.
- [x] Deux causes de tests obsolètes corrigées et retestées.
- [ ] Validation sur appareil Android physique.
- [ ] Revue finale puis Pull Request vers `main`.
