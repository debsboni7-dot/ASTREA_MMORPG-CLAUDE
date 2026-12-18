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


## Persistance des personnages v1

Le runtime fournit maintenant `PersistentCharacterProfileStore`, un adaptateur durable qui conserve :
- les personnages appartenant à chaque identifiant de joueur authentifié ;
- le profil validé de chaque personnage ;
- le personnage sélectionné par joueur.

Le runtime appelle automatiquement `initialize()` avant d'ouvrir le port HTTP lorsqu'un store qui expose cette méthode est injecté. Il appelle `flush()` à l'arrêt. La route HTTP de changement de personnage attend également la fin de l'écriture avant de confirmer la sélection.

Exemple d'intégration côté hôte :

```js
import { createAstreaMultiplayerRuntime } from "./src/server/astrea-multiplayer-runtime.js";
import { PersistentCharacterProfileStore } from "./src/server/persistent-character-profile-store.js";

const runtime = createAstreaMultiplayerRuntime({
  characterProfiles: new PersistentCharacterProfileStore({
    filePath: "./data/astrea-characters.json"
  })
});

await runtime.start({ host: "127.0.0.1", port: 3000 });
// Après vérification réelle de l'identité du joueur :
// runtime.characterProfiles.registerCharacter(playerId, trustedProfile);
// await runtime.characterProfiles.flush();
```

Les mutations du store restent synchrones pour préserver la compatibilité avec l'API actuelle. Un hôte qui enregistre ou supprime un personnage en dehors d'une route HTTP doit appeler `await characterProfiles.flush()` avant de considérer l'opération durable.

Cette étape rend les profils et sélections persistants dans le runtime lorsqu'on injecte cet adaptateur. Elle ne persiste pas encore les positions, inventaires, quêtes, économie, territoires, sessions ni l'état global du monde. Le stockage JSON reste mono-processus et doit être remplacé par un adaptateur transactionnel partagé avant un déploiement multi-instance.
