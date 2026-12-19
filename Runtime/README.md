# ASTREA Runtime

This folder is the clean, modular runtime track. The existing Three.js r128 prototype remains preserved under `Prototype/v3.7/` while responsibilities are extracted and rebuilt incrementally.

## Current implementation

- **AUC — ASTREA Universal Core:** initial data-only component registry, composable game objects, stable object IDs and serialization.
- **AUP — ASTREA Universal Physics:** initial Rapier 3D adapter with fixed-step simulation, fixed/dynamic box bodies, state snapshots and safe disposal.
- **AUBE — ASTREA Universal Behavior Engine:** bounded data-only graph validator and deterministic evaluator with trusted condition/action registries; cycles, unreachable nodes, unknown actions and executable payloads are rejected.
- **AUCO — ASTREA Universal Creation Engine:** versioned recipe registration, ingredient planning and AUC object materialization; inventory is not mutated by the client-side plan.
- **AUE — ASTREA Universal Evolution Engine:** configurable character/skill experience curves, use-based skill progression, death XP retention and a 10-billion stat cap.
- **Multiplayer protocol:** versioned command envelopes, strict payload validation, 4 KB command limit and per-session anti-replay sequence gate. Player identity is derived from the server session, not trusted from the client.
- **Server dispatcher:** transport-agnostic authoritative command dispatcher; routes only registered trusted handlers, derives player identity from authenticated session context and emits JSON-safe events.
- **Session registry and command gateway:** in-memory sessions remain the default for local tests; when `postgresPool` is supplied, the runtime automatically uses `PostgresSessionRegistry` for shared session lookup, expiry and revocation across runtime processes. Bearer tokens are stored only as SHA-256 hashes. A gateway derives player identity from a session created only after an external authentication provider verifies it.
- **Authoritative world room:** in-memory shared player roster, authenticated join/leave, normalized movement intent, revisioned world deltas, snapshots and reconnect planning. Server-owned fixed ticks simulate walking and sprint displacement; client-supplied positions are never accepted. A controllable fixed-rate loop drives the room at 20 Hz by default. World state remains in-memory.
- **Composed multiplayer runtime:** one factory wires the authoritative room, in-memory session registry, HTTP transport and fixed-rate simulation loop into a start/stop server lifecycle. Session issuance remains outside the HTTP API and must follow real provider verification.
- **HTTP multiplayer transport and browser client:** dependency-free Node.js HTTP endpoints plus a browser-compatible client for authenticated join, movement intent, revision-based delta polling, stale-history snapshot recovery and leave. The client only applies server-authoritative positions. HTTP remains useful for local integration and compatibility.
- Rapier is pinned to `@dimforge/rapier3d-compat` 0.21.0. AUP returns plain data and has no Three.js dependency.
- **Authenticated WebSocket transport and browser client:** optional host-supplied WebSocketServer adapter using short-lived ASTREA sessions, server-derived player identity, exact origin allowlists, bounded message sizes, a 256-client default cap, authentication timeouts, slow-consumer backpressure closure and revisioned authoritative delta streaming. The browser client supports join, movement intent, character selection, resume and leave. The host owns the WebSocket package, TLS, reverse-proxy upgrade configuration, and transport lifecycle. The world room and session registry remain process-local, so this is not yet a horizontally scaled production cluster.
- No concrete identity provider or shared persistent session registry is implemented yet. PostgreSQL character persistence is available through an injected node-postgres-compatible pool.
- Component payloads are JSON-compatible data only. Arbitrary player-supplied code is never executed.

## Verification

The runtime foundations, multiplayer protocol, dispatcher, session registry, authoritative room and HTTP transport are covered by Node unit tests. The `.github/workflows/runtime-tests.yml` workflow runs the suite on Runtime changes; see the latest run in GitHub Actions for the verified count.

## Run tests

From this folder:

```bash
npm test
```

## Next modules

Extend AUP with character controllers, material properties and ASTREA-specific systems; integrate AUBE actions and AUCO inventory deltas into server transactions; connect AUE progression to authoritative character persistence. All five engines and the protocol are initial foundations, not a complete MMORPG or live server. Next: connect the client adapter to the Three.js prototype scene and render remote player entities using the actual selected character model; then integrate a real authentication provider and production realtime hosting. Local HTTP transport is development-only.


## Browser prototype integration safeguards

