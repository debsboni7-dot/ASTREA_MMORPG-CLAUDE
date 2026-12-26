# ASTREA MMORPG

Projet de MMORPG médiéval-fantastique en monde ouvert, multijoueur et persistant.

## Organisation adaptée au développement depuis téléphone
Ce dépôt est conçu pour être piloté depuis un smartphone avec des outils accessibles sur le Web. Il ne demande pas d'installation locale de Blender ou d'Unreal Engine.

- Claude : planification, code, documentation et coordination.
- GitHub : dépôt, historique, versions et collaboration.
- Higgsfield : références visuelles et concepts artistiques.
- Meshy : génération d'assets 3D lorsque le service est accessible.
- Runtime de référence actuel : Three.js r128, utilisé par le prototype v3.7. Toute évolution doit rester compatible avec le navigateur mobile ou justifier une migration par des tests comparatifs.
- Physique : AUP est indépendant du rendu ; Rapier.js 0.21.0 est intégré dans l'adaptateur initial pour corps rigides et collisions. Les contrôleurs et phénomènes spécifiques ASTREA restent à développer.
- Serveur, base de données et hébergement multijoueur : choix techniques encore ouverts ; ne pas inventer de dépendance avant prototype et mesure.

## Règles non négociables
- ASTREA doit devenir un jeu réellement jouable, pas une simple démo visuelle.
- Aucune voix off, narration vocale, dialogue parlé, cinématique ou vidéo pré-rendue.
- Animations uniquement pour le gameplay temps réel : déplacement, course, saut, attaques, esquive, magie et interactions.
- La direction artistique et les décisions de conception restent sous validation du créateur.
- Ne jamais déclarer un asset, une compilation, un test ou une intégration terminés sans vérification réelle.
- Ne jamais ajouter de clés API, secrets ou mots de passe au dépôt.
- Ne pas imposer d'installation d'applications desktop ou de logiciel PC au créateur.

## Dossiers
- `Assets_Source/Characters/` : les sept races jouables et éléments communs.
- `Assets_Source/Weapons/` : familles d'armes autorisées, sans armes d'hast.
- `Assets_Source/Armor/` : pièces d'équipement modulaires.
- `Assets_Source/Creatures/` : monstres, boss et faune.
- `Assets_Source/Environment/` : les cinq continents et leurs environnements.
- `Assets_Source/Buildings/` : villages, châteaux, boutiques et intérieurs.
- `Assets_Source/Props/` : ressources, mobilier et objets interactifs.
- `Assets_Source/Visuals/` : concepts, UI, icônes et effets visuels.
- `Assets_Source/Animations/` : animations gameplay temps réel.
- `Assets_Source/Textures/` et `Assets_Source/Audio/` : textures et sons.
- `Assets_Source/Asset_Registry.csv` : registre unique de tous les assets.
- `Documentation/` : conception, technique et production.
- `Builds/` : versions compilées.
- `Tools/` : scripts et outils web/cloud.
- `Tests/` : plans et résultats de tests.
- `ThirdParty/` : dépendances tierces autorisées.

## Architecture et documents canoniques
- `Documentation/MASTER_ARCHITECTURE.md` : architecture maître et règles de conception.
- `Documentation/ARCHITECTURE_CONSOLIDATED.md` : carte consolidée des systèmes AUC, AUP, AUBE, AUCO et AUE, dépendances et ordre d'implémentation.
- `Documentation/IMPLEMENTATION_PLAN.md` : ordre de développement et critères de validation.
- `Documentation/TECHNICAL_DECISIONS.md` : décisions techniques actuelles.
- `Documentation/MULTIPLAYER_ARCHITECTURE.md` : principes du serveur autoritaire.
- `Documentation/PROTOTYPE_V3_7_IMPORT.md` : preuve et statut de l'import du prototype.
- `Documentation/REPOSITORY_AUDIT.md` : audit historique de main avant import v3.7 ; ne pas l'utiliser comme état courant.

## État actuel
Le dépôt contient l'architecture documentaire consolidée, le prototype Three.js r128 v3.7 (115/115 fichiers importés) et les cinq premiers noyaux AUC/AUP/AUBE/AUCO/AUE, un protocole multijoueur versionné et un dispatcher serveur, un registre de sessions et une passerelle authentifiée sans transport dans `Runtime/` (45 tests Node réussis).

Les résultats de validation sont liés à un commit précis et ne constituent pas une garantie permanente : [historique GitHub Actions](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions). Le déploiement de prévisualisation de `main` a réussi sur le commit `d952b85f91163a7c4f0caa491f258e76021b1d04` le 20 décembre 2026 ([rapport](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions/runs/50610257440)). La vérification navigateur de la PR de documentation v3.7 a réussi sur son commit du 25 décembre 2026 ([rapport](https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions/runs/51835952065)) ; ce résultat ne remplace pas une vérification du commit courant de `main`.

Les tests sur appareil Android physique restent à faire. ASTREA n'est pas encore un MMORPG complet : combat complet, serveur réseau autoritaire, authentification, comptes et persistance restent à développer. La version livrable reste multijoueur uniquement.
