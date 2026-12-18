# Marble Works

A rotating wheel tips a striped marble onto a spring launcher. Follow the
marble around the workshop and back into the same basket.

## View

Use the bottom buttons to switch tracks at the current playback time.
In the MuTracer viewer, choose **Golden** or **Dusk** lighting for any track.

- **Classic** follows the original vertical loops and spiral climb.
- **Skyline** takes a 6.9 m vertical loop, crosses the workshop and dives into a 3.3 m loop.
- **Cyclone** links two helices with back-to-back vertical loops, 5.6 m and 3 m across.

At **1×**, the basket tips at 5 seconds and the spring fires at 7.5 seconds.
The ride runs in real time and ends with a two-second wide shot.
The viewer and CLI need network access to load Rapier.
Drag the timeline to pause at any point. The first jump ahead on each track
may take a moment.

For a Three.js preview with a fixed reflection probe, run
`python3 -m http.server 8000 --bind 127.0.0.1 --directory ..` here and open
[Marble Works](http://127.0.0.1:8000/marble-works/).

## Render

Use [marble-works.mjs](./marble-works.mjs) with the CLI. The shot lasts 24.5 seconds
at 60 fps.

```sh
mutracer-node still marble-works.mjs --set track=Skyline --set preset=Dusk --t 16.7 --spp 16 --denoise oidn -o skyline.png
mutracer-node render marble-works.mjs -o marble-works.mp4
```

Defaults include Classic, Golden, 1280 × 720, 4 spp, 8 bounces, hardware ray tracing and
temporal denoising. Add `--size 1920x1080` for 1080p.

## Credits

Physics uses [Rapier 3D](https://github.com/dimforge/rapier.js)
(`@dimforge/rapier3d-compat` 0.19.3, [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)).
