# Moonlit Grove · 月夜菌林

Fireflies light the gills and thin edges of five mushroom caps above a mossy log.
In the [local MuTracer viewer](../../docs/sketches.md#preview-in-the-viewer),
open **Moonlit Grove** and choose **Night** (default), **Dusk**, **Jade** or
**Dawn** under **Mood**. **Fireflies** and **Mist** scale the preset’s glow and
fog density from 0 (off) to 2 (double). Both start at 1 and keep their values
when you switch moods.

## Render

Keep `lantern.glb` beside `moonlit-grove.mjs`. From the repository root, render
a quick preview, the default 1600 × 900 still at 256 samples per pixel, or a custom mood.

```sh
mutracer-node still sources/moonlit-grove/moonlit-grove.mjs --size 800x450 --spp 32 -o preview.png
mutracer-node still sources/moonlit-grove/moonlit-grove.mjs -o moonlit-grove.png
mutracer-node still sources/moonlit-grove/moonlit-grove.mjs --set mood=Jade --set fireflies=1.2 --set mist=0.8 -o jade.png
```

Low sample counts can soften the gills and leave noise in the mist.

## Credits

Original scene and materials based on the supplied concept art. The included firefly
abdomen was modeled in Sculta. No Sculta installation is required.
