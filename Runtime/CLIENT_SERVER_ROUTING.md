# ASTREA client server routing

## Runtime contract

The authenticated server directory exposes:

- `GET /servers`: live, lease-backed destinations with available capacity.
- `GET /servers/:serverId`: resolve a specific active server to its configured public HTTP endpoint.
- `GET /player/route`: retrieve the authenticated character's permanent origin and current route.
- `POST /player/transfer/request`: reserve destination capacity and create a temporary visit request.
- `POST /player/transfer/accept`: accept the pending visit on the destination server.
- `POST /player/transfer/return`: return the character to its permanent origin.

Every endpoint requires the same short-lived ASTREA bearer session. The directory never accepts a client-supplied endpoint. It returns only endpoints registered by a server holding the current PostgreSQL shard lease and a fresh heartbeat.

## Browser helper

Import `createAstreaServerRouter` from `Runtime/src/multiplayer/browser-server-router.js`.

The host supplies:
- `bootstrapEndpoint`: an authenticated ASTREA HTTP entry point, not a player-selected server address.
- `getAccessToken()`: returns the current short-lived ASTREA session token.
- `connectToServer({ endpoint, accessToken, route, server })`: constructs the actual HTTP or WebSocket world client for the resolved endpoint and returns it.
- Optional `fetchImpl` for tests.

The helper provides `resolveOrigin()`, `reconnectToOrigin()`, `requestVisit(serverId)`, and `returnToOrigin()`. It validates resolved endpoints and permits HTTPS in production; plain HTTP is restricted to localhost development.

## Prototype integration

`Prototype/v3.7/prototype/src/gameplay/multiplayer-session.js` now uses the router when the host sets `ASTREA_MULTIPLAYER_CONFIG`. The existing `baseUrl` is the bootstrap endpoint and the existing short-lived `sessionToken` is used for authenticated directory lookups. The session connects to the permanent origin before joining the world.

The session also exposes:
- `ASTREA.MultiplayerSession.visitServer(serverId)`
- `ASTREA.MultiplayerSession.returnToOrigin()`

Both operations leave the previous local world view before switching, resolve the destination through the directory, and reconnect the selected character. If a visit fails while pending, the client attempts to cancel the pending transfer and reconnect to the origin. If the application closes during a visit, the verified identity-session issuer's login resolution returns the player to the permanent origin on the next login.

## Host responsibilities and limits

The host must configure a real HTTPS `worldShard.publicEndpoint`, a valid `worldShard.maxPlayers`, a stable shard ID, a PostgreSQL pool, and the shard lease guard. It should supply `worldShard.getCurrentPlayerCount()` so capacity reports reflect actual occupancy. The public endpoint must route the HTTP API to that server; the WebSocket host/path and TLS termination remain deployment configuration and are supplied by `connectToServer`.

The browser helper does not invent deployment addresses, provision servers, or replace identity verification. The current visit workflow is an authenticated technical transfer, not yet a friend-invitation UX. A production deployment still needs a central entrypoint/load balancer, real WebSocket transport configuration, Android device testing, and end-to-end tests against PostgreSQL and two running server instances.


## Format des réponses JSON

Les routes de joueur renvoient actuellement l'objet route directement :
- `GET /player/route` : `{ originServerId, currentServerId, transferStatus, ... }`
- `POST /player/transfer/request` : le même objet avec l'état `pending` et la destination demandée.
- `POST /player/transfer/accept` : le même objet après confirmation, avec `currentServerId` égal au serveur de destination.
- `POST /player/transfer/return` : l'objet route après retour à l'origine.

Les réponses du répertoire serveur restent enveloppées : `GET /servers/:serverId` renvoie `{ server }`. Le routeur navigateur tolère aussi l'ancien format enveloppé `{ route }` pour les réponses de route, afin de rester compatible avec les hôtes de transition. Il vérifie l'identifiant de destination avant de connecter le client.
