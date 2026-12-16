# Write a scene example

A scene example is one ES module that builds a Three.js scene in code.
MuTracer's CLI and code call it a *shot module*. The same file:

- opens in the [MuTracer viewer](https://mutracer.meimu-studio.com) as a
  built-in example, with a timeline, a camera menu, on-screen controls and
  click scripts;
- renders stills and videos with [`mutracer-node`](https://github.com/pissang/mutracer/tree/dev/cli).

Start from [scene-template.mjs](./scene-template.mjs). Its lamp, camera views,
spinning statue and click-to-drop balls show every part described below.
[Night Desk](../sources/night-desk/night-desk.mjs) is a full example.
The complete reference is MuTracer's
[shot module guide](https://github.com/pissang/mutracer/blob/dev/docs/shot-modules.md).

## Folder

```text
sources/<id>/
  <id>.mjs        the module (required)
  README.md       what it shows, how to render it, credits (required)
  *.webp, *.jpg   textures for load.texture (optional)
  lib.mjs         single-file library for load.module (optional)
  index.html      plain Three.js preview (optional)
```

Use lowercase, hyphenated ids. Keep the module under about 100 KB and the
folder under about 2 MB. Prefer WebP textures at the smallest size that holds up.

## Exports

| Export | Required | Purpose |
| --- | --- | --- |
| `output` | yes | Duration, frame rate and render settings |
| `setup(context)` | yes | Builds and returns `{scene, camera}`; may be async |
| `frame(context)` | yes | Poses the scene for one time and set of control values |
| `controls` | no | States the viewer user can switch: views, lights, open or closed |
| `behavior(context)` | no | Viewer-only script for clicks and per-step simulation |

### `output`

```js
export const output = {
  duration: 8,            // seconds, > 0; use 1 for a still scene
  fps: 24,                // default 24
  size: [1280, 720], spp: 32, denoise: 'oidn',   // CLI defaults
  render: { bounces: 6, caustics: { lightTracing: true, photonMapping: true } },
  display: { toneMapping: 'agx', toneMappingExposure: 1, agxContrast: 1.2 },
}
```

The viewer uses `duration`, `fps`, `render.bounces`, `render.caustics` and
`display` as initial settings. The CLI uses every field; see its
[output schema](https://github.com/pissang/mutracer/blob/dev/native/cli/schema/shot.md#output-and-animation).

### `setup({THREE, load, mutracer, rng})`

Build everything the picture needs and return `{scene, camera}`. The camera
can be perspective or orthographic.

- `THREE`: the host's Three.js. Use only this one.
- `load.texture(path)`, `load.hdr(path)`, `load.gltf(path)` and
  `load.materialX(path | {source: xml})` resolve paths relative to the
  module and return promises.
- `rng()`: repeatable random numbers in [0, 1). Never use `Math.random`.

### `frame({t, frame, scene, camera, state})`

Assign absolute values from `t` (seconds) and `state`. A call must give the
same result whatever came before it: compute positions from `t`, and do not
add to the previous frame's values. `frame` is `Math.floor(t * fps)`.
Keep the objects you need in a `WeakMap` keyed by `scene`, filled in `setup`.

### `controls`

```js
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: ['Wide', 'Close'], default: 'Wide' },
  lamp: { type: 'toggle', label: 'Lamp', default: true, transition: { duration: 0.4, ease: 'inOutSine' } },
  dim:  { type: 'number', label: 'Brightness', min: 0, max: 1, step: 0.05, default: 0.8 },
}
```

| Type | `state[name]` in `frame` | Fields |
| --- | --- | --- |
| `toggle` | 0 to 1, in between during a transition | `default: boolean`, `transition` |
| `number` | a number | `min`, `max`, `default`, optional `step`, `transition` |
| `choice` | option index | `options: string[]`, `default` (an option), optional `camera: true` |

- Names match `[a-z][A-Za-z0-9]*`. Every control needs a `label`.
- `transition: {duration, ease}` animates the value. Duration is in
  seconds across the full range. `ease` is `linear` (default), `step`,
  `inOutSine`, `inOutQuad` or `inOutCubic`. Choices switch immediately.
- At most one choice has `camera: true`. Its options fill the viewer's camera
  menu; the others float at the lower left of the viewport.
- Open and close, fade and dim with a toggle or number plus a transition,
  then interpolate in `frame`, for example
  `lid.rotation.x = lerp(closed, open, state.lid)`.
- The CLI always passes the defaults, so `state` is complete in both hosts.

### `behavior({THREE, scene, camera, state, set, rng, load})`

Optional and viewer only; the CLI skips it. It runs once after `setup` and
returns, or resolves to, `{click, advance}`. Both hooks are optional.

- `click({object, point, normal})`: called for clicks on meshes. `object` is
  the hit mesh, so walk `parent` to find a group. `point` and `normal` are in
  world space. Users select with Alt-click instead.
- `advance(dt)`: called after `frame` in fixed steps of 1/60 s. Return true
  while something moves. Return false to sleep so the render converges; a
  click or a control change wakes it.
- `set(name, value)`: changes a control as the panel would (use the option
  index for a choice); `state` holds the current values.
- `load.module('./lib.mjs')` imports a library from the same folder. The
  library must be one file without imports. Use it only in `behavior`,
  because the CLI has no `load.module`.
- The script may change the scene directly and keep its own state. Do not
  write properties that `frame` also assigns, or the next frame overwrites
  them. **Reset all** in the viewer reruns `setup` and `behavior`.

## Rules

1. **No `import` statements.** Everything comes from the `setup` context.
2. **The scene owns everything.** The viewer adds no ground, lights,
   environment, fog or framing. Add the lights, `scene.background` or
   `scene.environment`, floor and camera yourself. An unlit scene renders black.
3. **First line:** a comment with the name, the up axis and the units, such as
   `// Night Desk · Y up, metres`.
4. **Name things.** Give meshes and groups names: the viewer's scene tree,
   `click` and named focus all use them.
5. **Change cheap properties per frame.** Transforms, light intensities and
   material parameters are fine. Rewriting vertices every frame is slow.
6. **Credit every third-party file** in the folder's README.

MuTracer reads these extras from `userData`:

| Where | Field | Effect |
| --- | --- | --- |
| camera | `mutracerLens = {fStop, focusDistance, sensorHeight}` | Depth of field. `focusDistance` can name one visible object. |
| material | `mutracerMaterialX = await load.materialX(...)` | MaterialX surface |
| material | `mutracerOpenPBR = {...}` | OpenPBR inputs that Three.js lacks |
| material | `mutracerBevelSize` | Shader bevel radius |
| box or sphere material | `mutracerVolume = {color, density, anisotropy}` | Fog inside the mesh |

See [Three.js conversion](https://github.com/pissang/mutracer/blob/dev/docs/threejs.md)
for the full list.

## Preview in the viewer

The viewer loads only scenes listed in its catalog. To preview a new or edited
scene, serve this repository's `sources/` folder and point a local viewer at it.

1. In this repository, run `npm run serve`. It serves `sources/` at
   `http://127.0.0.1:8013/`.
2. In a MuTracer checkout (`dev` branch), add a catalog entry to
   `viewer/src/engine/model-presets.json`:

   ```json
   {
     "id": "my-scene",
     "name": "My Scene",
     "tag": "Caustics",
     "url": "my-scene/my-scene.mjs",
     "format": "shot",
     "license": "CC0",
     "credit": "Your name",
     "sourceUrl": "https://github.com/pissang/mutracer-assets/tree/main/sources/my-scene",
     "thumbnail": "my-scene/thumbnail.webp"
   }
   ```

   `url` and `thumbnail` are relative to `sources/`. Keep `"format": "shot"`.
3. Run `VITE_SHOT_ASSETS_BASE=http://127.0.0.1:8013/ npm run viewer` and open
   the scene from Examples.

Check every camera view, every control at both ends and during its
transition, and a few clicks if the scene has a behavior. Errors appear in a
toast and in the browser console.

## Render with the CLI

```sh
mutracer-node validate sources/my-scene/my-scene.mjs
mutracer-node still sources/my-scene/my-scene.mjs --t 2 --spp 64 -o still.png
mutracer-node render sources/my-scene/my-scene.mjs -o scene.mp4
```

`validate` replays frames and fails if a time does not give the same scene.

## Publish

- The viewer reads `main` directly. Pushing to `main` publishes the change to
  everyone, so commit a module and the files it loads together.
- Keep a published scene compatible with the released viewer: do not rename
  controls or files that the catalog references.
- A new scene also needs its catalog entry in MuTracer's `viewer/src/engine/model-presets.json`.

## Checklist

- [ ] One module, no `import`, first-line comment with the up axis and units
- [ ] `output.duration > 0`; `setup` returns a scene and camera
- [ ] Lights and background come from the module; nothing relies on the viewer
- [ ] `frame` gives the same result for the same `t` and `state`, in any order
- [ ] Controls have labels and defaults; transitions on things that move or fade
- [ ] `behavior` writes only properties `frame` leaves alone, and its `advance` returns false when idle
- [ ] Randomness from `rng`; files loaded with `load.*`
- [ ] README with a description, render commands and credits
- [ ] Previewed in the viewer and checked with `mutracer-node validate`
