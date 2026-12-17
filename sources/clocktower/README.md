# Clocktower

[clocktower.mjs](./clocktower.mjs) builds a clock tower with its clockwork,
pendulum, camera move and day-to-night lighting in Three.js, with MaterialX
metals and volumetric mist. It needs no models or textures.

## View

Open **Clocktower** from the MuTracer viewer's Examples. For a plain Three.js
preview with standard materials and distance fog, run
`python3 -m http.server 8000 --bind 127.0.0.1` here and open
[index.html](http://127.0.0.1:8000/).

## Render

**Frames 40–615** at 24 fps make one 24-second loop, with 40 frames of motion
on each side for the temporal denoiser.

```sh
mutracer-node render clocktower.mjs --frames 40-615 -o clocktower.mp4
```

Defaults: 1920 × 1080, 8 spp, 6 bounces, hardware ray tracing and temporal
denoising. Add `--size 640x360 --spp 2` for a quick preview.

In MuTracer WebGPU, `setup({THREE, load, noise: true})` varies the fog density
in world space. The CLI supports only uniform fog, so leave `noise` off there.
