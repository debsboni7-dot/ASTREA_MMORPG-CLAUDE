# Assets Source

Bibliothèque centrale des ressources sources d'ASTREA. Les fichiers lourds validés sont stockés ici ou dans un stockage externe référencé dans `Asset_Registry.csv`. Ne jamais déposer de secrets, fichiers temporaires ou doublons.

## Règles
- Un asset = un identifiant unique `AST-...`.
- Conserver les références Higgsfield séparées des exports 3D Meshy.
- Garder les fichiers sources et exports clairement nommés.
- Ne passer au statut `VALIDATED` qu'après test réel dans le jeu.
- Formats 3D prioritaires : GLB/glTF. FBX uniquement si le pipeline l'exige.
- Les ressources destinées au jeu doivent respecter les budgets mobile définis dans la documentation technique.