The HTTP server accepts browser cross-origin requests only when the host passes an exact `allowedOrigins` list to `createAstreaMultiplayerRuntime` or `createAstreaHttpServer`. Wildcard origins are rejected. Preflight requests are limited to GET/POST and the Authorization/Content-Type headers. Configure the deployed prototype's origin explicitly; an empty list disables cross-origin browser access.

The authoritative room also expires movement intent after 0.75 seconds without a refresh by default. The browser bridge refreshes active movement every 0.25 seconds. This fail-safe prevents a dropped client from leaving its character running indefinitely. The timeout can be configured with `movementInputTimeoutSeconds` when constructing `AuthoritativeWorldRoom`.


## Real identity-provider integration

The runtime now exposes `runtime.createIdentitySessionIssuer({ verifyIdentityToken, ttlMs })`. The trusted host application calls the returned `issue(identityToken)` method after receiving a token from its identity provider. The supplied verifier must cryptographically validate the token signature and validate issuer, audience, expiry, and any provider-specific nonce/token-use requirements, then return only a canonical `{ playerId }` for the ASTREA account.

The issuer creates a short-lived ASTREA bearer session only after verification succeeds. It does not decode JWTs itself, accept a player ID from the browser, expose a public login route, or choose an identity vendor. Keep this call server-to-server and return the resulting short-lived session to the authenticated game client over HTTPS. The current session registry is in-memory, so production deployment still needs a shared durable session store/revocation strategy when running multiple server instances.


## Durable character profiles

The composed runtime can now opt into the existing versioned, atomic JSON character store by passing `characterProfileFilePath` to `createAstreaMultiplayerRuntime`. The runtime initializes it before opening the HTTP listener and flushes pending writes during shutdown. The store preserves account ownership, all owned character profiles, and the selected character across restarts. The default remains in-memory when no path is supplied, so tests and ephemeral prototypes do not create files unexpectedly.

Example:

```js
const runtime = createAstreaMultiplayerRuntime({
  characterProfileFilePath: "/var/lib/astrea/characters.json"
});
await runtime.start({ host: "127.0.0.1", port: 8124 });
```

This adapter uses atomic, versioned local JSON snapshots and is intended for development or a single server process. It is not a multi-instance database: production clusters still need a transactional shared database and coordinated ownership/selection writes. Keep the file outside the public web root and restrict filesystem permissions.


## PostgreSQL character repository foundation

PostgresCharacterProfileRepository and PostgresSessionRegistry provide shared PostgreSQL adapters for character ownership/selection and authenticated sessions. They accept a node-postgres-compatible pool by dependency injection, so the runtime package does not bundle credentials or a database driver. Apply `Runtime/migrations/001_character_profiles.sql` and `Runtime/migrations/002_player_sessions.sql` through the deployment's migration process before using them.

The runtime constructs both PostgreSQL repositories with `createAstreaMultiplayerRuntime({ postgresPool })`. The pool is supplied by the trusted server host; no database URL, password, or player identity is accepted from the browser. Startup executes readiness checks for both repositories before opening the HTTP listener. Apply both migrations first, then pass a configured `pg.Pool` (or compatible implementation). The host owns the pool lifecycle and should close it after `runtime.stop()`.

The repository exposes asynchronous operations for registration, ownership-checked selection, profile lookup, listing, and removal. SQL values are parameterized, character IDs are globally unique, and the selection table has a composite foreign key that prevents selecting another player's character. The multiplayer HTTP runtime now awaits profile lookup and selection operations, so this asynchronous repository can be injected through the existing characterProfiles option. The in-memory and JSON stores remain compatible because awaiting a synchronous return value is supported by JavaScript. The host remains responsible for constructing and closing its PostgreSQL pool.

Production rollout still requires a managed PostgreSQL instance, TLS and restricted network access, least-privilege database credentials, automated backups and restore drills, migration execution, connection-pool sizing, and integration tests against a real PostgreSQL service. The repository's unit tests use a query-contract fake and do not claim to replace database integration tests.


## Realtime WebSocket world transport

The runtime now exposes `runtime.attachWebSocketTransport({ webSocketServer })`. The host supplies a WebSocketServer-compatible instance, such as one created with the `ws` package and attached to `runtime.server`. The transport authenticates the first text message against the existing short-lived ASTREA session registry, derives player identity only from that session, enforces the configured exact origin allowlist, and forwards authoritative room deltas after simulation ticks. Client messages carry movement intent, never world positions.

