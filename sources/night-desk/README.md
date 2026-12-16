# Night Desk

![A walnut desk alcove with two moonlit screens, a green and cream keyboard and a mountain print](./panorama.webp)

[Night Desk](./night-desk.mjs) builds a Three.js scene with 15 camera views.
The module generates the geometry and textures, including the screen wallpaper and print.

## Explore the desk

Run this command in the directory containing [index.html](./index.html).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the preview](http://127.0.0.1:8000/), select a view, then drag to orbit or scroll to zoom.
The preview loads Three.js from jsDelivr and uses WebGL. Lighting and reflections differ from the path-traced renders.

## Render stills

With `mutracer-node` and the native MuTracer CLI installed, render the panorama or a keyboard close-up.

```sh
mutracer-node still night-desk.mjs --t 12 --size 3200x1800 --spp 96 -o panorama.png
mutracer-node still night-desk.mjs --t 5 -o keyboard.png
```

Each whole second from 0 through 14 selects a fixed camera in the order shown in the preview.
Use a 16:9 output for the panorama and 3:2 for all other views. The default is 1536 × 1024 at 64 samples per pixel.
