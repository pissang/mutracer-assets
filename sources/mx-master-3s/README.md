# MX Master 3S

Open **MX Master 3S** in the MuTracer web viewer. Select **Studio**, **Profile**, **Scroll wheel**, **Rear** or **Top**. Switch **Finish** between graphite and white porcelain to inspect the shape. Use the viewer’s image export for a still.

For a local preview with the two repositories side by side, run these commands from the assets repository in separate terminals.

```sh
npm run serve -- --port 8113
(cd ../mutracer && VITE_SKETCH_ASSETS_BASE=http://127.0.0.1:8113/ npm run viewer -- --host 127.0.0.1 --port 4312)
```

Open [the local example](http://127.0.0.1:4312/#model=mx-master-3s). After editing [the studio](studio.js) or [the model](model/), run `node scripts/bundle-mx.mjs` from the assets repository and reload.

The browser builds the mouse in millimetres with Y up. The first load needs about 2.4 MB of WASM before compression. The mesh has about 1.6 million triangles. The [USD BRep workflow](../../docs/usd-brep.md) requires the web viewer and is unavailable in the CLI and native viewer.

## Credits

Yi Shen, [MIT](../../LICENSE). [Logitech’s product photographs](https://www.logitech.com/en-us/shop/p/mx-master-3s) and [the Sketchfab model](https://sketchfab.com/3d-models/logitech-mx-master-3s-e3f9cfe03c0e4aa79570cfd2402e65fd) served as visual references. All geometry and surface textures are generated procedurally. The viewer supplies [NVIDIA USD BRep](https://github.com/NVIDIA-Omniverse/usd-brep) under the Apache License 2.0.
