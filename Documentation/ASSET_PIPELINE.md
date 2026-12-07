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

## Organisation
- `Characters` : sept races jouables et éléments communs.
- `Weapons` : épées, haches, marteaux, dagues, arcs, arbalètes, bâtons et baguettes. Pas d'armes d'hast.
- `Armor` : pièces d'armure modulaires et accessoires.
- `Creatures` : monstres, boss et faune.
- `Environment` : environnements des cinq continents et biomes.
- `Buildings` : villages, maisons, châteaux et intérieurs.
- `Props` : ressources, mobilier et objets interactifs.
- `Visuals` : concept art, UI, icônes, VFX et références.
- `Animations` : animations de gameplay temps réel.
- `Textures` : textures PBR et atlas.
- `Audio` : musique, SFX et ambiances, sans narration parlée.

## Nommage
Format : `AST_<CATEGORY>_<NAME>_<VARIANT>_v001.<ext>`
Exemples : `AST_WEAPON_SWORD_IRON_v001.glb`, `AST_CHAR_ELF_MALE_CONCEPT_v001.png`.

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
