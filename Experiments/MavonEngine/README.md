# MavonEngine evaluation for ASTREA

This workspace is deliberately isolated from the production prototype.

## Why it is isolated

- ASTREA's browser prototype is pinned to Three.js r128 (npm version 0.128.0).
- MavonEngine Core 0.0.33 declares Three.js 0.188.0 as a peer dependency and requires Node.js >=24.
- Therefore MavonEngine must not be imported into or installed in the r128 prototype dependency tree until a migration is separately approved and proven by comparative tests.
- This experiment installs MavonEngine and its declared peer dependencies in its own directory. It does not replace ASTREA's renderer, physics adapter, network runtime, or production entry point.

## Install and verify

From this directory, with Node.js 24 or newer:

```sh
npm install
npm run verify:install
```

The GitHub Actions workflow for this branch runs the same installation check.

## Evaluation gates before any production integration

1. Confirm clean dependency installation on Node.js 24.
2. Inspect the actual public APIs and build a minimal isolated scene.
3. Compare Three.js 0.188 rendering and mobile performance against ASTREA's current r128 prototype.
4. Test Rapier character movement, collisions, input, and GLB animation.
5. Test server-authoritative multiplayer and measure latency, bandwidth, reconnect behavior, and server load.
6. Check mobile browser support and deployment requirements.
7. Document migration cost and compatibility gaps.

No production files are changed by this experiment. Do not merge an engine migration based on package installation alone.
