# Olive House

Explore a glass-walled coastal house with a reflecting pool and a single olive tree.
In the MuTracer web viewer, select **Tour** (the default) and press **Space** to play or pause the 35-second walkthrough.
Drag the timeline to jump to the lounge, kitchen or bedroom.
The other nine views stay fixed during playback.

Use **Dusk** to change the daylight and **Lights** to switch the fixtures on or off.
With **Open glass** off, each door on the tour opens briefly for the camera and closes behind it.

Render from the repository root. The video command uses a smaller frame and fewer samples for a faster preview.

```sh
mutracer-node render sources/olive-house/olive-house.mjs --size 768x432 --spp 4 --denoise temporal --sample-sequence frame -o tour.mp4
mutracer-node still sources/olive-house/olive-house.mjs --t 14 -o lounge.png
mutracer-node still sources/olive-house/olive-house.mjs --set view=Suite --set dusk=true -o suite.png
mutracer-node still sources/olive-house/olive-house.mjs --set view=Weave -o weave.png
```

Keep `joinery.glb`, both `.mtlx` files and all three `wool-*.webp` maps beside `olive-house.mjs`.
Viewing and rendering require no modeling runtime.

Original scene by Yi Shen · CC0. Sofa fabric adapted from Poly Haven’s
[Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) · CC0,
photographed by colormass and processed by Rico Cilliers.
