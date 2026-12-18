# ASTREA Runtime

This folder is the clean, modular runtime track. The existing Three.js r128 prototype remains preserved under `Prototype/v3.7/` while responsibilities are extracted and rebuilt incrementally.

## Current implementation

- **AUC — ASTREA Universal Core:** initial data-only component registry, composable game objects, stable object IDs and serialization.
- **AUP — ASTREA Universal Physics:** initial Rapier 3D adapter with fixed-step simulation, fixed/dynamic box bodies, state snapshots and safe disposal.
- Rapier is pinned to `@dimforge/rapier3d-compat` 0.21.0. AUP returns plain data and has no Three.js dependency.
- No network, database, or server authority is implemented here yet.
- Component payloads are JSON-compatible data only. Arbitrary player-supplied code is never executed.

## Verification

The initial AUC and AUP implementations currently have 10/10 Node unit tests passing in the cloud sandbox. The `.github/workflows/runtime-tests.yml` workflow runs these tests on future Runtime changes.

## Run tests

From this folder:

```bash
npm test
```

## Next modules

Extend AUP with character controllers, material properties and simplified ASTREA-specific systems, then AUBE, AUCO and AUE. The first public gameplay slice must connect two clients to an authoritative server; local runtime tests are development-only.
