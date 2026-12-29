# Graphite mouse

The MuTracer web viewer builds this mouse locally with
[Sculta 0.6.0](https://github.com/wrong-nebula/sculta/tree/v0.6.0)
([MIT](https://github.com/wrong-nebula/sculta/blob/v0.6.0/LICENSE)).
The CLI and native viewer cannot open this sketch.

Keep `mutracer` and `mutracer-assets` side by side with their npm dependencies
installed. From `mutracer-assets`, start the viewer.

```sh
../mutracer/node_modules/.bin/vite --config scripts/mouse-viewer.config.mjs --port 3966
```

Open the [bundled mouse](http://127.0.0.1:3966/#model=mouse) or preview
the [product](http://127.0.0.1:3966/#model=product) and
[earlier](http://127.0.0.1:3966/#model=vertices) versions from source.
Parts appear progressively. Wait for the grip texture before exporting.
Switch examples to cancel or use **Reset all** to retry.
