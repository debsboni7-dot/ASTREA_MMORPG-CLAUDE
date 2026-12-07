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
- Le moteur de jeu n'est pas encore décidé. Comparer les solutions compatibles avec ce contexte avant d'en sélectionner une.

## Règles de production
- Garder les systèmes modulaires, documentés et testables.
- Prévoir le multijoueur, la persistance et l'autorité serveur dès la conception.
- Aucun dialogue parlé, voix off, narration vocale, cinématique ou vidéo pré-rendue.
- Animations uniquement pour le gameplay temps réel.
- Pas d'armes d'hast.
- Ne jamais inventer des résultats de compilation, de tests ou de génération.
- Ne jamais committer de secrets, tokens ou clés API.
- Demander validation avant toute modification majeure du game design.

## Pipeline visuel
Besoin gameplay -> concept Higgsfield -> asset Meshy -> vérification via outils web/cloud -> intégration dans le projet -> test réel -> registre de provenance et licence.

Toute tâche doit rapporter les fichiers touchés, vérifications réellement exécutées, résultats et limites.
