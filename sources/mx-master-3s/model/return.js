import { local, ease, mix, s, c } from "./frame.js";
// Cross sections of the skirt, from front to rear. The end of the rim
// and the first two guides on the underside define a common tangent.
const rails = [
  [
    [-35.1, -6.6, 27.67],
    [-35.09, -10.4, 28.54],
    [-35.52, -16.8, 27.9],
  ],
  [
    [-34.35, -8.3, 28.15],
    [-34.49, -12.25, 28.79],
    [-34.72, -18.3, 28.38],
  ],
  [
    [-33.86, -10.4, 28.41],
    [-33.82, -14.12, 28.92],
    [-33.97, -20.1, 28.9],
  ],
  [
    [-33.53, -13.7, 28.86],
    [-33.63, -17.0, 29.26],
    [-33.58, -22.7, 30.04],
  ],
  [
    [-32.94, -18.35, 30.13],
    [-32.94, -20.95, 30.55],
    [-32.4, -25.6, 32.3],
  ],
  [
    [-30.57, -25.48, 36.38],
    [-30.48, -26.49, 35.22],
    [-28.68, -28.1, 34.96],
  ],
  [
    [-28.57, -27.96, 40.16],
    [-28.46, -28.72, 38.88],
    [-27.98, -29.27, 38.26],
  ],
  [
    [-26.85, -29.38, 43.12],
    [-26.85, -30, 42.1],
    [-26.7, -30.6, 41.04],
  ],
  [
    [-24.76, -30.8, 45.52],
    [-24.8, -31.4, 44.4],
    [-24.9, -32, 43.3],
  ],
];
export function loft({ rim, base }) {
  for (const [i, d] of [
    [15, 0.27],
    [16, 0.67],
  ])
    for (let j = 1; j < 4; j++)
      base[i][j] = base[i][j].map(
        (x, k) => x - d * [0, s, c][k] * [0, 0.34, 1, 0.93][j]
      );
  for (const [index, section] of rails.entries()) {
    const i = index + 17,
      r = rim[i],
      b = base[i];
    section.forEach(([t, h, w], j) => {
      b[j] = local(t, h, -w);
    });
    const shift = [1.48, 1.99, 2.21, 2.12, 1.67, 0.33, 0, 0, 0][index];
    b[3] = b[3].map((x, k) => x - shift * [0, s, c][k]);
    r[8] = b[0];
    const start = r[0],
      end = b[0];
    const d = [0.84, 0.81, 0.67, 0.56, 0.49, 0.64, 0.61, 0.56, 0.5][index];
    const lead = local(
      -d,
      [1.42, 1.24, 0.62, 0.15, 0.08, 0.13, 0.14, 0.14, 0.12][index],
      -0.05
    ).map((x, j) => x - [0, 39.55, 3.9][j]);
    const p = start.map((x, k) => mix(x, end[k], 0.23) + lead[k]);
    const q = end.map((x, k) => x - 0.37 * (b[1][k] - x));
    for (let j = 1; j < 8; j++) {
      const t = j / 8,
        v = 1 - t;
      r[j] = start.map(
        (x, k) =>
          v ** 3 * x +
          3 * v * v * t * p[k] +
          3 * v * t * t * q[k] +
          t ** 3 * end[k]
      );
    }
    r[7] = end.map((x, k) => x - 0.13 * (b[1][k] - x));
  }
}
export function returnNet(p, original, i, C, lower) {
  const u = 4 + (i - 4) / 12;
  const f = ease((u - 17.5) / 1.7) * ease((25 - u) / 1.9);
  if (!f) return;
  const a = i * C * 3;
  for (let j = lower ? 0 : 1; j < C; j++) {
    const v = j / (C - 1),
      h = lower ? 0 : 1 - ease(v / 0.96);
    for (let d = 0; d < 3; d++) {
      const k = a + 3 * j + d;
      p[k] = mix(p[k], original[k] + h * (p[a + d] - original[a + d]), f);
    }
  }
}
// Match the tangent direction across the split using the end poles of
// the upper patch. The split cubic spans have a common derivative ratio of 9/4.
export function jointPoles(p, i, C, lower, tangent) {
  const u = 4 + (i - 4) / 12;
  const f = ease((u - 16.1) / 1.5) * ease((26.5 - u) / 1.6);
  if (!f) return;
  const a = i * C * 3;
  if (!lower) {
    const k = a + (C - 1) * 3;
    const D = [0, 1, 2].map((j) => p[k + j] - p[k + j - 3]);
    tangent[i] = D;
    return;
  }
  const D = [0, 1, 2].map((j) => p[a + 3 + j] - p[a + j]);
  const l = Math.hypot(...D);
  const ratio = mix(
    l / Math.hypot(...tangent[i]),
    2.25,
    ease((u - 19.12) / 0.5) * ease((25.7 - u) / 0.68)
  );
  for (let j = 0; j < 3; j++)
    p[a + 3 + j] += f * (tangent[i][j] * ratio - D[j]);
}
