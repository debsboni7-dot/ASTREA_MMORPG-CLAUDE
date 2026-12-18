 # ASTREA MMORPG — Audit du dépôt

> **AVERTISSEMENT : AUDIT HISTORIQUE.** Ce document décrit exclusivement la branche `main` au commit `478898e74743da0f0d033eabec74a27f225ebb89`, avant l'import du prototype v3.7. Ses constats « aucun runtime », « aucun asset » et « aucun test » ne décrivent plus la branche `integration/prototype-v3.7`. Pour l'état actuel, consulter `MASTER_ARCHITECTURE.md`, `ARCHITECTURE_CONSOLIDATED.md` et `PROTOTYPE_V3_7_IMPORT.md`.

- **Dépôt :** `debsboni7-dot/ASTREA_MMORPG-CLAUDE`
- **Branche auditée :** `main`
- **Commit de référence :** `478898e74743da0f0d033eabec74a27f225ebb89`
- **Date de l'audit :** 2026-12-18
- **Méthode :** inspection de l'arborescence Git complète (170 entrées, sans troncature) et lecture des fichiers de référence et des documents techniques disponibles.
- **Portée :** audit statique du contenu versionné. Aucun lancement du jeu, build, test navigateur ou test sur appareil n'a été effectué.

## 1. Résumé exécutif — photographie historique de main

**État constaté : fondations documentaires et organisationnelles présentes ; runtime et contenu jouable non présents dans ce dépôt à ce commit.**

L'arborescence contient 170 entrées : 79 dossiers et 91 fichiers. Les fichiers se répartissent en 85 fichiers Markdown, un CSV de registre d'assets, trois fichiers `.gitkeep`, un `.gitignore` et un `.gitattributes`.

Aucun fichier de code source, manifeste de dépendances, scène de jeu, projet de moteur, modèle 3D, texture, animation, audio, build ou test automatisé n'apparaît dans l'arborescence auditée. Le registre d'assets existe, mais il ne contient que sa ligne d'en-tête.

Conséquence : le dépôt sert actuellement de socle de conception, de documentation et de classement. Il ne permet pas encore de lancer ASTREA.

## 2. Inventaire vérifié

| Domaine | État | Preuve observée |
|---|---|---|
| Documentation du projet | EXISTING | `README.md`, `CLAUDE.md` et `Documentation/` |
| Architecture maître | EXISTING | `Documentation/MASTER_ARCHITECTURE.md` |
| Plan d'implémentation | EXISTING | `Documentation/IMPLEMENTATION_PLAN.md` |
| Direction artistique | EXISTING | `Documentation/ART_DIRECTION.md` |
| Pipeline d'assets | EXISTING | `Documentation/ASSET_PIPELINE.md` |
| Organisation des assets | EXISTING | Arborescence `Assets_Source/` et fichiers README de catégories |
| Registre d'assets | PARTIAL | `Assets_Source/Asset_Registry.csv` contient l'en-tête, aucune entrée d'asset |
| Fichiers d'assets réels | UNKNOWN / ABSENTS DU COMMIT AUDITÉ | Aucun fichier GLB, glTF, FBX, PNG, JPG, WebP, WAV ou autre média dans l'arborescence |
| Code du client/runtime | PLANNED | Aucun fichier source ou projet moteur détecté |
| Serveur multijoueur | PLANNED | Principes décrits dans `Documentation/MULTIPLAYER_ARCHITECTURE.md`, aucun code serveur |
| Persistance/base de données | PLANNED | Intention architecturale, aucun schéma ou service implémenté détecté |
| Tests automatisés | PLANNED | Stratégie écrite, aucun test exécutable détecté |
| Builds | PLANNED | `Builds/.gitkeep` uniquement |
| Outils de validation | PLANNED | `Tools/Validation/.gitkeep` uniquement |
| Intégration continue | UNKNOWN / ABSENTE DU COMMIT AUDITÉ | `.github/workflows/` ne contient qu'un README, aucun workflow YAML |
| Dépendances tierces | PLANNED | `ThirdParty/README.md`, aucun paquet ou SDK intégré détecté |

## 3. Structure du dépôt

- `Assets_Source/` : catégories préparées pour personnages, créatures, environnements, bâtiments, armes, équipements, magie, accessoires, visuels, animations, textures et audio.
- `Documentation/` : vision du projet, architecture, décisions, stratégie de tests, pipeline et plan d'implémentation.
- `Builds/` : dossier réservé aux builds, actuellement vide.
- `Tests/Network/` : dossier réservé aux tests réseau, actuellement vide.
- `Tools/Validation/` : dossier réservé aux outils de validation, actuellement vide.
- `ThirdParty/` : documentation de la zone prévue pour les dépendances tierces.
- `.github/workflows/` : aucun workflow d'intégration continue présent.

La structure est cohérente pour classer les futurs contenus, mais la présence d'un dossier ne prouve pas que son système ou ses ressources existent.

## 4. Runtime et moteur — état historique au commit audité

**UNKNOWN / NON SÉLECTIONNÉ sur le commit main audité uniquement.**

