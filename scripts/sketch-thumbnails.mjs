// Renders sketch thumbnails with the MuTracer viewer in headless Chrome:
// `npm run thumbnails -- <id>...` writes sources/<id>/thumbnail.webp (720×405, 256 spp)
// from each sketch's default view. Needs a MuTracer checkout with its catalog entry
// (default ../mutracer, or MUTRACER_REPO) and Google Chrome (or MUTRACER_CHROME).
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ids = process.argv.slice(2);
if (!ids.length) throw Error('Usage: npm run thumbnails -- <sketch-id>...');
const sources = resolve(fileURLToPath(new URL('../sources', import.meta.url)));
const repo = resolve(process.env.MUTRACER_REPO ?? join(sources, '../../mutracer'));
const { createServer } = await import(pathToFileURL(join(repo, 'node_modules/vite/dist/node/index.js')).href);
const runtime = 'scripts/reference-runtime.mjs';
const launcher = existsSync(join(repo, 'tests', runtime)) ? join(repo, 'tests', runtime) : join(repo, runtime);
const { launchChrome, delay } = await import(pathToFileURL(launcher).href);

const types = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };
const assets = createHttpServer((request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  const file = resolve(join(sources, decodeURIComponent(new URL(request.url, 'http://local').pathname)));
  if (!file.startsWith(sources + sep) || !existsSync(file)) return response.writeHead(404).end();
  response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(response);
});
await new Promise((done) => assets.listen(0, '127.0.0.1', done));
process.env.VITE_SKETCH_ASSETS_BASE = `http://127.0.0.1:${assets.address().port}/`;
const viewer = await createServer({ configFile: join(repo, 'viewer/vite.config.ts'), server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false } });
await viewer.listen();
const origin = `http://127.0.0.1:${viewer.httpServer.address().port}`;

let chrome;
try {
  chrome = await launchChrome();
  for (const id of ids) {
    const page = await chrome.page(`${origin}/#model=${encodeURIComponent(id)}`);
    try {
      const start = Date.now();
      for (;;) {
        await delay(1000);
        const state = await page.tab.evaluate(`import('/src/store.ts').then(({ useViewer }) => {
          const s = useViewer.getState();
          return { id: s.model?.presetId, busy: !!(s.loading || s.envLoading), samples: s.stats?.samples ?? 0 };
        })`).catch(() => ({}));
        if (state.id === id && !state.busy && state.samples > 0) break;
        if (Date.now() - start > 300_000) throw Error(`${id} did not load; check its catalog entry and the console`);
      }
      const data = await page.tab.evaluate(`import('/src/engine/ViewerEngine.ts').then(async ({ getEngine }) => {
        const blob = await getEngine().renderImage({ width: 720, height: 405, samples: 256, transparent: false }, 'image/webp', 0.9);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let text = '';
        for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(text);
      })`);
      const file = join(sources, id, 'thumbnail.webp');
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`${id}: ${file} (${((Date.now() - start) / 1000).toFixed(1)} s)`);
    } finally { await page.close(); }
  }
} finally {
  await chrome?.close();
  await viewer.close();
  assets.close();
}
