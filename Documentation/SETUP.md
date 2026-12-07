# Préparation de l'environnement

## Prérequis à vérifier
- Unreal Engine 5 : version exacte à choisir après vérification de la compatibilité des plugins et de la machine/cloud.
- Blender : version stable compatible avec le pipeline d'export retenu.
- Git et Git LFS.
- Accès GitHub.
- Accès aux services Higgsfield et Meshy, si utilisés.

## Première installation
1. Cloner le dépôt.
2. Installer et initialiser Git LFS : `git lfs install`.
3. Vérifier les versions d'Unreal Engine et Blender.
4. Créer le projet Unreal depuis le navigateur/projet Unreal uniquement lorsque l'environnement de développement est prêt.
5. Ajouter le fichier .uproject et les dossiers Config, Content, Source et Plugins.
6. Ouvrir le projet dans Unreal, générer les fichiers de projet si nécessaire, puis compiler.
7. Enregistrer les versions exactes dans Documentation/TECHNICAL_DECISIONS.md.

## Important
Le fichier .uproject n'est volontairement pas généré ici : il dépend de la version et de l'installation réelle d'Unreal Engine. Ne pas fabriquer un projet qui prétendrait être compilable sans vérification.
