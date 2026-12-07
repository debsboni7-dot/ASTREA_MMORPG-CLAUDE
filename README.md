# ASTREA MMORPG

Projet de MMORPG médiéval-fantastique en monde ouvert, multijoueur et persistant.

## Organisation adaptée au développement depuis téléphone
Ce dépôt est conçu pour être piloté depuis un smartphone avec des outils accessibles sur le Web. Il ne demande pas d'installation locale de Blender ou d'Unreal Engine.

- Claude : planification, code, documentation et coordination.
- GitHub : dépôt, historique, versions et collaboration.
- Higgsfield : références visuelles et concepts artistiques.
- Meshy : génération d'assets 3D lorsque le service est accessible.
- Outils de développement : privilégier les environnements web/cloud et les workflows utilisables depuis mobile. Le moteur/runtime sera choisi selon la compatibilité mobile et cloud, puis validé avant implémentation.

## Règles non négociables
- ASTREA doit devenir un jeu réellement jouable, pas une simple démo visuelle.
- Aucune voix off, narration vocale, dialogue parlé, cinématique ou vidéo pré-rendue.
- Animations uniquement pour le gameplay temps réel : déplacement, course, saut, attaques, esquive, magie et interactions.
- La direction artistique et les décisions de conception restent sous validation du créateur.
- Ne jamais déclarer un asset, une compilation, un test ou une intégration terminés sans vérification réelle.
- Ne jamais ajouter de clés API, secrets ou mots de passe au dépôt.
- Ne pas imposer d'installation d'applications desktop ou de logiciel PC au créateur.

## Dossiers
- `Game/` : organisation logique du contenu du jeu, indépendante d'un moteur.
- `Assets_Source/` : assets générés/collectés et registre de provenance.
- `Documentation/` : conception, technique et production.
- `Tools/` : scripts et outils web/cloud.
- `Tests/` : plans et résultats de tests.
- `ThirdParty/` : dépendances tierces autorisées.

## État actuel
L'architecture documentaire et les dossiers de travail sont en préparation. Aucun monde, personnage, système de combat ou asset final n'est encore implémenté. Le choix du moteur est volontairement reporté jusqu'à confirmation d'un workflow réellement utilisable depuis téléphone.
