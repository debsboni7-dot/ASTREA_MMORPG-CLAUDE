# Intégration multijoueur du prototype ASTREA

## État de cette tranche

Le prototype Three.js possède maintenant un pont client vers les transports HTTP et WebSocket du runtime :

- le joueur local transmet des intentions de déplacement relatives à la caméra ;
- en mode réseau, `Player.update` ne calcule plus sa position horizontale ;
- les coordonnées locales sont appliquées depuis les états autoritaires du serveur ;
- les autres joueurs sont rendus par `ASTREA.MultiplayerView`, uniquement si leur profil serveur correspond à une entrée d'assets GLB connue du manifeste ;
- les commandes et la réplication sont sérialisées par le pont afin d'éviter les réponses HTTP concurrentes qui désordonnent les révisions ;
- les intentions de déplacement actives sont rafraîchies périodiquement ; le serveur les expire après 0,75 seconde sans nouvelle commande afin qu'une perte réseau arrête le joueur ;
- les animations locales restent pilotées par les entrées, tandis que les animations distantes suivent l'état répliqué.

Le mode local du prototype reste disponible lorsqu'aucune configuration réseau n'est injectée. Il s'agit d'un mode de développement, pas d'une connexion MMORPG ni d'une identité de joueur.

## Contrat d'intégration avec l'hôte authentifié

Le prototype ne crée aucune identité, aucun compte et aucun jeton. Un hôte applicatif de confiance doit :

1. authentifier le joueur avec un fournisseur réel ;
2. créer côté serveur une session courte via `SessionRegistry.createFromVerifiedIdentity` après vérification ;
3. configurer le runtime avec `allowedOrigins: ["https://origine-du-prototype.example"]` ; le serveur autorise uniquement ces origines exactes et refuse les jokers CORS ;
4. enregistrer les personnages appartenant à ce joueur dans `CharacterProfileStore` et sélectionner le personnage autorisé ;
5. injecter avant le chargement du prototype la configuration suivante, avec des valeurs issues de la session authentifiée :

```html
<script>
  window.ASTREA_MULTIPLAYER_CONFIG = {
    enabled: true,
    baseUrl: "https://serveur-authentifie.example",
    sessionToken: "JETON_COURT_DUREE_INJECTE_PAR_L_HOTE",
    localPlayerId: "IDENTIFIANT_AUTHENTIFIE"
  };
</script>
```

Ce bloc est un contrat d'intégration, pas une configuration à publier avec de vraies valeurs. Ne jamais committer de jeton, clé API, mot de passe ou identité personnelle. Le jeton est transmis uniquement dans l'en-tête Authorization et ne doit pas être conservé dans le stockage navigateur.

Le navigateur vérifie que l'identité annoncée correspond au joueur retourné par le serveur. Il envoie ensuite uniquement `characterId` ; le profil complet, l'apparence et l'équipement sont résolus par le serveur. Le serveur doit vérifier la propriété du personnage avant de le sélectionner.

En production, `baseUrl` doit être en HTTPS. HTTP n'est accepté que pour `localhost` ou `127.0.0.1` en développement. Le serveur doit aussi être créé avec une liste `allowedOrigins` qui contient exactement l'origine du site du prototype. Les requêtes de pré-vérification CORS n'acceptent que GET/POST et les en-têtes Authorization/Content-Type ; aucun joker n'est autorisé.

## Limites connues, non déclarées comme terminées

- Aucun fournisseur d'authentification de production n'est encore raccordé.
- Le transport HTTP utilise du polling et le transport WebSocket fournit une réplication temps réel, mais aucun service de jeu de production n'est encore déployé.
- Le serveur doit être déployé, sécurisé, supervisé, configuré avec les profils de personnages réels et une liste CORS d'origines exactes.
- `Runtime/tests/two-client-world-integration.test.js` valide le runtime HTTP ; le contrôle qualité possède aussi un scénario Chromium à deux clients avec des sessions de test locales. Ces tests ne remplacent pas encore deux comptes authentifiés par un fournisseur réel.
- Les collisions et la validation des déplacements par la géométrie réelle du monde restent à intégrer au moteur autoritaire.

## Prochaine validation

