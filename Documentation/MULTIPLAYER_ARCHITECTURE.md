# Architecture multijoueur

## Décision de conception
ASTREA est multijoueur uniquement. Aucun mode solo autonome ne sera livré. Un lancement local sans serveur est permis uniquement comme outil de développement pour vérifier le rendu, les contrôles, les assets et les systèmes isolés.

## Principes
- Serveur autoritaire : le serveur valide les actions critiques, la progression, l'inventaire, les combats, la fabrication, les propriétés et l'économie.
- Le client transmet des intentions, jamais les résultats finaux faisant autorité.
- Le client affiche l'état répliqué et peut prédire/interpoler des éléments visuels ; le serveur corrige les divergences.
- La première tranche gameplay complète doit connecter au moins deux clients à un serveur autoritaire.
- Prévoir persistance, reconnexion, gestion des déconnexions, transactions et journalisation dès cette tranche.
- Commencer avec un serveur monolithique modulaire séparé du client. Extraire des services distincts uniquement après mesures réelles.
- Langage, framework réseau, hébergement et base de données restent ouverts jusqu'à un prototype de charge et de latence ; aucune technologie n'est présentée comme déjà choisie.

## Sécurité et intégrité
- Le serveur valide dégâts, butin, monnaie, inventaire, propriété, progression et permissions.
- Les opérations économiques et de propriété doivent être transactionnelles et protégées contre duplication et double dépense.
- Limiter fréquence, taille et coût des commandes client.
- Journaliser les événements critiques et prévoir une stratégie de sauvegarde/restauration.

## Échelle
Les objectifs de très grande population sont des objectifs long terme. Ils nécessitent partitionnement du monde, simulation agrégée des zones éloignées, tests de charge, stratégie de bases de données et exploitation dédiée. Ne pas promettre une capacité de joueurs avant mesure.
