# Write a sketch

A sketch is one ES module that builds a Three.js scene in code. Open it in
the [MuTracer viewer](https://mutracer.meimu-studio.com) to use its cameras,
controls, click interactions and animation timeline. Portable sketches also
render stills and videos with [`mutracer-node`](https://github.com/pissang/mutracer/tree/dev/cli).
[USD BRep sketches](./usd-brep.md) run in the web viewer and in the native viewer’s approved catalog.

Start from [sketch-template.mjs](./sketch-template.mjs). Its lamp, camera views,
spinning statue and click-to-drop balls show how to use controls and behavior.
[Night Desk](../sources/night-desk/night-desk.mjs) is a full example.
The complete reference is MuTracer's
[sketch guide](https://github.com/pissang/mutracer/blob/dev/docs/sketches.md).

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
| `output` | yes | Render settings, plus duration and frame rate for an animated sketch |
| `setup(context)` | yes | Builds and returns `{scene, camera}`; may be async |
| `frame(context)` | yes | Poses the scene for one time and set of control values |
| `requires` | no | Export `const requires = ['rapier']` for initialized `RAPIER` in web and CLI setup and web viewer behavior |
| `controls` | no | States the viewer user can switch: views, lights, open or closed |
| `ui` | no | Viewer-only look of the controls: layout, theme and accent |
| `behavior(context)` | no | Viewer-only script for clicks and per-step simulation |

### `output`

```js
export const output = {
  duration: 8,            // seconds, > 0; omit for a still sketch
  fps: 24,                // default 24
  size: [1280, 720], spp: 32, denoise: 'oidn',   // CLI defaults
  render: { bounces: 6, caustics: { lightTracing: true, photonMapping: true } },
  display: { toneMapping: 'agx', toneMappingExposure: 1, agxContrast: 1.2 },
}
```

The viewer uses `duration`, `fps`, `render.bounces`, `render.caustics` and
`display` as initial settings. Without `duration` the sketch is a still: the
viewer shows no timeline, and `frame` always gets `t = 0`. Leave it out when
nothing moves over time; use controls for the different states instead. The CLI uses every field; see its
[output schema](https://github.com/pissang/mutracer/blob/dev/native/cli/schema/shot.md#output-and-animation).

### `setup({THREE, load, mutracer, rng, progress})`

Build everything the picture needs and return `{scene, camera}`. The camera
can be perspective or orthographic.

- `THREE`: the host's Three.js. Use only this one.
- `load.texture(path)`, `load.hdr(path)`, `load.gltf(path)` and
  `load.materialX(path | {source: xml})` resolve paths relative to the
  module and return promises.
- `rng()`: repeatable random numbers in [0, 1). Never use `Math.random`.
- For long builds, call `await progress?.(completed / total, 'Building walls')`
  between batches so the viewer can repaint. Report a fraction from 0 to 1
  for the whole setup. The label is optional. Use `?.` for older viewers and the CLI.

### `frame({t, frame, scene, camera, state})`

Assign absolute values from `t` (seconds) and `state`. A call must give the
same result whatever came before it: compute positions from `t`, and do not
add to the previous frame's values. `frame` is `Math.floor(t * fps)`.
Keep the objects you need in a `WeakMap` keyed by `scene`, filled in `setup`.

### `controls`

```js
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: ['Wide', 'Close'], default: 'Wide' },
  lamp: { type: 'toggle', label: 'Lamp', icon: 'lamp', default: true, transition: { duration: 0.4, ease: 'inOutSine' } },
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
  menu and the view stepper of the controls overlay.
- `icon` adds a symbol beside the label: `car`, `clock`, `door`, `droplet`,
  `fan`, `flame`, `lamp`, `laptop`, `lightbulb`, `monitor`, `moon`, `music`,
  `play`, `power`, `sparkles`, `sun` or `wind`. The viewer ignores other names.
- Open and close, fade and dim with a toggle or number plus a transition,
  then interpolate in `frame`, for example
  `lid.rotation.x = lerp(closed, open, state.lid)`.
- The CLI passes the defaults, changed only by `--set name=value`, so `state`
  is complete in both hosts.

### `ui`

```js
export const ui = { layout: 'bar', theme: 'dark', accent: '#e8913a' }
```

- `layout`: `card` (default), a panel at the lower left with every control,
  or `bar`, a strip along the bottom where toggles with an icon become round
  buttons. Choose `bar` for a few toggles and many views.
- `theme`: `light` (default) or `dark` glass.
- `accent`: a `#rrggbb` color for switches, sliders and pressed buttons. Pick
  one from the scene, such as the lamp's light.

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

The viewer loads only sketches listed in its catalog. To preview a new or edited
sketch, serve this repository's `sources/` folder and point a local viewer at it.

1. In this repository, run `npm run serve`. It serves `sources/` at
   `http://127.0.0.1:8013/`.
2. In a MuTracer checkout (`dev` branch), add a catalog entry to
   `viewer/src/engine/model-presets.json`:

   ```json
   {
     "id": "my-sketch",
     "name": "My Sketch",
     "kind": "product",
     "tags": ["Caustics", "Glass"],
     "url": "my-sketch/my-sketch.mjs",
     "format": "sketch",
     "license": "CC0",
     "credit": "Your name",
     "sourceUrl": "https://github.com/pissang/mutracer-assets/tree/main/sources/my-sketch",
     "thumbnail": "my-sketch/thumbnail.webp"
   }
   ```

   `url` and `thumbnail` are relative to `sources/`. `kind` and `tags` come
   from the lists in `viewer/src/engine/exampleTags.ts`.
3. Run `VITE_SKETCH_ASSETS_BASE=http://127.0.0.1:8013/ npm run viewer` and open
   the sketch from Examples.

Check every camera view, every control at both ends and during its
transition, and a few clicks if the sketch has a behavior. Errors appear in a
toast and in the browser console.

Once the sketch looks right, run `npm run thumbnails -- my-sketch` to render
`sources/my-sketch/thumbnail.webp` from its default view in headless Chrome.

## Render with the CLI

```sh
mutracer-node validate sources/my-sketch/my-sketch.mjs
mutracer-node still sources/my-sketch/my-sketch.mjs --t 2 --spp 64 -o still.png
mutracer-node still sources/my-sketch/my-sketch.mjs --set view=Close --set lamp=false -o close.png
mutracer-node render sources/my-sketch/my-sketch.mjs -o sketch.mp4
```

A still sketch renders only with `still` and without `--t`. `--set` takes
`true` or `false` for a toggle, a number, or a choice's option.

`validate` replays frames and fails if a time does not give the same scene.

## Publish

- The viewer reads `main` directly. Pushing to `main` publishes the change to
  everyone, so commit a module and the files it loads together.
- Keep a published sketch compatible with the released viewer: do not rename
  controls or files that the catalog references.
- A new sketch also needs its catalog entry in MuTracer's `viewer/src/engine/model-presets.json`.

## Checklist

- [ ] One module, no `import`, first-line comment with the up axis and units
- [ ] `output.duration > 0` only if something moves over time; `setup` returns a scene and camera
- [ ] Lights and background come from the module; nothing relies on the viewer
- [ ] `frame` gives the same result for the same `t` and `state`, in any order
- [ ] Controls have labels and defaults; transitions on things that move or fade
- [ ] `behavior` writes only properties `frame` leaves alone, and its `advance` returns false when idle
- [ ] Randomness from `rng`; files loaded with `load.*`
- [ ] README with a description, render commands and credits
- [ ] Previewed in the viewer and checked with `mutracer-node validate`
