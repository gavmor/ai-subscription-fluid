# Liquid Layers WASM local patch series

`public/pvfs_single.js` is built from [kotsoft/liquid-layers-wasm](https://github.com/kotsoft/liquid-layers-wasm) at upstream commit `3c9e7e980dc96397b7f5ab7311013b66d038b998` with the two patches in this directory, in numeric order. These are dependency changes, not application-side collision workarounds. The corresponding local upstream commits are `f1e1bc3` and `800de26`.

To regenerate, check out that upstream commit in a separate directory, apply both patches with `git am`, then run from that checkout (with Docker and the `emscripten/emsdk:4.0.22` image available):

```sh
docker run --rm -v "$PWD:/src" -w /src emscripten/emsdk:4.0.22 \
  em++ src/pvfs.cpp src/pvfs_collision.cpp src/pvfs_interaction.cpp \
  src/pvfs_query.cpp src/pvfs_ops.cpp -std=c++23 -O3 -msimd128 \
  -mbulk-memory -ffast-math -fno-finite-math-only -sALLOW_MEMORY_GROWTH=1 \
  -sENVIRONMENT=web,worker -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU8,HEAPU16,HEAP32 \
  -sSINGLE_FILE=1 -o /src/pvfs_fixed.js
```

Copy `pvfs_fixed.js` to `public/pvfs_single.js` in this project. The committed generated file has SHA-256 `b353ee36de2af4586fb939d136220295f8174bc1111111aa5c14974549d2dc7c`.

The per-step cap now bounds unconstrained motion and derived velocity; a collision correction can move a particle farther when needed to exit a solid. This does not implement continuous collision detection or guarantee against tunneling through thin objects at arbitrary velocities.