Browser clients can use `createWebSocketWorldClient({ url, sessionToken })` from `Runtime/src/multiplayer/websocket-world-client.js`. It joins the world, applies snapshots and revisioned deltas, and sends movement or character-selection commands. The host must configure the WebSocket server with a payload limit no greater than the transport's 8 KiB default and close the transport before shutting down the HTTP server. The adapter defaults to at most 256 connected clients, disconnects unauthenticated sockets after 10 seconds, and closes slow consumers when their buffered output exceeds 256 KiB. These are protective per-process defaults, not a substitute for edge-level connection limits and distributed rate limiting.

Example host wiring (the host application must install and own the `ws` package):

```js
import { WebSocketServer } from "ws";
import { createAstreaMultiplayerRuntime } from "./src/server/astrea-multiplayer-runtime.js";

const runtime = createAstreaMultiplayerRuntime({
  postgresPool,
  allowedOrigins: ["https://game.astrea.example"]
});
const webSocketServer = new WebSocketServer({
  server: runtime.server,
  path: "/world/realtime",
  maxPayload: 8 * 1024
});
const realtime = runtime.attachWebSocketTransport({ webSocketServer });
await runtime.start({ host: "0.0.0.0", port: 8124 });

// On shutdown: realtime.close(); webSocketServer.close(); await runtime.stop();
```

This provides an authenticated realtime transport adapter, not a complete production deployment. The host still owns TLS termination, WebSocket package updates, reverse-proxy upgrade settings, edge-level connection limits, distributed rate limiting, horizontal fan-out/pub-sub, durable sessions, and operational monitoring. The current authoritative room remains process-local; multiple game servers need shared world ownership or deterministic shard routing before they can host one shared world.


## Shared PostgreSQL sessions

When `postgresPool` is configured and no custom `sessions` adapter is injected, the runtime selects `PostgresSessionRegistry` automatically. It stores SHA-256 hashes of short-lived bearer tokens rather than raw tokens, derives the account identity from the stored session row, checks expiry on every HTTP request and WebSocket message/replication cycle, and supports revocation and expired-session cleanup.

The adapter is asynchronous, so HTTP and WebSocket boundaries await session validation. Multiple runtime processes connected to the same PostgreSQL database can recognize and revoke the same ASTREA session. Apply `Runtime/migrations/002_player_sessions.sql` after the character-profile migration. The host should periodically call `await runtime.sessions.pruneExpired()` from a trusted maintenance task. A shared session registry does not make the authoritative world room distributed: player positions, simulation ticks and replication history are still owned by one process/shard. Multi-instance world ownership and cross-shard fan-out remain separate work.


## PostgreSQL world-shard leases

When `postgresPool` is configured, the runtime also exposes `runtime.worldShards`, a `PostgresWorldShardRegistry`. Apply `Runtime/migrations/003_world_shard_leases.sql` before using it. The registry provides atomic shard acquisition, lease renewal, release, active-owner lookup and monotonically increasing fencing tokens. If a lease expires and another instance acquires the shard, it receives a higher fencing token; downstream writes and command handlers must reject stale tokens.

The runtime can enforce the lease automatically:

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

Startup acquires the lease before opening the HTTP listener. HTTP world endpoints and WebSocket world commands are gated by the active lease. The runtime renews it periodically; if renewal is rejected, the simulation stops, HTTP world access returns 503, and connected WebSocket clients are disconnected. Graceful shutdown releases the exact owner/fencing-token lease.

This prevents two healthy runtime instances from simultaneously serving writes for the same shard, but it is not a distributed simulation. The current room, simulation and replication history remain process-local. The host still needs deterministic player-to-shard routing, cross-instance event fan-out, and downstream enforcement of fencing tokens in any external state store. The lease table alone does not synchronize player positions or make one in-memory room visible to every server.


Les opérations d'acquisition, de renouvellement et de libération utilisent `clock_timestamp()` côté PostgreSQL pour arbitrer les propriétaires entre machines, sans dépendre de l'horloge murale de chaque serveur. Le garde-fou local mesure le temps écoulé avec une horloge monotone et utilise une échéance volontairement conservatrice pendant les appels réseau.
