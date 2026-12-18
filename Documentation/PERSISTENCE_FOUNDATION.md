# ASTREA MMORPG — Fondation de persistance v1

## Livré dans cette tranche

Le runtime possède désormais un adaptateur de persistance JSON versionné destiné au développement local et aux déploiements mono-processus :

- enveloppe de snapshot avec identifiant de format, version de schéma, révision et horodatage ;
- écriture temporaire, synchronisation du fichier puis renommage atomique ;
- limite de taille configurable ;
- contrôle optimiste de révision pour refuser les écritures obsolètes ;
- sérialisation des écritures concurrentes dans une même instance ;
- tests de restauration, de corruption, de version incompatible et de conflit.

## Limites connues

Cet adaptateur n'est **pas** une base de données de production et ne garantit pas la coordination entre plusieurs processus ou plusieurs serveurs. Il sert de première implémentation testable derrière une frontière remplaçable. Avant une alpha persistante, il faudra choisir une base transactionnelle, écrire un adaptateur correspondant, définir les migrations, les sauvegardes/restaurations et les tests de panne.

Le runtime multijoueur actuel conserve encore plusieurs données en mémoire. Cette tranche ne prétend donc pas rendre les comptes, personnages ou le monde durable après redémarrage : elle livre le premier composant de stockage générique, qui devra ensuite être branché aux dépôts de personnages et à l'état du monde.

## Exécution des tests

Depuis le dossier `Runtime/` :

```sh
npm test
```
