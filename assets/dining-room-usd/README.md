# Dining Room (OpenUSD + MaterialX)

An original procedural dining room by Yi Shen (CC0 1.0): walnut table with a
tartan cloth, two place settings with glasses and liquids, cosmos flowers in a
crackle-glaze vase, a sideboard with marble top, a window with sheer curtains,
a sun and a procedural sky. It is exported from the MuTracer dining-table shot
module (`sources/dining-table/`) and is meant for `mutracer import-usd`.
It is not a viewer model, so it is not listed in `catalog.json`.

```bash
export MUTRACER_PYTHON=/path/to/python-with-usd-core
mutracer import-usd dining-room.usda --lint
mutracer import-usd dining-room.usda --camera /World/Camera -o shot.json
mutracer validate shot.json
```

Stage: Y up, `metersPerUnit = 1`, 24 fps, time codes 0–119 (5 s).

| File | Size | Content |
| --- | ---: | --- |
| `dining-room.usda` | 62 KB | stage, camera, lights, materials, 241 mesh bindings |
| `dining-room.geometry.usdc` | 4.7 MB | 241 polygon meshes (174,018 triangles), sublayer of the `.usda` |
| `materials/*.mtlx` | 123 KB | 8 MaterialX documents with the input values baked in + `painting.mtlx` |
| `textures/painting.png` | 70 KB | the canvas painting, 1024 × 720 sRGB |
| `sky.hdr` | 2.0 MB | 1024 × 512 Radiance RGBE equirect sky |
| `thumbnail.webp` | 23 KB | MuTracer preview, last frame, 256 spp, OIDN |

## Mapping

* **Meshes.** One mesh per material, triangles only, `subdivisionScheme = none`,
  vertices welded on (position, normal, UV), `st` UVs and authored normals.
  The shot module merges ordinary meshes per material in world space, so
  those are a single prim at the identity transform. MaterialX meshes stay
  separate (their patterns use object-space positions) and keep their own
  transforms: 147 oak and 49 walnut boxes, 5 wallpaper panels, 2 cloth parts. No object transform or
  vertex animates; only the camera does (verified over all 120 frames).
* **Camera** `/World/Camera`: perspective, 42° vertical FOV, 35 mm / 16:9 film
  height (`verticalAperture = 0.196875`, tenths of a metre), a sampled
  transform per frame, `fStop` 5.08 → 2.20 and `focusDistance` per frame.
* **Sun** `/World/Lights/Sun`: `DistantLight`, intensity 14, `normalize = true`,
  angle 0, colour 0xffe9cc in linear sRGB, aimed at the table from azimuth
  −80°, elevation 28°.
* **Sky** `/World/Lights/Sky`: `DomeLight`, `sky.hdr`, intensity 1. The shot
  uses the same texture as environment and background; the importer does too.
* **MaterialX** (`outputs:mtlx:surface`, `info:mtlx:sourceAsset`): tablecloth
  (`tartan-velvet`), oak (floor, shelf) and walnut (table, chairs, sideboard),
  marble, crackle glaze, candle wax, herringbone tweed (rug), ogee wallpaper,
  and the painting. The shot module patched input values into the text of
  `varnished-wood.mtlx` and others; each variant is written as its own `.mtlx`.
* **Constants** (`ND_open_pbr_surface_surfaceshader`): values are read from
  MuTracer's own Three.js conversion (`THREESync`), so they equal what the video
  CLI renders. Glass: transmission 1, roughness 0, IOR 1.5. Liquids:
  transmission 1, IOR 1.34 (wine) / 1.35 (juice) / 1.33 (water),
  `transmission_color` = Three.js `attenuationColor`, `transmission_depth` =
  `attenuationDistance` (6 mm, 12 mm, 300 mm); juice and water add
  `transmission_scatter` (0.97, 0.88, 0.6 with anisotropy 0.4; 0.5 grey).
  The liquid meshes keep the 0.3 mm gap inside the glass walls exactly as built.
  Metals use `base_metalness = 1`; porcelain, paint, ceramic and fruit use
  `coat_*`; napkin, cushion, petals and curtain use `fuzz_*`.
  Inputs that have no effect (a zero-weight layer's parameters) are omitted.

## What USD cannot carry

* **Render settings.** Tone mapping (AgX, exposure 1.9), 10 bounces, light
  tracing and photon-mapping caustics, spp and denoising are not part of USD.
  Add them to the imported shot's `output`, e.g.
  `{"display":{"toneMapping":"agx","toneMappingExposure":1.9},"render":{"bounces":10,"caustics":{"lightTracing":true,"photonMapping":true}}}`.
* **Double-sided materials on MaterialX surfaces.** The tablecloth is
  double-sided in the shot module; the importer maps a MaterialX material to
  `{"asset": …}` only, so it renders single-sided. Meshes carry
  `doubleSided = true`; OpenPBR constants also carry a MuTracer-only
  `inputs:double_sided`, which other renderers ignore.
* **Sheer curtain blending.** MuTracer's `alphaMode: blend` is a string and the
  importer only reads numeric inputs. The curtain has `geometry_opacity = 0.45`
  and relies on the default `auto` mode, which looks the same in the comparison below.
* **Constants behind MaterialX graphs.** Light tracing and photon mapping use
  the Three.js constant fallback (white base colour, roughness 1 for wood,
  marble, glaze and wax), not the graph. MuTracer warns
  `unsupported-transport` for the same reason in the original shot.
* **Shadow catcher, instancing, vertex animation:** none are used by the scene.
* **Painting UV flip.** MuTracer samples MaterialX images with v = 0 at the
  top row, so `painting.mtlx` flips v explicitly. A renderer that already
  follows the top-left MaterialX origin for USD `st` would show it upside down.
* **Dome orientation.** The importer ignores the dome transform. The sky is
  written in Three.js equirect layout; other USD renderers may need a rotation.
* **Sky precision.** RGBE has 8-bit mantissas; the original uses float32.

## Round trip

Frame 119 (t = 4.9583 s), 960 × 540, 32 spp, no denoise, same sample sequence:
the shot module and the imported `.usda` differ by a mean absolute 0.0042
(8-pixel box-filtered 0.0012, maximum 0.02) in 0–1 display values, against
0.070 (0.0093 box-filtered) between two different sample sequences of the
original. Means per channel match to 2e-5.

## Regenerate

```bash
node scripts/export-dining-usd/extract.mjs --mutracer ../mutracer --out work/dining-usd
python scripts/export-dining-usd/build_usd.py --extract work/dining-usd --out assets/dining-room-usd
```

`extract.mjs` bundles MuTracer's own sources and the shot module and writes
geometry, converted materials and the camera path; `build_usd.py` needs
`usd-core` and `numpy`. The thumbnail is rendered separately.

## Licenses

All inputs are original and CC0 1.0: the shot module, the seven procedural
MaterialX documents (each states "Procedural, CC0"), the painting and the sky
are generated by code. No third-party textures or models are included.
