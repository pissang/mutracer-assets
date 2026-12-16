// Serves sources/ to a local MuTracer viewer: `npm run serve [-- --port 8013]`.
// Loopback only, read-only, with CORS so the viewer's dev server can fetch modules.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { port: { type: 'string', default: '8013' } } });
const root = resolve(fileURLToPath(new URL('../sources', import.meta.url)));
const types = {
  '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.mtlx': 'application/xml', '.exr': 'application/octet-stream',
};

createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Cache-Control', 'no-cache');
  const file = resolve(join(root, decodeURIComponent(new URL(request.url, 'http://local').pathname)));
  const info = file.startsWith(root + sep) ? await stat(file).catch(() => null) : null;
  if (request.method !== 'GET' && request.method !== 'HEAD' || !info?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': info.size });
  if (request.method === 'HEAD') response.end();
  else createReadStream(file).pipe(response);
}).listen(Number(values.port), '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${values.port}/`);
});
