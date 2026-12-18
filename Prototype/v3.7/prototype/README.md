# ASTREA – Prototype web

Premier prototype jouable dans le navigateur, sans installation locale.

**Statut : validé en Chromium headless uniquement.** Les tests automatisés (`quality-control/`) passent sur Chromium, profils bureau et mobile émulé. Ils ne couvrent ni Safari iOS, ni Firefox, ni un vrai téléphone. Le FPS mesuré en test provient d'un rendu logiciel et ne représente pas un appareil réel.

## Contenu
- Monde : terrain procédural, éclairage et brouillard (`src/core/world.js`).
- Entrées : clavier (ZQSD sur AZERTY, WASD sur QWERTY, Maj pour courir), joystick tactile, glissement d'écran pour la caméra, molette pour le zoom (`src/core/input.js`).
- Caméra à la troisième personne (`src/core/camera.js`).
- Personnage : déplacement relatif à la caméra et chargement GLB optionnel (`src/gameplay/player.js`).
- Boucle de jeu et adaptation simple de la qualité (`src/main.js`).
- Moteur : Three.js r128 (WebGL).

## Structure
```
prototype/
├── index.html
├── README.md
├── assets/models/        modèles GLB (hero.glb attendu)
└── src/
    ├── main.js
    ├── core/             monde, entrées, caméra
    └── gameplay/         joueur
```

## Lancer en local (PC ou Mac)
Les scripts sont chargés depuis cdnjs et jsDelivr : une connexion réseau est nécessaire. Ouvrir `prototype/index.html` directement peut bloquer le chargement de GLB selon le navigateur ; utiliser un petit serveur statique, par exemple :
```
cd prototype
python3 -m http.server 8000
```
puis ouvrir http://localhost:8000.

## Lancer sur téléphone Android
Le plus simple est de publier le prototype sur GitHub Pages (étapes ci-dessous), puis d'ouvrir l'adresse dans Chrome.

## Publier sur GitHub (depuis un téléphone)
1. Ouvrir le dépôt `ASTREA_MMORPG-CLAUDE` dans le navigateur mobile, connecté à votre compte.
2. Ajouter le dossier `prototype/` avec ses fichiers : bouton « Add file » > « Upload files », en conservant la même arborescence (GitHub accepte le glisser-déposer de dossiers entiers depuis un ordinateur ; depuis un téléphone, il faut ajouter les fichiers un par un ou utiliser l'application GitHub).
3. Ajouter le fichier `.github/workflows/pages.yml` fourni dans l'archive.
4. Dans « Settings » > « Pages », choisir « GitHub Actions » comme source.
5. Ouvrir l'onglet « Actions » et attendre la fin du workflow « Deploy prototype ».
6. L'adresse du prototype s'affiche dans l'onglet « Environments » ou dans les paramètres Pages.

Une méthode plus fiable reste de déposer les fichiers depuis un ordinateur, ou via un outil connecté au dépôt.

## Modèles
Le fichier `hero.glb` (Meshy) doit être placé dans `prototype/assets/models/`. Sans lui, la capsule temporaire est utilisée.

## Limites connues
- Pas encore de collisions, d'eau, de végétation ni de réseau.
- Pas de menus ni d'interface de jeu au-delà du HUD minimal.
- Tests réels à effectuer sur appareils : Android (Chrome), iOS (Safari), PC et Mac.
- `Equipment/` et `Magic/` restent vides, comme décidé.
