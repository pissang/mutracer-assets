# Night Desk

![A dark oak desk with the MuTracer editor on the monitor and the homepage on the laptop](./panorama.webp)

[Night Desk](./night-desk.mjs) builds a Three.js scene with 23 camera views.
Keep the screen images (`editor.png`, `desktop.png`), keyboard legends (`key-legends.png`), print (`lighthouse.png`) and wall maps (`wall-normal.jpg`, `wall-roughness.jpg`) beside the module.
The screens use static screenshots. Choose **Screens** to see the desk inside the editor.

## Explore the desk

Run this command in the directory containing [index.html](./index.html).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the preview](http://127.0.0.1:8000/), select a view, then drag to orbit or scroll to zoom.
The preview loads Three.js from jsDelivr and uses WebGL. It does not render caustics. Lighting, depth of field and reflections differ from the path-traced renders.

## Render stills

With `mutracer-node` and the native MuTracer CLI installed, render the panorama or the glass. Native renders use light tracing and photon mapping for caustics.

```sh
mutracer-node still night-desk.mjs --t 12 --size 3200x1800 --spp 96 -o panorama.png
mutracer-node still night-desk.mjs --t 18 --spp 128 -o glass.png
```

Each whole second from 0 through 22 selects a fixed camera in the order shown in the preview.
Use 16:9 for Panorama (12) and Screens (15), and 3:2 for the other views. The default is 1536 × 1024 at 64 samples per pixel.

## Image credits

The wall uses the normal and roughness maps from [White Plaster 02 by Rob Tuytel](https://polyhaven.com/a/white_plaster_02) (CC0).

The homepage screenshot includes a MuTracer render of [Kroken by Angelo Ferretti](https://github.com/mmp/pbrt-v4-scenes#kroken), licensed under [CC BY-ND 2.0](https://creativecommons.org/licenses/by-nd/2.0/).
