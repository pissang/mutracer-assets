import { ease, mix, c, s } from "./frame.js";
// Longitudinal B-spline guides in the axle frame. Columns run from
// t=-36 to +12 by 6 mm. Rows follow the oblique section q=w-h-29
// by 4 mm, so even the horizontal shelf has a unique section coordinate.
const ribs = [
  [28.5, 28.67, 28.71, 28.82, 28.92, 29.38, 29.48, 29.58, 29.68], // 4
  [28.51, 29.14, 29.48, 29.52, 29.62, 29.79, 29.89, 29.99, 30.09],
  [28.42, 29.34, 29.62, 29.69, 29.82, 29.92, 30.02, 30.12, 30.22],
  [29.38, 29.54, 29.79, 29.97, 30.1, 30.22, 30.37, 30.25, 30.04],
  [31.06, 30.33, 30.17, 30.16, 30.25, 30.42, 30.75, 30.49, 29.85],
  [33.7, 31.78, 30.96, 30.66, 30.63, 30.76, 30.92, 30.32, 29.61],
  [36.91, 33.95, 32.46, 31.67, 31.38, 31.25, 31.1, 30.56, 29.82],
  [39.95, 36.61, 34.62, 33.27, 32.43, 31.94, 31.78, 31.43, 30.93],
  [42.69, 39.53, 37.27, 35.76, 34.71, 33.85, 33.04, 32.68, 32.2],
  [45.5, 42.4, 40.28, 38.93, 37.69, 36.62, 35.68, 34.78, 33.9],
  [48.4, 45.6, 43.72, 42.24, 40.89, 39.64, 38.43, 37.28, 36.27],
  [51.4, 49.0, 47.4, 45.9, 44.53, 43.09, 41.62, 40.23, 38.84],
  [54.4, 52.5, 51.0, 49.6, 48.1, 46.52, 44.98, 43.43, 41.9],
];
function cubic(a, b, c, d, u) {
  const v = 1 - u;
  return (
    (a * v * v * v +
      b * (4 - 6 * u * u + 3 * u * u * u) +
      c * (4 - 6 * v * v + 3 * v * v * v) +
      d * u * u * u) /
    6
  );
}
export function section(t, q) {
  const u = (t + 36) / 6,
    v = q / 4 - 1,
    i = Math.floor(u),
    j = Math.floor(v);
  function row(k) {
    const r = ribs[Math.max(0, k)];
    return cubic(r[i - 1] ?? 2 * r[0] - r[1], r[i], r[i + 1], r[i + 2], u - i);
  }
  return cubic(row(j - 1), row(j), row(j + 1), row(j + 2), v - j);
}
export function wing(p, k, t, h, w, part, j = 0) {
  const q = w - 29 - h;
  const entry = (part === 'rubber' ? ease((q-2.4)/2.45) : ease((q-4.9)/2.45))* ease((-t - 18.9) / 4.4);
  const a =
    ease((-t + 5.5) / 14) *
    mix(entry, 1, ease((q - 12.2) / 4.4)) *
    ease((40 - q) / 8) *
    ease((t + 35) / 2.5);
  if (!a) return;
  let W = section(t, q);
  let f = a;
  if (part === "gray") f *= ease((22 - j) / 19);
  if (part === "seam") W -= 0.034;
  const delta = (W - w) * f;
  p[k] = mix(p[k], -W, f);
  p[k + 1] += c * delta;
  p[k + 2] -= s * delta;
}
// Bridge the gray seam and base rails in the same oblique section frame.
export function bridgeRim(p, a, C) {
  const b = a + 3 * (C - 1);
  const t0 = c * (p[a + 2] - 3.9) + s * (p[a + 1] - 39.55),
    h0 = c * (p[a + 1] - 39.55) - s * (p[a + 2] - 3.9);
  const q0 = -h0 - p[a] - 29;
  const f =
    ease((q0 - 5.05) / 3.6) * ease((45 - q0) / 4) * ease((-t0 - 24) / 4);
  if (!f) return;
  const t1 = c * (p[b + 2] - 3.9) + s * (p[b + 1] - 39.55),
    h1 = c * (p[b + 1] - 39.55) - s * (p[b + 2] - 3.9);
  const q1 = -h1 - p[b] - 29;
  const lip = 0.28 + 0.22 * ease((q0 - 7) / 7);
  for (let j = 1; j < C - 1; j++) {
    const k = a + 3 * j,
      v = j / (C - 1),
      l = 4 * v * (1 - v);
    const t = mix(t0, t1, v) - lip * l;
    const q = mix(q0, q1, v);
    const w = mix(-p[a], -p[b], v) + l * (0.06 - 0.004 * (q1 - q0) ** 2);
    const h = w - 29 - q;
    p[k] = mix(p[k], -w, f);
    p[k + 1] = mix(p[k + 1], 39.55 + c * h + s * t, f);
    p[k + 2] = mix(p[k + 2], 3.9 + c * t - s * h, f);
  }
}
