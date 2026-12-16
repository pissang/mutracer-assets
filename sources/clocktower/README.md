# Clocktower

[clocktower.mjs](./clocktower.mjs) builds the tower, clockwork, pendulum,
camera and day-to-night lighting in Three.js. No models or textures are required.

**Render frames 40–615 inclusive** for a 24-second loop at 24 fps.
The 40 extra frames at each end give the temporal denoiser motion across the cut.

```sh
mutracer-node render clocktower.mjs --frames 40-615 -o clocktower.mp4
```

Use a MuTracer CLI with Three.js volume conversion and hardware ray tracing.
The defaults are 1920×1080, 8 samples per pixel, 6 bounces and temporal denoising.
For a faster preview, add `--size 640x360 --spp 2`.

To inspect the motion, run `python3 -m http.server 8000 --bind 127.0.0.1`
in this directory and open [the preview](http://127.0.0.1:8000/).
The preview loads Three.js from a CDN and uses standard materials and distance fog.
MuTracer loads the embedded MaterialX graphs and renders volumetric scattering.

For MuTracer WebGPU, call `setup({THREE, load, noise: true})` to vary the
fog density in world space. The native CLI supports only uniform fog, so
leave `noise` off (the default) for CLI renders.
