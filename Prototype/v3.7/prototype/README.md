# ASTREA v3.7 – prototype navigateur

Le prototype v3.7 est la version web jouable de référence du dépôt. Il sert à valider les fondations visuelles et les interactions d'ASTREA ; il ne constitue pas encore le MMORPG complet.

## État et périmètre

- Rendu 3D temps réel avec Three.js r128 et WebGL.
- Monde de démonstration avec terrain, éclairage, brouillard et éléments de décor procéduraux.
- Caméra à la troisième personne et contrôles clavier/tactiles.
- Menus, sélection et création de personnage, aperçu 3D, HUD, minimap, quêtes, raccourcis, inventaire et interfaces annexes.
- Chargement de modèles GLB depuis `assets/models/` et ressources visuelles depuis `assets/`.
- Code organisé entre `src/core/`, `src/gameplay/` et `src/ui/`.

Les écrans et systèmes présents dans cette version sont des fondations de prototype. Leur présence dans l'interface ne signifie pas que toutes les fonctionnalités de jeu, la persistance ou les services en ligne sont terminés.

## Lancer localement

Depuis la racine du dépôt, avec Python 3 installé :

```bash
cd Prototype/v3.7/prototype
python3 -m http.server 8000
```

Ouvrir ensuite http://localhost:8000 dans un navigateur. Un serveur HTTP local est préférable à l'ouverture directe de `index.html`, notamment pour le chargement des modules et des fichiers GLB.

Le prototype charge certaines dépendances web externes : une connexion Internet peut donc être nécessaire.

## Tester

Les contrôles automatisés sont regroupés dans `Prototype/v3.7/quality-control/`.

```bash
cd Prototype/v3.7/quality-control
npm ci
npx playwright install chromium
npm run verify
```

Le workflow GitHub Actions **ASTREA v3.7 Browser Verification** exécute également cette vérification sur les pull requests ciblant `main`. Les résultats les plus récents doivent être consultés dans l'onglet Actions ; les rapports historiques ne prouvent pas l'état d'un commit plus récent.

## Jouer sur téléphone

Le site de prévisualisation GitHub Pages est publié à partir de la branche `main` :

https://debsboni7-dot.github.io/ASTREA_MMORPG-CLAUDE/

Ouvrir ce lien dans Chrome sur Android. Les tests Chromium avec profil mobile émulé ne remplacent pas un essai sur un appareil physique. Safari iOS, Firefox et les performances sur appareils réels doivent être vérifiés séparément.

## Limites connues

- Le prototype n'est pas encore un MMORPG complet ni un service multijoueur de production.
- Le serveur autoritaire, l'authentification, les comptes, la persistance durable et le déploiement réseau restent à développer ou à valider.
- Le combat, la magie et les systèmes de progression complets ne sont pas finalisés.
- Les performances CI, souvent mesurées avec rendu logiciel, ne représentent pas le FPS d'un téléphone ou d'un GPU réel.
- Les modèles et ressources doivent encore faire l'objet des vérifications de qualité, de provenance et de droits nécessaires avant une distribution commerciale.

Pour l'architecture globale et l'état des moteurs, consulter le [README du dépôt](../../../README.md) et les documents de référence dans `Documentation/`.
