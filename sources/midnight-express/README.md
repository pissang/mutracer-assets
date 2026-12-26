# Midnight Express · 鲸鱼夜班车

Two toy trains share a short loop, so lit coaches are always inside the
sleeping wax whale. The window lights on each coach gradually change color.

In the MuTracer web viewer, click the whale with the timeline paused for
one 24-second trip. Press **Space** to play or pause continuous laps.

- **Whale** frames the tunnel entrance. Switch to **Railway** to see both
  trains on the full loop.
- Drag **Trip** to move both trains. The two ends of the slider show the same scene.
- Turn off **Night** for daylight. Turn off **SSS** to see the whale and trains
  without light scattering through the wax.
- Turn off **Colors** to keep all the windows amber.

## Render

Keep `train.glb` and `whale.glb` beside the module. No Sculta installation is required.
From the repository root, render the departure or a complete lap.

```sh
mutracer-node still sources/midnight-express/midnight-express.mjs --t 0 -o departure.png
mutracer-node render sources/midnight-express/midnight-express.mjs --size 768x480 --spp 3 --denoise oidn3-temporal -o midnight-express.mp4
```

Add `--set view=Railway` for the full track or `--set wax=false` for the opaque comparison.
Use `--set colors=false` for amber windows.

## Credits

Original models and materials based on the supplied Midnight Express concept.
