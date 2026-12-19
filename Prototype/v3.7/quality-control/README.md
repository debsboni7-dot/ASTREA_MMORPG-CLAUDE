# Contrôle qualité – ASTREA prototype

Système de vérification automatique du prototype (`../prototype/`).

## Ce qu'il fait
- **Vérifications statiques** (`npm run check`) : syntaxe JavaScript, chemins référencés dans `index.html`, versions CDN épinglées sur Three.js r128, absence d'API absentes de r128 (`CapsuleGeometry`), absence de `localStorage`, recherche de secrets évidents.
- **Tests navigateur** (`npm test`) : Chromium piloté par Playwright, sur profils bureau et mobile. Couvre le chargement sans erreur, l'initialisation WebGL, l'affichage du monde (capture analysée), la présence et la visibilité du personnage, le déplacement clavier, la caméra (rotation, zoom, suivi), le joystick tactile (mobile), le comportement sans GLB, et un FPS mesuré.
- **Rapport** (`npm run report`) : `reports/rapport.md`, avec un statut VALIDÉ, PARTIELLEMENT VALIDÉ ou ÉCHEC. Il lit `reports/results.json` (résultats Playwright détaillés) ; si ce fichier est absent ou illisible, les tests navigateur sont déclarés NON EXÉCUTÉS et aucun succès n'est affiché.
- **Captures** : `screenshots/`, produites uniquement quand Chromium a réellement tourné.

## Lancer
```
cd quality-control
npm ci
npx playwright install chromium   # première fois seulement
npm run verify
```
`npm run verify` supprime d'abord les anciens résultats, enchaîne contrôles statiques, tests et rapport, et retourne un code non nul si une étape échoue.
Sur une machine où Chromium est déjà installé, définir `CHROMIUM_PATH=/chemin/vers/chromium` avant `npm test`.

## Règles
- Un test sauté est rapporté **NON EXÉCUTÉ**, jamais comme réussi.
- Le FPS mesuré dans l'environnement de test (rendu logiciel) ne représente pas un téléphone.
- Le test du GLB ne vérifie que l'absence de blocage : le modèle réel n'existe pas encore.
- Pas de tests de collisions, car elles ne sont pas encore implémentées.

## Intégration continue
Le workflow `.github/workflows/pages.yml` exécute ces vérifications sur chaque push vers `main` et sur chaque Pull Request touchant `prototype/` ou `quality-control/`. Le déploiement GitHub Pages n'a lieu que sur un push vers `main` (ou un lancement manuel) et seulement si les vérifications réussissent : jamais lors d'une Pull Request. Les dossiers `reports/` (dont `results.json`) et `screenshots/` sont téléversés comme artefact « quality-control ».

## Hook pré-commit (optionnel)
`scripts/pre-commit.sh` lance les vérifications statiques avant chaque commit. Sur téléphone, ce hook n'est pas applicable : la vérification se fait alors via GitHub Actions.


Le serveur local de contrôle qualité expose aussi le dossier `Runtime/` sous `/Runtime/`, en lecture seule, afin que le module du prototype puisse importer le client HTTP partagé sans dupliquer son implémentation. Les fichiers du prototype et du runtime restent servis depuis leurs dossiers du dépôt respectifs.


Un scénario Chromium supplémentaire ouvre deux clients simultanément avec deux sessions locales réservées aux tests. Il vérifie l'entrée dans le même monde, la réplication d'un déplacement autoritaire et la disparition du joueur distant après son départ. Le serveur de test expose `/__test__/session` uniquement sur loopback et n'accepte que deux identités de test fixes ; ce mécanisme n'existe pas dans le Runtime de production et ne doit jamais être déployé.
