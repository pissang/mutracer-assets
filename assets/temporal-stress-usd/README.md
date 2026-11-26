# Temporal Stress Room (OpenUSD + MaterialX)

An original procedural room by Yi Shen (CC0 1.0), built to test temporal
denoising at low sample counts. It is exported from the MuTracer temporal
stress shot module (`sources/temporal-stress/`) and is meant for
`mutracer import-usd`. It is not a viewer model, so it is not listed in
`catalog.json`.

```bash
export MUTRACER_PYTHON=/path/to/python-with-usd-core
mutracer import-usd temporal-stress.usda --camera /World/Camera --lint
mutracer import-usd temporal-stress.usda --camera /World/Camera -o stress.json
mutracer import-usd temporal-stress.usda --camera /World/PromoCamera -o promo.json
```

Stage: Y up, `metersPerUnit = 1`, 24 fps, time codes 0–398 (16.625 s).

## What it tests

| Feature | Objects |
| --- | --- |
| Planar and curved reflections | wall mirror, chrome sphere, brass candlestick, clear-coated table and toy |
| Motion seen only in a reflection | pendulum ball behind the stress camera |
| Fine detail that shows smearing | striped wallpaper, checker floor, wood grain |
| Thin geometry and disocclusion | blind slats, chair spindles, plant leaves, pendant cords |
| Changing emitters | screen slides that switch every 1.25 s, LED strip hue drift, candle flicker |
| Moving shadows and light | sun through the blinds, swinging pendant bulb, floor lamp dimming 7.0–9.4 s |
| Material edits | vase glaze switches colour at 6.5 s, bowl roughness ramps 5.8–8.2 s |
| Moving objects | rolling ball, sliding toy block, pendulum, swaying plant |
| Other transport | glass tumbler, subsurface candle wax |

## Cameras

* `/World/Camera`: the stress timeline. Mirror view, slow pan, whip pan
  (3.5–4 s), dolly, hard cut at frame 140, orbit of the sphere, settle and a
  rack focus at f/1.0. It holds its last pose after 10 s.
* `/World/PromoCamera`: one smooth 200° orbit around the table with a push-in,
  as in the denoising promo. Pinhole. It does not avoid the lamp dimming or
  the material edits, which are part of the stage.

## Files

| File | Size | Content |
| --- | ---: | --- |
| `temporal-stress.usda` | 314 KB | stage, two cameras, lights, materials, animation |
| `temporal-stress.geometry.usdc` | 783 KB | 41 meshes (30,744 triangles), sublayer of the `.usda` |
| `materials/*.mtlx` | 6 KB | the four textured materials |
| `textures/*.png` | 1 KB | wallpaper, tiles, wood grain, ball stripes |
| `sky.hdr` | 1 KB | uniform sky radiance |
| `temporal-stress.usdz` | 1.1 MB | all of the above in one package |

## Mapping

* **Meshes.** One prim per mesh of the shot module, triangles, authored
  normals and `st` UVs (in metres). Eight meshes animate their transform per
  frame; no vertex animates.
* **Materials.** OpenPBR constants (`ND_open_pbr_surface_surfaceshader`).
  Screen, LED, flame, lamp shade, vase and bowl inputs are time-sampled.
  Wallpaper, tiles, wood and ball stripes are MaterialX documents: a repeating
  sRGB image times the base colour, with the shot's UV scale.
* **Lights.** `DistantLight` sun (intensity 14, normalized, angle 0),
  `SphereLight` floor lamp (radius 0.045 m, radiance units, intensity
  time-sampled), `DomeLight` with a uniform `sky.hdr` at intensity 0.9 for the
  shot's ambient light.
* **Cameras.** Sensor height 24 mm (`verticalAperture = 0.24`), 16:9. The
  stress camera samples transform, focal length, f-stop and focus distance per
  frame.

## Caveats

* **USDZ and MuTracer.** `mutracer import-usd` resolves MaterialX documents
  and the sky HDR to local files. Inside the `.usdz` they resolve to package
  paths, so the imported shot fails to render. Import the `.usda`; the `.usdz`
  is for other OpenUSD tools with MaterialX support.
* **Render settings.** The shot module renders with 6 bounces; USD carries no
  render settings. Pass `--bounces 6` or add `"render": {"bounces": 6}` to the
  imported shot's `output`.
* **UV orientation.** Textures are written with row 0 at v = 0, as MuTracer
  samples them. Renderers that put v = 0 at the bottom show the patterns
  flipped vertically.
* **Preview viewers.** Materials are OpenPBR and MaterialX, so viewers that
  read only `UsdPreviewSurface` show default grey surfaces.

## Round trip

The shot module and the imported `.usda` (`/World/Camera`), rendered by the
native CLI at 960 × 540, 32 spp, 6 bounces, no denoise, the same fixed sample
sequence: at 1.0 s they differ by a mean absolute 0.0023 in 0–1 display values
(8-pixel box-filtered 0.0012, maximum 0.014); at 7.5 s, with the lamp dimmed,
the vase glaze switched and the bowl roughness mid-ramp, by 0.0023 (0.0012,
maximum 0.015). Means per channel match to 1e-4.

## Regenerate

```bash
node scripts/export-temporal-stress-usd/extract.mjs --mutracer ../mutracer --out work/temporal-stress-usd
python scripts/export-temporal-stress-usd/build_usd.py --extract work/temporal-stress-usd --out assets/temporal-stress-usd
```

`extract.mjs` bundles MuTracer's sources with the shot module and
`sources/temporal-stress/promoCamera.mjs`, then samples every frame;
`build_usd.py` needs `usd-core` and `numpy`. Edit the scene in
`sources/temporal-stress/temporalStressShot.ts` and the promo path in
`promoCamera.mjs`.

## License

All inputs are original and CC0 1.0: the shot module, the promo camera and
the procedural textures are generated by code. No third-party assets are
included.
