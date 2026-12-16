# Night Desk

![A dark oak desk with the MuTracer editor on the monitor and the homepage on the laptop](./panorama.webp)

[night-desk.mjs](./night-desk.mjs) builds a desk at night in Three.js, lit by
a reading lamp and two screens. It loads the screen, key-legend, print and
wall images beside it.

## View

Open **Night Desk** from the MuTracer viewer's Examples. Step through its 23 views
and switch the lamp, monitor and laptop lid from the bar at the bottom. For a plain Three.js preview, run
`python3 -m http.server 8000 --bind 127.0.0.1` here and open
[index.html](http://127.0.0.1:8000/).

## Render

The sketch is a still. Choose a view by name with `--set`. Native renders use
light tracing and photon mapping for the glass caustics.

```sh
mutracer-node still night-desk.mjs --set view=Panorama --size 3200x1800 --spp 96 -o panorama.png
mutracer-node still night-desk.mjs --set "view=Elephant glass" --set lamp=false --spp 128 -o glass.png
```

Defaults: 1536 × 1024 (3:2) at 64 spp. Use 16:9 for Panorama and Screens.

## Credits

The wall uses the normal and roughness maps from
[White Plaster 02 by Rob Tuytel](https://polyhaven.com/a/white_plaster_02) (CC0).
The homepage screenshot includes a MuTracer render of
[Kroken by Angelo Ferretti](https://github.com/mmp/pbrt-v4-scenes#kroken),
licensed under [CC BY-ND 2.0](https://creativecommons.org/licenses/by-nd/2.0/).
