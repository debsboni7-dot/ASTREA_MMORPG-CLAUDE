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

## Protocole de commandes initial

Le runtime contient un premier contrat versionné dans `Runtime/src/multiplayer/command-protocol.js` :

- Version actuelle : `1`.
- Enveloppe : `protocolVersion`, `requestId`, `sequence`, `type`, `payload`.
- Aucun `playerId` fourni par le client : l'identité est dérivée de la session authentifiée côté serveur.
- Commandes initialement admises : `player.move`, `player.interact`, `combat.attack`, `inventory.use`, `character.equip`, `character.unequip`.
- Taille maximale : 4 Ko par commande.
- Champs inconnus, types non pris en charge, payloads non JSON et valeurs hors limites sont rejetés.
- `SessionSequenceGate` rejette les numéros de séquence dupliqués ou hors ordre pour chaque session.

Ce contrat valide la forme des intentions, pas leur légitimité dans le monde. Le serveur doit encore vérifier portée, état du joueur, permissions, cooldowns, ressources, propriété, dégâts et transactions. Le transport réseau et le framework serveur restent à sélectionner ; le protocole est indépendant du transport.

## Registre de sessions et passerelle authentifiée

`Runtime/src/server/session-registry.js` conserve des sessions en mémoire, avec expiration, révocation et nettoyage. Il ne crée une session qu'à partir d'une identité déjà vérifiée par un fournisseur d'authentification externe. `Runtime/src/server/authenticated-command-gateway.js` récupère le contexte de session et le transmet au dispatcher ; il refuse les sessions inconnues ou expirées et nettoie le compteur anti-rejeu lors de la révocation.

Cette couche ne remplace pas un fournisseur d'authentification, un stockage persistant des sessions ou un transport réseau. Aucun socket, serveur de production, base de données ni limitation de débit n'est encore intégré.

## Tests du contrat et des sessions

Les tests couvrent validation des mouvements/interactions/attaques/inventaire, version, taille, données exécutables et rejeu de séquence, ainsi que création après identité vérifiée, expiration, révocation, nettoyage et dérivation de l'identité par la passerelle. Le protocole n'est pas encore branché à un socket ou à un serveur de production.

## Dispatcher autoritaire initial

Un premier dispatcher sans dépendance réseau existe dans `Runtime/src/server/command-dispatcher.js` :

- route uniquement les types de commandes déclarés ;
- exige un contexte de session authentifié fourni côté serveur ;
- dérive `playerId` depuis ce contexte, jamais depuis le payload client ;
- applique la séquence anti-rejeu avant le traitement ;
- appelle uniquement des handlers de confiance enregistrés dans le serveur ;
- n'accepte en sortie que des événements JSON compatibles.

Un registre de sessions en mémoire et une passerelle existent désormais dans `Runtime/src/server/session-registry.js` et `Runtime/src/server/authenticated-command-gateway.js`. Le registre crée une session uniquement à partir d'une identité déjà vérifiée par un fournisseur d'authentification externe, applique une expiration, permet la révocation et fournit l'identité au dispatcher sans accepter de `playerId` du client. La passerelle refuse les sessions inconnues/expirées et efface la séquence anti-rejeu à la révocation.

Cette couche ne réalise pas elle-même l'authentification : aucun fournisseur d'identité, stockage persistant des sessions, socket réseau, limitation de débit ou base de données n'est encore connecté. Le dispatcher et la passerelle restent des composants applicatifs testables, pas un serveur réseau de production. Le transport et le fournisseur d'authentification seront choisis après un prototype de latence et de charge.

## Contrat de réplication du monde

Le runtime contient désormais un contrat de réplication indépendant du transport dans `Runtime/src/multiplayer/replication-protocol.js` :

- `world.snapshot` transmet un état initial complet, un identifiant de monde, une révision et un tick serveur.
- `world.delta` transmet une suite d'événements entre une révision de base et une révision strictement supérieure.
- `world.resume` permet au client d'indiquer sa dernière révision appliquée après une reconnexion.
- Version de réplication : `1`.
- Taille maximale d'un message de réplication : 256 Ko.
- Les enveloppes, identifiants, révisions, ticks, types de données et tailles sont validés ; les messages acceptés sont clonés et gelés.
- Les deltas doivent contenir au moins un événement et avancer la révision.

Règle de synchronisation : un client ne doit appliquer un delta que si sa révision locale correspond à `baseRevision`. En cas d'écart, de delta manquant ou de révision inconnue, le serveur doit envoyer un snapshot complet plutôt que laisser le client dériver. La stratégie de rétention des deltas, les accusés de réception, la compression, le chiffrement et le transport restent à implémenter.

