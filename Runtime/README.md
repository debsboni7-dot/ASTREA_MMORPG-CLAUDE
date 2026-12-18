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
- **Session registry and command gateway:** in-memory session lifecycle, expiry/revocation, and a gateway that derives player identity from a session created only after an external authentication provider verifies it. This is not an authentication provider, persistent session store, or network transport.
- **Authoritative world room:** in-memory shared player roster, authenticated join/leave, normalized movement intent, revisioned world deltas, snapshots and reconnect planning. It is transport-independent and does not yet simulate displacement, persist world state, or connect real clients.
- Rapier is pinned to `@dimforge/rapier3d-compat` 0.21.0. AUP returns plain data and has no Three.js dependency.
- No socket transport, authentication provider, database, or production session persistence is implemented here yet.
- Component payloads are JSON-compatible data only. Arbitrary player-supplied code is never executed.

## Verification

The initial AUC/AUP/AUBE/AUCO/AUE foundations, protocol, dispatcher, session registry and authenticated gateway are covered by 45 Node unit tests; the latest CI run passed (45/45): https://github.com/debsboni7-dot/ASTREA_MMORPG-CLAUDE/actions/runs/50303089461. The `.github/workflows/runtime-tests.yml` workflow runs these tests on future Runtime changes.

## Run tests

From this folder:

```bash
npm test
```

## Next modules

Extend AUP with character controllers, material properties and ASTREA-specific systems; integrate AUBE actions and AUCO inventory deltas into server transactions; connect AUE progression to authoritative character persistence. All five engines and the protocol are initial foundations, not a complete MMORPG or live server. The first public gameplay slice must connect two clients to an authoritative server; local runtime tests are development-only.
