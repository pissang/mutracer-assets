// The heel is a graph in an oblique frame. Columns run from thumb to
// little finger. Rows run from the wheel towards the lower housing.
const poles = [
  [5, 7, 11, 14, 19, 35, 48, 55, 57, 56, 52, 47, 39],
  [5, 7, 11, 14, 19, 33, 45, 52, 54, 53, 49, 44, 36],
  [5, 7, 11, 14, 19, 31, 42, 47.5, 50, 49, 46, 40, 33],
  [5, 7, 10, 13, 19.6, 30.1, 36, 41.8, 45.5, 44.8, 42, 36, 30],
  [5, 7, 10, 13.2, 20, 27.6, 33.4, 37.9, 41.2, 40.5, 36, 31, 25],
  [5, 7, 10, 13.6, 19.55, 25.25, 30.05, 33.95, 35.55, 34.3, 29.8, 24, 18],
  [5, 7, 10, 13.9, 18.65, 23.25, 26.8, 28.95, 29.12, 28.87, 23, 16, 10],
  [5, 7, 9.8, 13.7, 17, 20.9, 23.55, 24.25, 24.05, 23.05, 17, 11, 5],
  [5, 6.8, 9.4, 12.7, 15, 18, 20, 21, 20, 16, 11, 6, 1],
  [4, 6, 8, 11, 13, 15, 16, 16, 15, 12, 9, 4, 0],
];
function basis(i, t) {
  if (i === 0) return (1 - t) ** 3 / 6;
  if (i === 1) return (4 - 6 * t * t + 3 * t ** 3) / 6;
  if (i === 2) return (1 + 3 * t + 3 * t * t - 3 * t ** 3) / 6;
  return t ** 3 / 6;
}
function height(u, v) {
  const s = u / 8 + 6,
    t = v / 10 + 3,
    a = Math.floor(s),
    b = Math.floor(t);
  let y = 0;
  for (let j = 0; j < 4; j++) {
    const row = poles[b - 1 + j];
    let q = 0;
    for (let i = 0; i < 4; i++) q += row[a - 1 + i] * basis(i, s - a);
    y += q * basis(j, t - b);
  }
  return y;
}
function ramp(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * t * (10 - 15 * t + 6 * t * t);
}
// Move along (-0.55,1,0.75), keeping both patch coordinates fixed.
// Fade the correction out before the outer contour and the underside.
function offset(x, y, z) {
  const u = x + 0.55 * y,
    v = z - 0.75 * y - 0.28 * u;
  if (u <= -40 || u >= 40 || v <= -20 || v >= 50) return 0;
  const dy = height(u, v) - y;
  const w =
    ramp((u + 35) / 22) *
    ramp((36 - u) / 16) *
    ramp((v + 20 + (u - 6 - Math.hypot(u - 6, 3)) * 0.31) / 21) *
    ramp((46 - v) / 15);
  return (0.94 * w + 0.24 * w * (1 - w)) * dy * ramp((9 - Math.abs(dy)) / 5);
}
export function fairHeel(p, n) {
  const e = 0.01;
  for (let k = 0; k < p.length; k += 3) {
    const x = p[k],
      y = p[k + 1],
      z = p[k + 2];
    if (z < 0) continue;
    const d = offset(x, y, z);
    if (!d) continue;
    // Transform normals by the cofactor matrix of this displacement.
    const a = (offset(x + e, y, z) - offset(x - e, y, z)) / (2 * e);
    const b = (offset(x, y + e, z) - offset(x, y - e, z)) / (2 * e);
    const c = (offset(x, y, z + e) - offset(x, y, z - e)) / (2 * e);
    const f = -0.55 * n[k] + n[k + 1] + 0.75 * n[k + 2];
    const det = 1 - 0.55 * a + b + 0.75 * c;
    const i = n[k] * det - a * f,
      j = n[k + 1] * det - b * f,
      l = n[k + 2] * det - c * f;
    const r = Math.hypot(i, j, l) || 1;
    n[k] = i / r;
    n[k + 1] = j / r;
    n[k + 2] = l / r;
    p[k] -= 0.55 * d;
    p[k + 1] += d;
    p[k + 2] += 0.75 * d;
  }
}