Ce contrat ne constitue pas encore une réplication réseau active : aucun socket, serveur de jeu ou client connecté n'est créé par cette couche. Six tests dédiés valident snapshots, deltas, reprise, versions, champs invalides et limites de taille.

## Historique borné et plan de reconnexion

`Runtime/src/multiplayer/replication-history.js` conserve un historique circulaire borné de deltas par monde. Il n'accepte que des deltas contigus dont la révision de base correspond à la révision courante. Lors d'une reprise, il :
- renvoie les deltas manquants si l'historique couvre toute la plage ;
- indique que le client est déjà à jour si sa révision correspond ;
- exige un snapshot si le client est en avance ou si les deltas nécessaires ont expiré.

La capacité est configurable et limitée à 4096 entrées au maximum (64 par défaut). Le composant prépare la décision de reprise, mais l'envoi du snapshot, la rétention durable, les ACK et le transport restent à connecter. Six tests couvrent l'ordre des révisions, les mondes distincts, la capacité, l'historique expiré et les cas de reprise.

## Vue 3D des joueurs distants

Le prototype v3.7 charge maintenant `src/gameplay/multiplayer-view.js` et l'exécute dans la boucle de rendu Three.js. `ASTREA.debug.multiplayerView` expose l'adaptateur pour un bootstrap réseau authentifié :

- `connect({ client, localPlayerId, resolveAppearance })` attache un client compatible avec `http-world-client.js`, rejoint le monde et applique le premier état.
- `resolveAppearance(player)` doit retourner un profil d'apparence de confiance contenant `modelUrl` et, facultativement, les URLs `Idle` / `Walk`. Le résolveur doit associer l'identité serveur à un personnage réellement autorisé ; le client ne choisit pas librement un fichier distant.
- Les positions des autres joueurs sont interpolées côté rendu. Les modèles GLB sont chargés séparément et les animations sont pilotées par un `AnimationMixer`.
- Un joueur sans modèle valide n'est pas remplacé par une capsule ou un avatar inventé. Les ressources 3D sont libérées lorsqu'un joueur quitte le monde.
- `disconnect()` quitte le monde et retire les avatars distants ; `dispose()` détruit définitivement la vue.

Cette intégration est un adaptateur de rendu, pas encore une connexion active au lancement : aucun fournisseur d'authentification n'est configuré, aucune session n'est créée côté navigateur et aucun endpoint public de serveur n'est défini. Le mouvement local n'est pas encore réconcilié sur la position serveur. Le transport HTTP actuel reste un transport de développement par polling, pas un transport temps réel de production. Les fichiers GLB doivent être disponibles en tant que véritables assets servis par l'hébergement ; les pointeurs Git LFS ne sont pas des modèles utilisables par le navigateur.

## Réplication du personnage, de la race et de l'équipement

Le runtime expose maintenant un contrat de profil de personnage dans `Runtime/src/server/character-profile.js`. À l'arrivée d'un joueur, `AuthoritativeWorldRoom` appelle le résolveur serveur `resolveCharacterProfile(context)`, normalise puis valide le profil avant de le publier dans le snapshot `player.joined`. Le profil contient :

- identifiant du personnage, nom, race, sexe et niveau ;
- clé d'apparence de base ;
- clés d'équipement pour tête, torse, jambes, pieds, arme et main secondaire.

Les clés d'assets sont des identifiants, pas des URLs. Les URL GLB ne viennent jamais du navigateur ni du payload de mouvement. Le client conserve le profil lors des deltas de déplacement, et la vue 3D recharge son avatar si le profil répliqué change.

Le runtime composé accepte `resolveCharacterProfile` comme dépendance serveur. Ce résolveur doit lire le personnage sélectionné dans une source fiable (future base de données / service de personnages) et vérifier que le joueur authentifié en est propriétaire. Il ne faut pas y transmettre directement un profil fourni par le client. Aucun stockage de personnages ni sélection de personnage persistante n'est encore connecté.

Côté rendu, `resolveAppearance(player)` traduit `player.character.appearanceKey` et ses clés d'équipement en ressources GLB connues du client. Le modèle complet doit être assemblé à partir d'assets réellement présents et compatibles avec le squelette du personnage. Tant que le catalogue d'assets riggés et les modèles d'équipement ne sont pas livrés, le moteur ne prétend pas afficher une armure qui n'existe pas.

