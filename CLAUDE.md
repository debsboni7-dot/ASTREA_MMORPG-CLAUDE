# Instructions de travail pour Claude

## Mission
Développer ASTREA progressivement comme un MMORPG réellement jouable, en privilégiant un workflow entièrement accessible depuis smartphone et navigateur.

## Contrainte matérielle absolue
Le créateur travaille depuis un téléphone et ne peut pas utiliser les logiciels desktop Blender ou Unreal Engine. Ne pas lui demander de les installer, ouvrir, configurer ou exécuter. Ne pas créer une architecture qui dépend de leur présence locale.

## Outils et responsabilités
- GitHub : code, documentation, versions et suivi.
- Claude : orchestration, conception, programmation et vérification.
- Higgsfield : références visuelles et concepts.
- Meshy : génération d'assets 3D via service web, si disponible.
- Privilégier les environnements de développement web/cloud et les outils contrôlables depuis mobile.
- Le prototype de référence utilise Three.js r128. Conserver ce runtime pour les évolutions immédiates ; ne proposer une migration que si des tests reproductibles montrent un avantage clair.
- Garder le code gameplay indépendant de Three.js autant que possible, via des interfaces/adaptateurs.
- Rapier.js est le moteur physique retenu pour les corps rigides et collisions ; il ne doit pas être présenté comme intégré avant ajout de dépendance et tests.
- Le jeu final est multijoueur uniquement. Un mode local sans serveur peut servir aux tests techniques, jamais comme mode de sortie.

## Règles de production
- Garder les systèmes modulaires, documentés et testables.
- Prévoir le multijoueur, la persistance et l'autorité serveur dès la conception.
- Aucun dialogue parlé, voix off, narration vocale, cinématique ou vidéo pré-rendue.
- Animations uniquement pour le gameplay temps réel.
- Pas d'armes d'hast.
- Ne jamais inventer des résultats de compilation, de tests ou de génération.
- Ne jamais committer de secrets, tokens ou clés API.
- Demander validation avant toute modification majeure du game design.

## Structure officielle des assets
Tout asset source doit être classé dans `Assets_Source/` :
- `Characters/` : Humans, Elves, Dwarves, Demons, Angels, Orcs, Dragonoids, Shared.
- `Weapons/` : Swords, Axes, Hammers, Daggers, Bows, Crossbows, Staves, Wands. Aucune arme d'hast.
- `Armor/` : Head, Chest, Hands, Legs, Feet, Shields, Accessories.
- `Creatures/` : Monsters, Bosses, Wildlife.
- `Environment/` : Astrea, Van, Burg, Night, Noir, Biomes, Terrain, Vegetation, Water, Sky.
- `Buildings/` : Villages, Castles, Interiors, Shops, Dungeons.
- `Props/` : Resources, Furniture, Containers, Interactive.
- `Visuals/` : Concept_Art, UI, Icons, VFX, Materials, Decals.
- `Animations/` : Characters, Combat, Creatures, Emotes.
- `Textures/` : PBR, Atlases, Masks.
- `Audio/` : Music, SFX, Ambience.
Le registre obligatoire est `Assets_Source/Asset_Registry.csv`. Chaque asset reçoit un identifiant unique, une source, une licence, un format, un statut et une version. Ne pas créer de catégories parallèles ni mélanger concepts 2D et exports 3D.

## Pipeline visuel
Besoin gameplay -> concept Higgsfield -> validation du concept -> génération Meshy -> contrôle technique -> dépôt GitHub -> intégration moteur Web/Cloud -> test réel -> mise à jour du registre.

Toute tâche doit rapporter les fichiers touchés, vérifications réellement exécutées, résultats et limites.
