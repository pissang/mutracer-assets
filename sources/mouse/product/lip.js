import { seam } from "./bezel.js";
// Millimetres. The seam follows the long thumb shelf and rolls into
// an elliptical return under the right shoulder.
function border(x, y, z) {
  const rear = Math.max(z - 24, 0);
  const outside =
    x >= 0
      ? Math.hypot(x, (rear * 31) / 34.97) -
        31 +
        0.003 * Math.max(22 - z, 0) ** 2 +
        1.48 * Math.exp(-(((z - 11) / 16) ** 2))
      : z -
        58.97 +
        1.92 * Math.exp(-(((x + 44) / 11) ** 2)) +
        x *
          x *
          (0.018653 - x * (0.00004664 + x * (0.000008433 + x * 0.00000009016)));
  return Math.min(outside, z + 10, 28 + 0.22 * z - y);
}

// Clip the same scalar field at both sides of the seam. Each edge is split once per pass.
export function splitRim(mesh) {
  const p = Array.from(mesh.p),
    n = Array.from(mesh.n),
    u = Array.from(mesh.u),
    skin = [],
    base = [],
    edges = new Map();
  let d = Array.from({ length: p.length / 3 }, (_, i) =>
    border(p[3 * i], p[3 * i + 1], p[3 * i + 2]),
  );
  let width = 0,
    stride = d.length;
  const seal = [],
    rim = [];
  function cross(a, b) {
    const key = Math.min(a, b) * stride + Math.max(a, b);
    if (edges.has(key)) return edges.get(key);
    if (d[a] === width) return a;
    if (d[b] === width) return b;
    const t = (d[a] - width) / (d[a] - d[b]),
      id = p.length / 3;
    for (const attr of [p, n, u]) {
      const size = attr === u ? 2 : 3;
      for (let j = 0; j < size; j++)
        attr.push(attr[a * size + j] * (1 - t) + attr[b * size + j] * t);
    }
    const length = Math.hypot(n[3 * id], n[3 * id + 1], n[3 * id + 2]) || 1;
    for (let j = 0; j < 3; j++) n[3 * id + j] /= length;
    d.push(width);
    edges.set(key, id);
    return id;
  }
  function cut(a, b, c, hi, lo) {
    const ab = cross(a, b),
      ac = cross(a, c);

    const [one, two] = d[a] > width ? [hi, lo] : [lo, hi];
    if (a !== ab && a !== ac && ab !== ac) one.push(a, ab, ac);
    if (ab !== b) two.push(ab, b, c);
    if (ac !== c && ab !== ac) two.push(ab, c, ac);
  }
  function underside(a, b, c) {
    const down = n[3 * a + 1] + n[3 * b + 1] + n[3 * c + 1];
    const z = p[a * 3 + 2];
    return (
      down < -1.42 &&
      p[3 * a + 1] <
        8.2 +
          8 * Math.exp(-(((z + 20) / 10) ** 2)) +
          Math.max(0, z - 39) * 0.71 +
          Math.max(0, -z - 42) * 0.59
    );
  }
  pass(mesh.i, base, skin, (a, b, c) =>
    Math.max(d[a], d[b], d[c]) <= 0 && underside(a, b, c) ? base : null,
  );
  width = 0.114;
  pass(base, rim, seal, (a, b, c) =>
    Math.min(d[a], d[b], d[c]) < 0 ? rim : null,
  );
  // Continue the reveal below the barrel and turn down around the front
  // of the thumb recess. Both sides of this line are the same rubber.
  stride = p.length / 3;
  d = Array.from({ length: stride }, (_, i) =>
    seam(p[3 * i + 1], p[3 * i + 2]),
  );
  const front = [],
    rest = [];
  for (let j = 0; j < skin.length; j += 3) {
    const a = skin[j],
      b = skin[j + 1],
      c = skin[j + 2];
    if (p[a * 3] > -15 || p[3 * a + 2] > -6.3 || p[3 * a + 1] < 11.6)
      rest.push(a, b, c);
    else front.push(a, b, c);
  }
  function pass(indices, hi, lo, route) {
    edges.clear();
    stride = d.length;
    for (let j = 0; j < indices.length; j += 3) {
      const a = indices[j],
        b = indices[j + 1],
        c = indices[j + 2];
      const target = route?.(a, b, c);
      if (target) {
        target.push(a, b, c);
        continue;
      }
      const A = d[a] > width,
        B = d[b] > width,
        C = d[c] > width;
      if (A === B && B === C) (A ? hi : lo).push(a, b, c);
      else if (B === C) cut(a, b, c, hi, lo);
      else if (C === A) cut(b, c, a, hi, lo);
      else cut(c, a, b, hi, lo);
    }
  }
  const outer = [];
  width = -0.085;
  pass(front, outer, rest);
  width = 0.085;
  pass(outer, rest, seal);
  mesh.p = new Float32Array(p);
  mesh.n = new Float32Array(n);
  mesh.u = new Float32Array(u);
  mesh.i = new Uint32Array(rest);
  // The seams only use thin strips. Avoid uploading another full shell.
  const ids = new Map(),
    positions = [],
    normals = [];
  const indices = Uint32Array.from(seal, (id) => {
    if (!ids.has(id)) {
      ids.set(id, ids.size);
      for (let j = 0; j < 3; j++) {
        positions.push(p[3 * id + j]);
        normals.push(n[3 * id + j]);
      }
    }
    return ids.get(id);
  });
  return [
    { ...mesh, m: "base", i: new Uint32Array(rim), u: undefined },
    {
      m: "seal",
      p: new Float32Array(positions),
      n: new Float32Array(normals),
      i: indices,
    },
  ];
}