Le README, `CLAUDE.md`, `SETUP.md` et `TECHNICAL_DECISIONS.md` indiquent que le moteur/runtime doit être comparé puis choisi selon les contraintes smartphone, navigateur, cloud, rendu 3D et multijoueur.

Aucun projet Three.js, Babylon.js, PlayCanvas, Unreal, Godot ou autre moteur n'est présent dans les fichiers audités. Aucun `package.json`, fichier de verrouillage de dépendances, configuration de bundler ou point d'entrée applicatif n'a été trouvé.

L'ancien usage éventuel de Three.js dans un autre prototype ne peut donc pas être considéré comme le runtime de ce dépôt sans preuve et intégration explicite.

## 5. Assets et pipeline

**Organisation : EXISTING. Assets importables : ABSENTS DU COMMIT AUDITÉ.**

Le pipeline décrit correctement les étapes concept, validation, génération 3D, contrôle technique, dépôt, intégration au moteur et test réel. Les formats GLB/glTF sont prioritaires. `.gitattributes` prévoit Git LFS pour GLB, glTF, PNG, JPG, JPEG, WebP et WAV.

Cependant :
- le registre CSV ne contient aucun asset ;
- les dossiers de catégories ne contiennent que des fichiers README ;
- aucun modèle, texture, animation, effet, son ou scène n'est versionné dans ce commit ;
- aucun asset ne peut être marqué comme intégré ou validé à partir des preuves présentes.

Le pipeline est donc documenté, mais pas encore démontré de bout en bout.

## 6. Multijoueur, persistance et tests

**PLANNED.**

L'architecture multijoueur décrit un serveur autoritaire, la validation côté serveur des actions importantes, la reconnexion, la persistance et une montée en charge progressive. Ce sont des principes de conception, pas des fonctions opérationnelles dans le dépôt actuel.

La stratégie de test mentionne tests unitaires, fonctionnels, réseau, sauvegarde, contenu, performances et charge. Aucun framework, script de test, résultat de test ou workflow CI n'a été trouvé.

Il est donc impossible de confirmer une connexion multijoueur, une sauvegarde, une latence, une capacité serveur ou une fréquence d'images à ce stade.

## 7. Incohérences et points à clarifier

1. **Convention Unreal résiduelle :** `Documentation/CONTRIBUTING.md` demande de respecter les conventions de nommage Unreal, alors que `TECHNICAL_DECISIONS.md` retire Unreal desktop du workflow et que le moteur n'est pas sélectionné. Cette consigne doit être rendue neutre vis-à-vis du moteur avant que des contributeurs s'y fient.
2. **Références aux assets :** plusieurs documents décrivent un pipeline Meshy/Higgsfield, mais aucune ressource correspondante n'est enregistrée dans le registre du dépôt. Les ressources peuvent exister à l'extérieur, mais leur présence et leur disponibilité ne sont pas vérifiables ici.
3. **État des dossiers :** les catégories sont nombreuses et bien structurées, mais elles peuvent donner une impression d'avancement supérieure à l'état réel. Les rapports futurs doivent distinguer clairement organisation, concept, fichier généré, intégration et validation en jeu.
4. **Tests et CI :** une stratégie de tests est définie, mais aucun moyen automatisé de l'exécuter n'est encore versionné.

## 8. Recommandations de l'audit initial — désormais historiques

Ces recommandations ont été dépassées par l'import v3.7 et la consolidation de l'architecture. Elles sont conservées pour expliquer l'historique des décisions, et ne constituent plus le plan d'action actuel.

Ordre conseillé à la date de l'audit initial :

1. Corriger la consigne Unreal résiduelle dans `CONTRIBUTING.md` lorsque le créateur autorise cette petite mise à jour documentaire.
2. Réaliser l'évaluation comparative des moteurs/runtime compatibles avec le workflow réel : édition depuis smartphone, environnement cloud, import GLB, contrôles tactiles, performances Android, hébergement et multijoueur.
3. Créer un prototype comparatif minimal et réellement testable dans Chrome Android avant de figer le moteur.
4. Une fois le runtime choisi, ajouter le squelette applicatif et un script de lancement reproductible.
5. Importer un seul personnage et un petit environnement représentatif, puis renseigner le registre avec source, licence, format, poids et statut exacts.
6. Mettre en place un premier test automatisé et un premier contrôle manuel sur appareil.
7. Développer le déplacement et la caméra avant d'étendre le contenu.

## 9. Limites et verdict

Cet audit confirme l'état du contenu versionné sur la branche `main` au commit indiqué. Il ne permet pas d'exclure des fichiers conservés hors de GitHub, dans un autre dépôt, un stockage externe ou un service de génération.

Aucun test d'exécution n'a été possible à partir du dépôt audité : il n'y a pas de runtime à lancer ni de build à ouvrir. L'audit ne prétend donc pas qu'un prototype a été exécuté.

**Verdict historique :** au commit audité, ASTREA possédait un socle documentaire sans prototype versionné. Depuis, le prototype Three.js r128 v3.7 a été importé dans la branche d'intégration et l'architecture cible a été consolidée. Ce verdict ne doit pas être utilisé pour décrire l'état actuel du projet.