Le prototype fournit également `ASTREA.CharacterAppearanceCatalog.createResolver(manifest)`. Ce catalogue local autorise uniquement des chemins GLB sous `assets/`, associe les clés d'apparence aux modèles/animations et les clés d'équipement à des modèles d'attachement avec nom d'os et transformations locales. La vue multijoueur charge les pièces et les attache au squelette ; si une clé ou un os manque, la pièce n'est pas remplacée par un faux objet. Le manifeste doit être rempli avec les modèles riggés réels et leurs noms d'os exacts.

Un `CharacterProfileStore` serveur en mémoire est également disponible. Le backend peut enregistrer les personnages possédés par un joueur, puis sélectionner l'un de ses propres personnages. Le runtime utilise par défaut ce magasin pour résoudre le profil à l'arrivée dans le monde ; un résolveur externe reste injectable pour la future base de données. Le magasin est volatil et n'est pas une persistance de production. Les opérations `registerCharacter` et `selectCharacter` sont réservées au code serveur après authentification et vérification de propriété ; aucune route client ne permet de forger ou de sélectionner un profil arbitraire.


### Sélection en cours de session

Le transport HTTP de développement expose maintenant `POST /world/character/select`. Le corps n'accepte que `characterId` : l'identité du propriétaire vient de la session Bearer, puis `CharacterProfileStore.selectCharacter(playerId, characterId)` vérifie que le personnage appartient bien à ce joueur. Le serveur recharge ensuite le profil depuis son magasin et publie un événement `player.character-updated` dans la réplication. Le client HTTP applique cet événement sans perdre les autres données du joueur.

La sélection est refusée si le joueur n'est pas dans le monde, si des champs supplémentaires sont envoyés ou si le personnage appartient à un autre compte. Le client ne peut donc pas changer sa race, son niveau, son apparence ou son équipement en modifiant le JSON. La sélection reste volatile tant que le magasin est en mémoire. Le menu de sélection du prototype n'est pas encore relié à ce service : il n'existe pas encore de fournisseur d'identité ni de session navigateur configurés.


## Aperçu 3D fidèle dans la sélection de personnage

L'écran de sélection possède maintenant un canvas Three.js transparent dédié à l'aperçu du personnage sélectionné. `ASTREA.CharacterPreview` charge le modèle GLB de base, ses pièces d'équipement sur les os déclarés, et l'animation Idle. Il consomme exactement le même `ASTREA_CHARACTER_APPEARANCE_MANIFEST` et le même `CharacterAppearanceCatalog` que le joueur local et les avatars distants. La pièce d'armure, sa couleur et son apparence ne sont donc pas redessinées pour le menu : le menu recharge les mêmes assets que le personnage en jeu.

Le joueur local expose maintenant `Player.loadCharacterProfile(profile, manifest)`, qui résout la même clé d'apparence et les mêmes clés d'équipement. Le bouton Jouer lui transmet le profil sélectionné lorsqu'un roster authentifié est injecté dans `window.ASTREA_CHARACTER_ROSTER`. Le menu accepte des profils complets ou des entrées `{ profile: ... }`, et permet de remplacer la liste via `ASTREA.Select.setRoster(items)`.

**Limite actuelle à ne pas masquer :** le prototype contient encore un roster de démonstration et aucun fournisseur de session navigateur ni manifeste complet des sept races n'est branché. Sans `ASTREA_CHARACTER_ROSTER` issu du compte et sans `ASTREA_CHARACTER_APPEARANCE_MANIFEST` rempli avec les vrais GLB, l'aperçu 3D ne s'affiche pas et l'ancien personnage provisoire reste utilisé. Le système est prêt à charger fidèlement les armures et couleurs dès que les assets et profils réels sont fournis ; il ne prétend pas que ces modèles sont déjà présents.



## Vérification intégrée à deux clients — tranche suivante

Le test `Runtime/tests/two-client-world-integration.test.js` exerce maintenant le cycle de bout en bout du runtime HTTP de développement :

1. deux sessions de test issues d'identités injectées côté serveur rejoignent la même salle ;
2. le profil de personnage sélectionné est résolu par le magasin serveur et apparaît dans le snapshot ;
3. le premier client envoie une intention de déplacement, sans coordonnées finales ;
4. la simulation serveur avance un tick fixe et calcule la position ;
5. les deux clients récupèrent la position autoritaire via le flux de réplication ;
6. le départ du premier client est observé par le second.

Ce test valide l'interopérabilité du serveur, de la salle autoritaire, du transport HTTP et du client navigateur. Le pont de session et les points de raccordement Three.js sont maintenant présents dans le prototype, mais ce test Runtime ne remplace pas une validation Chromium à deux clients authentifiés, ni une authentification réelle ou un transport temps réel de production.

