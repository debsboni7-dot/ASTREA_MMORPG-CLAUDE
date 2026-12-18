# Registre des décisions techniques

| Sujet | Décision | Statut |
|---|---|---|
| Poste de travail | Smartphone + navigateur | Contrainte confirmée |
| Blender desktop | Retiré du workflow | Non utilisé |
| Unreal Engine desktop | Retiré du workflow | Non utilisé |
| Runtime client | Three.js r128 | Base de référence du prototype v3.7 ; validation Android réelle à faire |
| Physique | AUP indépendant + Rapier.js 0.21.0 | Version épinglée ; adaptateur initial implémenté et 5 tests passés ; extensions à développer |
| Serveur de jeu | Serveur autoritaire, monolithe modulaire initial | Architecture décidée ; technologie/framework à sélectionner |
| Persistance | Données versionnées et transactions critiques | Architecture décidée ; base de données à sélectionner |
| Code et versioning | GitHub | Actif |
| Orchestration | Claude | Prévu |
| Références visuelles | Higgsfield | Prévu |
| Génération 3D | Meshy | Prévu |
| Multijoueur | Serveur autoritaire + persistance, aucun mode solo final | Architecture décidée ; serveur et protocole à implémenter |
| Voix et cinématiques | Exclues | Contrainte validée |

Le prototype v3.7 est une base client locale, pas la preuve que le multijoueur, la persistance ou la physique serveur sont déjà implémentés. Le jeu final est multijoueur uniquement ; la première tranche complète doit fonctionner avec deux clients et un serveur autoritaire. Toute migration majeure du runtime ou décision majeure de game design doit être motivée et validée. Les choix d'implémentation réversibles peuvent avancer sans bloquer le travail.
