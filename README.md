# MuTracer assets

Example scenes for [MuTracer](https://github.com/pissang/mutracer). The MIT
license covers the tooling only; each asset has its own license.

| Folder | What it holds | Guide |
| --- | --- | --- |
| `sources/<id>/` | **Sketches**: one `.mjs` module that builds a Three.js scene in code. The viewer opens them with timelines, camera views, controls and click scripts; `mutracer-node` renders them. | [Write a sketch](docs/sketches.md) |
| `assets/<id>/` | **Model collection**: compressed GLBs, previews and attributions, plus OpenUSD stages. | [Model collection](docs/models.md) |
| `scripts/`, `tests/` | Import, review, catalog and hosting tools | [Model collection](docs/models.md) |

## Sketches

| Sketch | Shows |
| --- | --- |
| [Aperture](sources/aperture/) | Rangefinder camera, adjustable iris and exploded lens views |
| [Clocktower](sources/clocktower/) | Clockwork, MaterialX metals, fog, day-to-night lighting |
| [Night Desk](sources/night-desk/) | Caustics, 23 camera views, lamp, monitor and laptop controls |
| [Marble Works](sources/marble-works/) | A marble machine with a moving camera |

To make a new one, copy [docs/sketch-template.mjs](docs/sketch-template.mjs) and
follow [docs/sketches.md](docs/sketches.md). Preview locally with `npm run serve`.

The MuTracer viewer reads `sources/` from `main`, so a push to `main`
publishes the change.
