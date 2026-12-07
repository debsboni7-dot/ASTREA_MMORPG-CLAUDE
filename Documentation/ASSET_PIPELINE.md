# Pipeline de production des assets ASTREA

## Chaîne officielle
1. **Claude** : définit le besoin, les contraintes gameplay, le nommage et le prompt.
2. **Higgsfield** : produit les références visuelles 2D (concepts, silhouettes, vues de référence).
3. **Validation du concept** : vérifier silhouette, proportions, cohérence Neo Fantasy et lisibilité mobile.
4. **Meshy** : transforme la référence approuvée en modèle 3D. Choisir image-to-3D ou text-to-3D selon le cas.
5. **Contrôle technique** : vérifier GLB/glTF, échelle, orientation, géométrie, textures, matériaux, poids, rigging et animations.
6. **GitHub** : déposer les fichiers légers et la documentation, enregistrer chaque asset dans `Assets_Source/Asset_Registry.csv`.
7. **Moteur Web 3D** : importer et tester dans la scène réelle.
8. **Validation finale** : uniquement après test réel, passer le statut à `VALIDATED`.

## Organisation des assets
- `Characters` : sept races jouables et éléments communs.
- `Weapons` : épées, haches, marteaux, dagues, arcs, arbalètes, bâtons et baguettes. Pas d'armes d'hast.
- `Armor` : pièces d'armure modulaires et accessoires.
- `Equipment` : références partagées, progression, rareté et états d'amélioration.
- `Equipment/Rarity` : Common, Uncommon, Rare, Epic, Legendary, Mythic et Relic.
- `Equipment/Level_Progression` : visuels d'équipement classés par niveau requis. Le niveau requis est une donnée distincte de la rareté.
- `Equipment/Upgrade_Tiers` : apparence des niveaux d'amélioration. L'amélioration est distincte de la rareté et du niveau du personnage.
- `Magic` : effets, projectiles, icônes et visuels de sorts des neuf écoles.
- `Magic/Fire`, `Water`, `Wind`, `Earth`, `Ice`, `Lightning`, `Nature`, `Light`, `Dark_Demonic` : une bibliothèque dédiée par école.
- `Creatures` : monstres, boss et faune.
- `Environment` : environnements des cinq continents et biomes.
- `Buildings` : villages, maisons, châteaux et intérieurs.
- `Props` : ressources, mobilier et objets interactifs.
- `Visuals` : concept art, UI, icônes, VFX et références.
- `Animations` : animations de gameplay temps réel.
- `Textures` : textures PBR et atlas.
- `Audio` : musique, SFX et ambiances, sans narration parlée.

## Règles de progression et d'équilibrage
- La rareté décrit la catégorie de l'objet et son identité visuelle. Elle ne détermine pas automatiquement son niveau requis.
- Le niveau requis, la rareté, le rang d'amélioration et les statistiques sont quatre champs séparés.
- Les statistiques et formules d'équilibrage appartiennent aux données gameplay, pas aux fichiers visuels.
- Ne pas générer d'avance 9999 ensembles d'équipement. Utiliser des paliers configurables décidés par le game design.
- Les restrictions de races et d'écoles de magie doivent être appliquées par les règles gameplay, et non simplement par l'existence d'un asset.

## Nommage
Format : `AST_<CATEGORY>_<NAME>_<VARIANT>_v001.<ext>`
Exemples : `AST_WEAPON_SWORD_IRON_v001.glb`, `AST_CHAR_ELF_MALE_CONCEPT_v001.png`, `AST_MAGIC_FIRE_FIREBOLT_v001.glb`.

## Statuts
`IDEA` → `CONCEPT` → `GENERATED` → `CHECKED` → `IN_GAME` → `VALIDATED`.
Utiliser `REJECTED` pour un asset refusé. Ne jamais marquer un asset validé sans test dans le jeu.

## Règles techniques
- Priorité aux formats GLB/glTF pour les modèles 3D Web.
- Garder les concepts et références séparés des modèles exportés.
- Ne jamais écraser une version validée : créer une nouvelle version.
- Enregistrer source, licence, format, poids, polycount et statut.
- Les fichiers binaires volumineux peuvent nécessiter Git LFS ou un stockage externe. Vérifier les quotas avant d'ajouter des lots.
- Ne jamais committer de clés API, mots de passe ou données privées.
- Le créateur travaille sur smartphone : toutes les étapes de génération, vérification et publication doivent être réalisables depuis un navigateur ou un service Cloud.
