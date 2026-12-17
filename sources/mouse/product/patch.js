import { halve } from "./loft.js";
// Catmull-Clark subpatch. One ring of untouched quads on both sides
// of the join carries the same subdivision stencil as the shell loft.
const mean = (a, b) => a.map((v, j) => (v + b[j]) / 2);
const sum = () => [0, 0, 0];
function add(a, b, w = 1) {
  for (let i = 0; i < 3; i++) a[i] += w * b[i];
  return a;
}
function subdivide({ points, faces, keep, lines }) {
  // Accumulate the incident face centres and the opposite ends of
  // outgoing edges. Faces are wound consistently around every pole.
  const n = points.length,
    valence = new Uint8Array(n);
  const out = points.map(sum),
    map = new Map(),
    quads = [],
    active = [];
  function edge(a, b) {
    const key = a < b ? a * n + b : b * n + a;
    if (!map.has(key)) {
      map.set(key, out.length);
      out.push(mean(points[a], points[b]).map((v) => v / 2));
    }
    return map.get(key);
  }
  faces.forEach((face, f) => {
    const m = face.length,
      center = sum(),
      c = out.length;
    for (const j of face) add(center, points[j], 1 / m);
    out.push(center);
    const edges = face.map((a, i) => {
      const b = face[(i + 1) % m],
        j = edge(a, b);
      add(out[j], center, 0.25);
      add(add(out[a], center), points[b]);
      valence[a]++;
      return j;
    });
    face.forEach((a, i) => {
      quads.push([a, edges[i], c, edges[(i + m - 1) % m]]);
      active.push(keep[f]);
    });
  });
  for (let i = 0; i < n; i++) {
    const v = valence[i];
    if (!v) continue;
    for (let j = 0; j < 3; j++)
      out[i][j] = points[i][j] * (1 - 2 / v) + out[i][j] / (v * v);
  }
  return {
    points: out,
    faces: quads,
    keep: active,
    lines: lines.map((line) =>
      line.flatMap((a, i) => (i === 0 ? [a] : [edge(line[i - 1], a), a]))
    ),
  };
}
// The front turn uses regular quads up to the wheel opening.
// Leave two unchanged control rows for the join and two for evaluation.
const first = 16,
  last = 32,
  up = 30,
  down = 44;
export function cage(net, steps, insert) {
  const points = [],
    faces = [],
    keep = [],
    grid = [],
    lines = [];
  const vertex = (p) => points.push(p) - 1;
  const face = (ids, on = true) => {
    faces.push(ids);
    keep.push(on);
  };
  for (let i = first - 9; i <= last + 4; i++) {
    const [z, arc] = net[i];
    grid[i] = arc.map(([x, y], k) =>
      k < up - 4 || k > down + 6
        ? -1
        : vertex([x, y, z].map((v) => +v.toFixed(4)))
    );
  }
  for (let i = first - 9; i < last + 4; i++)
    for (let j = up - 4; j < down + 6; j++) {
      if (i >= first && i < last && j >= up && j < down) continue;
      const on = i >= first - 7 && i < last + 2 && j >= up - 2 && j < down + 4;
      face(
        [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]],
        on
      );
    }
  insert({ points, vertex, face, grid, lines, first, last, up, down });
  let patch = { points, faces, keep, lines };
  for (let i = 0; i < steps; i++) patch = subdivide(patch);
  return patch;
}

function geometry({ points, faces, keep }) {
  const normals = points.map(sum),
    inside = new Set(),
    used = new Set();
  for (let i = 0; i < faces.length; i++) {
    const q = faces[i];
    if (!keep[i]) {
      for (const v of q) inside.add(v);
      continue;
    }
    const [a, b, c, d] = q.map((j) => points[j]);
    const u = add([...c], a, -1),
      v = add([...d], b, -1);
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const w = 1 / (Math.hypot(...n) || 1);
    for (const j of q) {
      used.add(j);
      add(normals[j], n, w);
    }
  }
  return { normals, used, boundary: inside };
}
function key([x, y, z]) {
  return (
    (Math.round(x * 1000) * 200000 + Math.round(y * 1000)) * 200000 +
    Math.round(z * 1000)
  );
}

