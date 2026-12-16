# Agent guide

- **New or edited scene example** (`sources/<id>/<id>.mjs`): read
  [docs/scenes.md](docs/scenes.md), start from
  [docs/scene-template.mjs](docs/scene-template.mjs), and finish its checklist.
  Preview with `npm run serve` and a local MuTracer viewer before committing.
- **Model collection** (`assets/`, `models.json`, import scripts): read
  [docs/models.md](docs/models.md). Run `npm run check`, `npm run catalog` and
  `npm test` after changes.
- `main` is live: the viewer loads scenes from it directly. Commit a module
  together with the files it loads, and do not push to `main` unless asked.
- Keep docs short: usage first, then options, then limits. Per-scene details
  go in that scene's README, not here or in the root README.
- Never commit credentials, signed URLs or anything under `work/`.
