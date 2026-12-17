# Velocity

A striped metal marble rides from a six-basket wheel through a spring launch,
two vertical loops and a spiral climb in a workshop.
[velocity.mjs](./velocity.mjs) needs no external models or textures.

## View

Open **Velocity** from the MuTracer viewer's Examples. In the bottom bar,
choose **Golden** (default) or **Dusk** to change the lighting
and materials without restarting playback.

For a plain Three.js preview of **Golden**, run `python3 -m http.server 8000 --bind 127.0.0.1` here and open
[index.html](http://127.0.0.1:8000/). It uses a fixed reflection probe instead
of path tracing.

## Render

The module runs 26 seconds; **frames 30–749** at 30 fps make one 24-second
loop, with a second of motion on each side for the temporal denoiser.

```sh
mutracer-node still velocity.mjs --set preset=Dusk --t 9.2 --spp 16 --denoise oidn -o launch.png
mutracer-node render velocity.mjs --frames 30-749 -o velocity.mp4
```

Defaults: 1280 × 720, 4 spp, 8 bounces, hardware ray tracing and temporal
denoising. Add `--size 1920x1080` for 1080p. To render on RunPod, see the
[MuTracer Serverless guide](https://github.com/pissang/mutracer/tree/dev/native/cli/serverless).