export function mount(mesh, net, steps, insert) {
  const patch = cage(net, steps, insert);
  const p = mesh.p,
    n = mesh.n,
    indices = mesh.i;
  // Match millimetre positions rather than relying on the boolean
  // kernel to preserve vertex indices. Also check adjacent rounding bins
  // when the Float32 export straddles a half-micron boundary.
  const lookup = new Map();
  for (let i = 0; i < p.length; i += 3)
    if (p[i] < 0) lookup.set(key([p[i], p[i + 1], p[i + 2]]), i / 3);
  function match(q) {
    const id = lookup.get(key(q));
    if (
      id !== undefined &&
      Math.hypot(...q.map((v, k) => v - p[3 * id + k])) < 0.0001
    )
      return id;
    for (const x of [0, -0.0001, 0.0001])
      for (const y of [0, -0.0001, 0.0001])
        for (const z of [0, -0.0001, 0.0001]) {
          const v = [q[0] + x, q[1] + y, q[2] + z];
          const j = lookup.get(key(v));
          if (
            j !== undefined &&
            Math.hypot(...q.map((v, k) => v - p[3 * j + k])) < 0.0001
          )
            return j;
        }
    throw Error("Missing shell join " + q);
  }
  // The regular loft uses the same cubic subdivision mask. Evaluate its
  // retained boundary and interior separably, with the same 4 decimal
  // input precision as the runtime script. No dependence on vertex order.
  let samples = net
    .slice(first - 9, last + 5)
    .map(([z, r]) =>
      r
        .slice(up - 4, down + 7)
        .map(([x, y]) => [x, y, z].map((v) => +v.toFixed(4)))
    );
  for (let step = 0; step < steps; step++) {
    samples = halve(
      samples.map((row) => halve(row, false).flat()),
      false
    ).map((row) =>
      Array.from({ length: row.length / 3 }, (_, j) =>
        row.slice(j * 3, j * 3 + 3)
      )
    );
  }
  const margin = 2 << steps;
  const drop = new Uint8Array(p.length / 3);
  for (let i = margin; i < samples.length - margin; i++) {
    const row = samples[i];
    for (let j = margin; j < row.length - margin; j++) drop[match(row[j])] = 1;
  }
  const { normals, used, boundary } = geometry(patch);
  const ids = new Int32Array(patch.points.length);
  // Reuse the exact rim indices; remap the original and the new
  // interiors into one compact, indexed mesh.
  for (const j of used)
    if (boundary.has(j)) {
      ids[j] = match(patch.points[j]);
      drop[ids[j]] = 2;
    }
  const remap = new Int32Array(drop.length);
  let count = 0;
  for (let j = 0; j < drop.length; j++) if (drop[j] !== 1) remap[j] = count++;
  for (const j of used) ids[j] = boundary.has(j) ? remap[ids[j]] : count++;
  const pos = new Float32Array(count * 3),
    normal = new Float32Array(pos.length);
  for (let j = 0; j < drop.length; j++)
    if (drop[j] !== 1) {
      const dest = remap[j] * 3;
      for (let k = 0; k < 3; k++) {
        pos[dest + k] = p[3 * j + k];
        normal[dest + k] = n[3 * j + k];
      }
    }
  const triangles = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (!drop[a] || !drop[b] || !drop[c])
      triangles.push(remap[a], remap[b], remap[c]);
  }
  for (const j of used)
    if (!boundary.has(j)) {
      pos.set(patch.points[j], 3 * ids[j]);
      const v = normals[j],
        w = Math.hypot(...v) || 1;
      for (let k = 0; k < 3; k++) normal[3 * ids[j] + k] = v[k] / w;
    }
  patch.faces.forEach((q, i) => {
    if (!patch.keep[i]) return;
    const [a, b, c, d] = q.map((j) => ids[j]);
    triangles.push(a, b, c, a, c, d);
  });
  mesh.p = pos;
  mesh.n = normal;
  mesh.i = new Uint32Array(triangles);
}
