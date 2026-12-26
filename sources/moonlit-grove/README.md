# Moonlit Grove · 月夜菌林

A firefly lights the gills and the thin edge of a mushroom cap above a mossy log.
In the [local MuTracer viewer](../../docs/sketches.md#preview-in-the-viewer),
open **Moonlit Grove** for a single still.

## Render

Keep `lantern.glb` beside `moonlit-grove.mjs`. From the repository root, render
a quick preview or the default 1600 × 900 image at 256 samples per pixel.

```sh
mutracer-node still sources/moonlit-grove/moonlit-grove.mjs --size 800x450 --spp 32 -o preview.png
mutracer-node still sources/moonlit-grove/moonlit-grove.mjs -o moonlit-grove.png
```

Low sample counts can soften the gills and leave noise in the mist.

## Credits

Original scene and materials based on the supplied concept art. The included firefly
abdomen was modeled in Sculta. No Sculta installation is required.
