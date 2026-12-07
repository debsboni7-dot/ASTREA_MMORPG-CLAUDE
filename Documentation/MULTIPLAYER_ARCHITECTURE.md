# Architecture multijoueur

## Principes
- Serveur autoritaire : le serveur valide les actions critiques, la progression, l'inventaire, les combats et l'économie.
- Le client présente l'état répliqué et transmet des intentions d'action.
- Prévoir persistance, reconnexion, gestion des déconnexions et journalisation.
- Séparer services de compte, monde, groupes/guildes, économie et social selon les besoins mesurés.

## Échelle
Les objectifs de très grande population sont des objectifs long terme. Ils nécessitent une architecture distribuée, du partitionnement du monde, des tests de charge, une stratégie de bases de données et une exploitation dédiée. Ne pas promettre une capacité de joueurs avant mesure.
