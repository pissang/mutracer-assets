# Velocity

Follow a striped metal marble from a six-basket wheel through a spring launch,
two vertical loops and a spiral climb. [velocity.mjs](./velocity.mjs) builds
the entire scene in Three.js, including the moving camera. You can preview
it in a browser and send the same file to RunPod without uploading models
or textures.

**For a 24-second loop, render frames 30–749 inclusive.** The module
runs for 26 seconds to give the temporal denoiser one second of motion on
each side of the cut. The middle 720 frames make one complete lap at 30 fps.

## Preview in a browser

Save the following as `index.html` beside `velocity.mjs`. Run
`python3 -m http.server 8000 --bind 127.0.0.1` in that directory and open
[localhost](http://127.0.0.1:8000/). The page loads Three.js from jsDelivr.

```html
<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Velocity</title>
<style>
  body { margin: 0; background: #101216; display: grid; place-items: center; height: 100vh }
  canvas { width: min(100vw, 177.78vh); height: auto }
</style>
<script type="module">
  import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js'
  import { setup, frame } from './velocity.mjs'

  const { scene, camera } = setup({ THREE })
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(1280, 720, false)
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 0.52
  document.body.append(renderer.domElement)

  // Capture the workshop once for reflections in the browser preview.
  const probe = new THREE.CubeCamera(0.1, 70, new THREE.WebGLCubeRenderTarget(256))
  probe.position.set(1, 8, 3.5)
  probe.update(renderer, scene)
  scene.environment = probe.renderTarget.texture

  let start
  renderer.setAnimationLoop(now => {
    start ??= now
    const t = 1 + ((now - start) / 1000) % 24
    frame({ scene, camera, t })
    renderer.render(scene, camera)
  })
</script>
```

The browser preview uses a fixed reflection probe. Use a MuTracer still to
check reflections, shadows and depth of field at a specific point in the shot.

## Render locally

Use [mutracer-node](https://github.com/pissang/mutracer/tree/dev/cli) with
Node.js 22 or newer, the native MuTracer CLI and FFmpeg. Run these commands
from the directory containing `velocity.mjs`.

```sh
mutracer-node validate velocity.mjs
mutracer-node still velocity.mjs --t 9.2 --spp 16 --denoise oidn -o launch.png
mutracer-node render velocity.mjs --frames 30-749 -o velocity.mp4
```

The still shows the spring just before launch. The movie defaults to
1280 × 720, 4 samples per pixel, 8 bounces, hardware ray tracing and temporal
denoising. Add `--size 1920x1080` to render at native 1080p.

## Render on RunPod

Use a [MuTracer Serverless endpoint](https://github.com/pissang/mutracer/tree/dev/native/cli/serverless)
that supports JavaScript modules. Set `RUNPOD_ENDPOINT_ID` and
`RUNPOD_API_KEY` in your shell, and set `MT` to the path of your MuTracer
checkout. Run the commands beside `velocity.mjs`. Keep the API key out of the browser and the scene file.

```sh
helper="$MT/native/cli/skills/mutracer-runpod/scripts/runpod_job.py"
python3 "$helper" validate --module velocity.mjs
python3 "$helper" preview --module velocity.mjs -o preview -- --frames 282-341
```

The preview covers two seconds around the launch. RunPod bills worker time.
For the full movie, configure an output bucket and run the command below.
The job report includes the download URL.

```sh
python3 "$helper" render --module velocity.mjs -o out -- --frames 30-749
```

Without a bucket, each output must fit under about 7 MB. Split the loop into
shorter jobs with separate output directories. For example, use eight
90-frame ranges starting with `30-119`, then `120-209`, through `660-749`.
