# Nomad · 荒原行者

Press Play in **Flight** to follow the walking refinery from the salt flats to the cab and out to a full view. The shot lasts 15 seconds. Use a 16:9 viewport to keep the entire machine in view at the end. Select a fixed view to watch the same walk from one place. Lower **Dust** to see more of the mountains.

Render the flight with MuTracer Node, or choose a fixed view for a still.

```sh
mutracer-node render sources/nomad/nomad.mjs -o nomad.mp4
mutracer-node still sources/nomad/nomad.mjs --set view=Ground --t 3 -o ground.png
```

The default render is 1920 × 1080 at 24 fps and 16 samples per pixel.

Original MuTracer Collection scene. No external models or textures are required.
