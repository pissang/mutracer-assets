# Model collection

The viewer's model collection (GLB examples with previews) is built from
`models.json` by an import pipeline that downloads, compresses, renders and
publishes each model.

## Import and review

Use Node 22+, Google Chrome and a GPU. Clone MuTracer next to this repository
and run `npm install` in both; set `MUTRACER_ROOT` or `--mutracer-dir` for
another location.

```bash
npm ci
# SKETCHFAB_API_TOKEN (personal) or SKETCHFAB_ACCESS_TOKEN (OAuth), or: node --env-file=.env ...
npm run import -- --headless              # all models; --model ID_OR_URL_OR_UID for one, --refresh to redo
npm run review                            # http://127.0.0.1:3013
npm run cameras -- --headless --model ID  # camera contact sheet in work/cameras/<id>/
npm run check && npm run catalog && npm test
```

- **Review** shows each preview with its author, license, size and host.
  **Remove** drops a model from `catalog.json` and `models.json` and moves its
  files to `work/removed/`. A card can switch a model between GitHub and R2.
- **Choosing models.** Prefer modeled detail and simple material colors.
  Baked lighting and dense detail textures hide what path tracing adds.
  Glass-looking Sketchfab materials do not always export as physical transmission.
- **Processing.** PNG textures become lossless WebP, geometry and animation
  are Meshopt-compressed, and textures are capped at 1024 px unless an entry
  sets `textureSize` (up to 8192). Entries may also set `instance: true` and `scale`.
  The result is used only when it is smaller.
- **Previews** render at 720 × 405, 256 samples, studio lights and OIDN on
  WebGPU; they fail if WebGPU or OIDN is unavailable.
- **Cameras** are `{position, target, fov, space: "grounded"}`, in
  coordinates after the viewer grounds the model. Copy one from
  `candidates.json` into `models.json`; import embeds it in the GLB's
  `extras.mutracerCamera`.
- `reviewOnly: true` keeps a model local. `nonCommercial: true` marks an
  explicitly approved NC asset.

Cached downloads live in `work/import/<id>/`. `work/`, `.env` and
`node_modules/` are ignored.

## Hosting

Previews, attributions and GLBs are served from GitHub raw under
`assets/<id>/` as ordinary files (no LFS). `npm run check` enforces GitHub's
100 MiB limit; larger models go to R2:

```bash
npm run upload:r2 -- --bucket YOUR_BUCKET --public-base https://YOUR_ASSET_DOMAIN
```

The bucket must allow GET and HEAD from the viewer's origin (see `r2-cors.json`).
`presets.json` holds viewer URLs on `main`; `npm run catalog -- --ref v0.1.0`
pins a tag or commit. Regenerate it after editing selection or hosting.

## Scene notes

- **Material spheres, Toy Car, Sheen Chair** (`source: "viewer"`): procedural
  or Khronos models hosted elsewhere. Only previews and attribution live here.
  Regenerate with `npm run import -- --headless --model spheres --model toycar --model sheenchair`.
- **Crystal Lens, Fluted Crystal** (CC0, Yi Shen): presets enable light
  tracing and photon mapping with 12 bounces.
- **Halloween Night** (CC0, Yi Shen): built by `scripts/create-halloween-scene.py`.
  Run `node scripts/prepare-halloween.mjs` before importing; it bakes materials,
  lights and the sky into the GLB.
- **Dining Room, Temporal Stress Room** (CC0, Yi Shen): OpenUSD stages for
  `mutracer import-usd`, not viewer models. Sources and exporters are in
  `sources/` and `scripts/export-*-usd/`; see each asset's README.

## Licenses

Import checks each Sketchfab model's current license and download
availability. Accepted licenses are CC0, CC BY 3.0 and CC BY 4.0, plus NC
licenses with an explicit `nonCommercial: true`. Free Standard models may be
previewed locally but not redistributed. `assets/<id>/attribution.json` and
the GLB's `asset.extras` keep the author, source, license and a modification
notice. No credentials or signed links are saved in published files.
