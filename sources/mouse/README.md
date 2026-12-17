# Local mouse sketches

Keep `mutracer`, `mutracer-assets` and `mutracer-sketch-runtime` side by side.
Install the Viewer dependencies and follow the [runtime setup](../../../mutracer-sketch-runtime/README.md).
Include `http://127.0.0.1:3966` in the runtime’s `origins.json` array.

From the assets repository, start the local web Viewer.

```sh
SKETCH_RUNTIME_URL=http://localhost:3965/ ../mutracer/node_modules/.bin/vite --config scripts/mouse-viewer.config.mjs --port 3966
```

Open the [product mouse](http://127.0.0.1:3966/#model=product) or the
[earlier mouse](http://127.0.0.1:3966/#model=vertices). Each load builds
the model in your browser. Parts appear progressively and the grip texture
can arrive later. Wait for the complete model and texture before exporting.
Switch examples to cancel. **Reset all** retries a failed load.

The web catalog loads the product mouse from `mouse.mjs`, a single module
that builds through the [hosted runtime](https://mutracer-sketch-runtime.meimu-studio.com/).
After editing the sources, run `node scripts/bundle-mouse.mjs` and commit the
result. The mouse is unavailable in the CLI and native viewer.
