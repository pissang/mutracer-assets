import { border } from "./lip.js";
function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * t * (10 + t * (6 * t - 15));
}
// Diffuse only the thumb cove. Pin the controls, the crown and the edges of the trim.
export function smoothCove({ p, n, i }) {
  const rings = new Map();
  for (let k = 0; k < p.length; k += 3) {
    const x = p[k],
      y = p[k + 1],
      z = p[k + 2];
    if (z <= 14 || x >= 3 || x <= -38 || y < 10 || y > 48 || n[k] > -0.25)
      continue;
    const w =
      ease((z - 14) / 12) *
      ease((3 - x) / 14) *
      ease((x + 38) / 13) *
      ease((y - 10) / 11) *
      ease((48 - y) / 10) *
      ease((-border(x, y, z) - 2) / 9) *
      ease((-n[k] - 0.25) / 0.35);
    if (w > 0) rings.set(k, { w, faces: [], sum: 0 });
  }
  // Fixed cotangents avoid bias from irregular edge lengths and diagonal splits.
  for (let j = 0; j < i.length; j += 3)
    for (let t = 0; t < 3; t++) {
      const k = 3 * i[j + t],
        r = rings.get(k);
      if (!r) continue;
      const a = 3 * i[j + ((t + 1) % 3)],
        b = 3 * i[j + ((t + 2) % 3)];
      const u = p[a] - p[k],
        v = p[a + 1] - p[k + 1],
        w = p[a + 2] - p[k + 2];
      const x = p[b] - p[k],
        y = p[b + 1] - p[k + 1],
        z = p[b + 2] - p[k + 2];
      const area = Math.hypot(v * z - w * y, w * x - u * z, u * y - v * x);
      if (area < 1e-9) continue;
      const dot = u * x + v * y + w * z,
        wa = (x * x + y * y + z * z - dot) / area,
        wb = (u * u + v * v + w * w - dot) / area;
      r.faces.push({ a, b, wa, wb });
      r.sum += Math.abs(wa) + Math.abs(wb);
    }
  let src = new Float64Array(p),
    dst = src.slice();
  for (let step = 0; step < 48; step++) {
    for (const [k, { faces, sum, w }] of rings) {
      if (!sum) continue;
      for (let d = 0; d < 3; d++) {
        const value = src[k + d];
        let delta = 0;
        for (const { a, b, wa, wb } of faces)
          delta += wa * (src[a + d] - value) + wb * (src[b + d] - value);
        dst[k + d] = value + (0.48 * w * delta) / sum;
      }
    }
    [src, dst] = [dst, src];
  }
  // Apply the change of the area normal to the original smooth shading normal.
  for (const [k, { faces }] of rings) {
    const normal = (q) => {
      let x = 0,
        y = 0,
        z = 0;
      for (const { a, b } of faces) {
        const u = q[a] - q[k],
          v = q[a + 1] - q[k + 1],
          w = q[a + 2] - q[k + 2];
        const l = q[b] - q[k],
          m = q[b + 1] - q[k + 1],
          h = q[b + 2] - q[k + 2];
        x += v * h - w * m;
        y += w * l - u * h;
        z += u * m - v * l;
      }
      const length = Math.hypot(x, y, z) || 1;
      return [x / length, y / length, z / length];
    };
    const old = normal(p),
      next = normal(src);
    const sign =
      n[k] * old[0] + n[k + 1] * old[1] + n[k + 2] * old[2] < 0 ? -1 : 1;
    for (let d = 0; d < 3; d++) n[k + d] += sign * (next[d] - old[d]);
    const length = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
    for (let d = 0; d < 3; d++) n[k + d] /= length;
  }
  p.set(src);
}
