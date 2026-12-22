# South Terrace

Only `south-terrace.mjs` is needed to render the apartment. It opens on **Living** in afternoon light.
Use **View** to choose from nine cameras, including **Detail** for the coffee tables and **Room** for a wider view.

Render from the repository root with MuTracer.

```sh
mutracer-node still sources/south-terrace/south-terrace.mjs --size 2160x1440 -o living.png
mutracer-node still sources/south-terrace/south-terrace.mjs --set view=Detail --size 1620x1080 -o detail.png
mutracer-node still sources/south-terrace/south-terrace.mjs --set dusk=true --set lights=true -o evening.png
```

**Dusk** dims the daylight. Turn on **Lights** separately to illuminate the interior.
Raise **Curtain** to draw the sheers across the terrace doors.

The layout follows a floor plan. Ceiling heights, finishes, furnishings and the outdoor view are design choices.
All textures are procedural. Use WebGPU or the native CLI for the MaterialX finishes.
WebGL 2 keeps the generated patterns but omits the MaterialX roughness variation and fine relief.