### Étapes suivantes obligatoires

- Raccorder un fournisseur d'identité réel et un hôte qui injecte des sessions courtes après vérification.
- Déployer le runtime avec les profils réels et une liste CORS stricte d'origines HTTPS.
- Exécuter le contrôle qualité Chromium et un scénario à deux navigateurs avec deux sessions distinctes.
- Vérifier les pertes réseau, reconnexions, limites de vitesse, collisions et autorité serveur avant toute mise en production.

Le mode local existant reste un outil de développement, jamais un mode solo autonome livré aux joueurs. Aucun avatar factice ni profil de démonstration ne doit être présenté comme un personnage connecté.


## Pont client du prototype Three.js

Le prototype `Prototype/v3.7/prototype/` charge maintenant `src/gameplay/multiplayer-session.js`, qui importe le client HTTP du Runtime et le relie au joueur local et à `ASTREA.MultiplayerView`.

En mode réseau, le joueur local n'applique plus de déplacement horizontal prédit par le navigateur. Les commandes caméra-relatives sont envoyées comme intentions, et la position locale est corrigée depuis les états serveur. Le pont sérialise les opérations de mouvement et de réplication pour conserver l'ordre des révisions. La vue distante continue d'interpoler les personnages dont l'apparence est résolue par le manifeste local d'assets GLB.

L'intégration est volontairement inactive sans `window.ASTREA_MULTIPLAYER_CONFIG` injecté par un hôte de confiance. Aucun jeton, fournisseur d'identité ou compte de démonstration n'est créé par le prototype. Voir `Prototype/v3.7/prototype/MULTIPLAYER_INTEGRATION.md` pour le contrat exact.

Cette tranche raccorde les interfaces du prototype au runtime, mais ne valide pas encore une session de production : il faut encore un fournisseur d'authentification réel, un serveur déployé, des personnages réellement enregistrés et un test Chromium à deux clients. Le transport HTTP par polling reste un transport de développement.


### Frontière d'authentification réelle

Le runtime expose désormais `createIdentitySessionIssuer({ verifyIdentityToken, ttlMs })`. L'hôte serveur branche son fournisseur d'identité sur le callback `verifyIdentityToken`, qui doit valider cryptographiquement la signature ainsi que l'émetteur, l'audience, l'expiration et les contraintes propres au fournisseur, puis retourner le `playerId` canonique du compte ASTREA. L'émetteur crée ensuite une session ASTREA courte. Aucun endpoint public de connexion ou de création de session n'est ajouté. L'intégration d'un fournisseur concret, le stockage partagé des sessions et la stratégie de révocation multi-instance restent à réaliser.


## État d'implémentation vérifié — 19 décembre 2026

Cette section actualise les décisions initiales ci-dessus lorsque le code a depuis évolué. Les paragraphes historiques décrivant les premiers prototypes ne doivent pas être lus comme l'état courant.

- Le Runtime comprend désormais un transport HTTP de développement, un adaptateur WebSocket optionnel fourni par l'hôte, un client navigateur HTTP/WebSocket, une salle autoritaire, une boucle de simulation et des tests d'intégration à deux clients.
- Les adaptateurs PostgreSQL pour profils de personnages, sessions, leases de shards, routes de joueurs et annuaire/capacité des serveurs sont présents. Les migrations correspondantes sont dans `Runtime/migrations/001_...` à `005_...`.
- Le routeur navigateur résout les serveurs via l'annuaire authentifié. Les réponses de route sont des objets directs ; le client tolère aussi l'ancien enveloppement `{ route }`. Les réponses de serveur restent enveloppées dans `{ server }`.
- Le prototype Three.js possède un pont multijoueur configurable, mais il reste inactif sans configuration injectée par un hôte de confiance. Le déploiement GitHub Pages du prototype ne déploie pas à lui seul le Runtime serveur.
- Un fournisseur d'identité concret, l'exploitation d'un Runtime public, la base PostgreSQL configurée, les secrets, le WebSocket de production, la supervision et les essais de charge restent à fournir par l'hôte. Les tests unitaires et simulés ne remplacent pas les essais contre PostgreSQL réel et plusieurs serveurs actifs.
- Le monde autoritaire et son historique de réplication restent locaux à chaque processus. Les leases évitent certains conflits de propriété d'un shard, mais ne constituent pas à eux seuls une simulation distribuée ni une réplication mondiale multi-serveurs.

Toute annonce de disponibilité en production doit donc attendre la configuration réelle de l'hôte, l'authentification et les essais de bout en bout multi-instance.
