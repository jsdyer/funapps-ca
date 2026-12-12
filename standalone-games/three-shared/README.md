# Three.js for the FunApps arcade

These are unmodified production builds from the Three.js npm package. Each version's original MIT license is included and published beside the scripts.

| Release | Games | npm archive |
| --- | --- | --- |
| 0.128.0 | Sou’wester Survival and Some Good Kitchen Party | [three-0.128.0.tgz](https://registry.npmjs.org/three/-/three-0.128.0.tgz) |
| 0.185.1 | Kitchen Party Outta Hand | [three-0.185.1.tgz](https://registry.npmjs.org/three/-/three-0.185.1.tgz) |

On December 12, 2026, each npm archive passed its registry SHA-512 integrity check. The JavaScript files matched the games’ original CDN versions byte for byte. The hub build verifies SHA-256 hashes using [scripts/three_shared.py](../../scripts/three_shared.py) and serves the files from the same origin as the games.

To refresh, download the pinned archive, verify the archive against the npm registry's `dist.integrity`, then extract `package/LICENSE` as `LICENSE.txt` and the files below from `package/build/`. Keep the 0.185.1 module and core together because the module uses a relative import. Review the build checksums and test all three games with external requests blocked.

- 0.128.0 uses [three.min.js](https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js), a classic script that provides the global THREE object.
- 0.185.1 uses [three.module.min.js](https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.min.js) and [three.core.min.js](https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.core.min.js).