1. Fournir un hôte d'authentification réel qui injecte la configuration de session.
2. Démarrer le runtime avec le magasin des personnages réellement autorisés.
3. Ouvrir deux clients Chromium avec deux sessions distinctes.
4. Vérifier sélection du personnage, déplacement serveur, réplication des avatars GLB, arrêt, départ et reconnexion.
5. Vérifier le comportement mobile et les pertes réseau avant toute fusion dans `main`.


Le workflow GitHub Pages publie les clients partagés `http-world-client.js` et `websocket-world-client.js` sous `/Runtime/src/multiplayer/`. Le prototype hébergé importe ainsi les mêmes clients que les tests et le runtime, sans copie divergente du protocole.


### Authentification réelle

Le backend hôte doit vérifier le jeton du fournisseur d'identité, puis appeler `runtime.createIdentitySessionIssuer({ verifyIdentityToken }).issue(identityToken)` côté serveur. Il transmet ensuite au client uniquement la session ASTREA courte et le `playerId` canonique. Ne jamais décoder un JWT sans vérifier sa signature, ne jamais accepter un `playerId` choisi par le navigateur et ne jamais exposer l'émetteur comme endpoint public non protégé. Aucun fournisseur précis n'est encore branché.


## Protections du transport WebSocket

L'adaptateur temps réel applique aussi des limites locales : 256 connexions simultanées par défaut, délai d'authentification de 10 secondes, taille maximale de message de 8 Kio et fermeture des clients dont la file de sortie dépasse 256 Kio. Ces limites réduisent les risques de saturation d'un processus, mais ne remplacent pas les limites réseau, le rate limiting distribué ni la supervision d'une infrastructure de production. L'hôte doit conserver `maxPayload: 8 * 1024` sur son WebSocketServer et fermer l'adaptateur avant l'arrêt du runtime.

Le serveur WebSocket revalide également les sessions pendant la diffusion périodique. Une session révoquée est immédiatement déconnectée et le joueur est retiré du monde. Les commandes entrantes sont traitées en série afin d'éviter les courses entre authentification, sélection de personnage, entrée dans le monde et déconnexion.


## Hébergement d'un shard protégé par bail PostgreSQL

Pour un serveur de production qui utilise PostgreSQL, le runtime peut acquérir et renouveler automatiquement le bail d'un shard avant d'ouvrir son port HTTP :

```js
const runtime = createAstreaMultiplayerRuntime({
  postgresPool,
  worldShard: {
    shardId: "astrea-central-01",
    worldId: "astrea",
    instanceId: process.env.ASTREA_INSTANCE_ID,
    leaseMs: 30_000,
    renewEveryMs: 10_000
  }
});
await runtime.start({ host: "0.0.0.0", port: 8124 });
```

Le bail doit être migré avec `Runtime/migrations/003_world_shard_leases.sql`. Si le serveur ne peut plus renouveler son bail, il cesse la simulation, refuse les accès HTTP au monde et ferme les connexions WebSocket. Le garde-fou utilise une échéance locale monotone pour ne pas prolonger un bail à cause d'un changement de l'horloge système. Cette protection garantit un seul propriétaire actif dans le runtime, mais la distribution des joueurs entre shards et la diffusion inter-serveurs restent à construire.


## Transport WebSocket temps réel

Le prototype conserve HTTP comme transport par défaut pour les tests locaux et la compatibilité. Un hôte authentifié peut activer le transport temps réel en injectant avant le chargement du jeu une configuration avec `transport: "websocket"`, `baseUrl` en HTTPS et `realtimeUrl` en WSS. En développement local uniquement, HTTP et WS sur localhost restent autorisés. Le client WebSocket réutilise le même jeton ASTREA de courte durée et ne transmet que des intentions de déplacement ; les positions restent exclusivement calculées par le serveur.

Exemple de configuration côté hôte :

```js
window.ASTREA_MULTIPLAYER_CONFIG = {
  enabled: true,
  transport: "websocket",
  baseUrl: "https://game.astrea.example",
  realtimeUrl: "wss://game.astrea.example/world/realtime",
  sessionToken: shortLivedAstreaSession,
  localPlayerId: authenticatedAstreaPlayerId
};
```

Le serveur doit attacher `runtime.attachWebSocketTransport(...)` au chemin `/world/realtime` et autoriser exactement l'origine du jeu. Le mode HTTP reste utilisé si `transport` est absent.
