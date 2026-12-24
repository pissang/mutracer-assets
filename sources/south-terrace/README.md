# South Terrace

Open `south-terrace.mjs` for a daylight view of the apartment. No other assets are required.
**View** offers eleven cameras. At 3:2, **Living** frames the sofa and coffee tables at 42 mm equivalent.
Choose **Sofa** for a wider view at 28 mm or **Room** for the full seating area at 24 mm.
**Desk** looks across the worktop, and **Detail** focuses on the table.

Render from the repository root with MuTracer.

```sh
mutracer-node still sources/south-terrace/south-terrace.mjs --size 2160x1440 -o living.png
mutracer-node still sources/south-terrace/south-terrace.mjs --set view=Detail --size 1620x1080 -o detail.png
mutracer-node still sources/south-terrace/south-terrace.mjs --set dusk=true --set lights=true -o evening.png
```

Adjust exposure, AgX contrast, white balance, saturation and vignette in `output.display`.
Older CLI workers reject unknown display settings.

**Dusk** dims the daylight. Turn on **Lights** separately to illuminate the interior.
Raise **Curtain** to draw the sheers across the terrace doors.

The layout follows a floor plan. Ceiling heights, finishes, furnishings and the outdoor view are design choices.
All textures are procedural. Use WebGPU or the native CLI for the MaterialX finishes.
WebGL 2 keeps the generated patterns but omits the MaterialX roughness variation and fine relief.

Original scene and thumbnail by Yi Shen · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
