import { offset } from "./nose-rail.js";
import { anchored } from "./fore.js";
import { refine } from "./refine.js";
import { ease, mix } from "./frame.js";
// Station z, parting line x and height, top and bottom offsets of
// the narrow reveal strip, and the x coordinate of the key shoulder.
const rail = [
  [-52.4, 20.8, 10.1, 0.2, 1.09, 0.32, 0.26, 19.5],
  [-51.2, 24.65, 10.21, 0.35, 0.87, 0.41, 0.32, 25.05],
  [-44.5, 25.08, 7.7, 0.83, 1.6, 0.81, 0.75, 26.88],
  [-33.3, 25.98, 6.35, 1.15, 1.5, 1.05, 0.85, 28.12],
  [-22.5, 27, 5, 1.19, 1.6, 1.2, 1.08, 28.98],
  [-14.6, 27.85, 4.33, 1.05, 1.85, 1.12, 1.31, 29.53],
  [-5.55, 28.88, 4.12, 0.72, 1.82, 0.74, 1.57, 30.02],
  [8.1, 30.27, 4.34, 0.26, 1.47, 0.35, 2.2, 30.1],
  [22.4, 31.24, 5.62, 0, 0.38, 0.11, 3.5, 29.65],
];
export function wall(coarse, shell, { rim, base }) {
  const target = coarse.map((row) => row.map((p) => p.slice()));
  for (const [i, [z, x, y, a, b, c, d, hi]] of rail.entries()) {
    const u = i + 1,
      r = target[u],
      idx = rim.length - 1 - u,
      band = rim[idx];
    r[15] = [x + a, y + b, z];
    r[14] = [mix(x + a, hi, 0.36), mix(y + b, r[12][1], 0.34), z];
    r[13] = [hi, mix(y + b, r[12][1], 0.73), z];
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      band[j] = [mix(x + a, x - c, t), mix(y + b, y - d, t), z];
    }
    if (i > 0 && i <= 8)
      band[1] = r[15].map((v, k) => v + 0.085 * (v - r[14][k]));
    base[idx][0] = band[8];
  }
  // Construct the shared nose before knot insertion.
  target[0] = shell[0].map((p) => p.slice());
  const first = rim.at(-1);
  const center = first[8],
    slope = offset(center[0] + 0.5) - offset(center[0] - 0.5);
  const foot = rim.at(-2)[8],
    dx = foot[0] - center[0];
  base.at(-2)[0] = rim.at(-2)[8] = [
    foot[0],
    center[1] + 0.012 * dx,
    center[2] + slope * dx,
  ];
  for (let k = 1; k <= 3; k++) {
    const r = target[k],
      band = rim.at(-1 - k),
      top = band[0];
    if (k === 1)
      r[15][2] = top[2] = first[0][2] + slope * (top[0] - first[0][0]);
    const paths = [
      [],
      [
        [0.03, 0.43, -0.14],
        [-0.2, 0.83, -0.34],
        [-2, 0.94, -1],
      ],
      [
        [0.17, 0.55, -0.1],
        [0.32, 1.24, -0.18],
        [0.18, 2, -0.25],
      ],
      [
        [0.31, 1.62, 0],
        [0.64, 3.25, 0],
        [0.65, 4.57, -0.28],
      ],
    ];
    paths[k].forEach((d, j) => {
      r[14 - j] = top.map((v, c) => v + d[c]);
    });
    band[1] = top.map((v, c) => v - 0.085 * paths[k][0][c]);
  }
  first[1] = first[0].map((v, c) => v + 0.085 * (first[8][c] - v));
  // Keep the rear boundary curves fixed. Extrapolate their interior
  // handles together so the corner patch cannot turn inside out.
  const rear = target.at(-1),
    shoulder = target.at(-2),
    inner = target.at(-3);
  for (const j of [13, 14])
    shoulder[j] = rear[j].map((p, k) => mix(p, inner[j][k], 0.31));
  const edge = refine(target, "main");
  for (let i = 0; i < shell.length; i++)
    for (let j = i < 4 ? 8 : i < 16 ? 12 : 13; j <= 15; j++)
      shell[i][j] = edge[i][j];
}
// The outer two spans are exact cubic subcurves of one meridian.
// Four short spans cut the reveal. Varying its parameter moves only
// the joint; the exterior surface still follows the same cubic.
export function linkReturn({ rim, base }, front) {
  const edge = rim.at(-1);
  for (let k = 0; k <= 9; k++) {
    const i = rim.length - 1 - k;
    rim[i][7] = base[i][0].map((v, a) => v + 0.15 * (v - base[i][1][a]));
  }
  // Express the terminal Bezier section in the nose's open cubic basis.
  const [A, B, E, D] = meridian(edge[0], edge[1], edge[7], edge[8]);
  const t = (j) => Math.min(1, Math.max(0, j / 6));
  front.rim[0] = edge.map((_, j) => {
    const a = t(j - 2),
      b = t(j - 1),
      c = t(j);
    const u = 1 - a,
      v = 1 - b,
      w = 1 - c;
    return A.map(
      (x, k) =>
        x * u * v * w +
        B[k] * (a * v * w + u * b * w + u * v * c) +
        E[k] * (a * b * w + a * v * c + u * b * c) +
        D[k] * a * b * c
    );
  });
}
function meridian(A, b, e, D) {
  const t = 1e-4;
  const delta = anchored(...D.map((q, c) => q + (e[c] - q) * t), D) / t;
  const len = Math.hypot(...D.map((v, c) => v - A[c]));
  const handle = (pole, guide) => {
    const size = (len * 0.36) / Math.hypot(...guide.map((q, c) => q - pole[c]));
    return pole.map((q, c) => mix(q, guide[c], size));
  };
  return [A, handle(A, b), handle(D, [e[0], e[1] + delta, e[2] + delta]), D];
}
export function seamStrip(L) {
  const u = [];
  for (let k = 0; k < L - 3; k++)
    for (let i = 1; i < 21; i++) u.push((k + i / 21) / (L - 3));
  const v = [1, 2, 3, 4, 5].flatMap((i) => [i / 6, i / 6]);
  return {
    u,
    v,
    shape(p, R, C) {
      for (let i = 0; i < R; i++) {
        const f = i * C * 3,
          h = f + 54,
          z = p[f + 2];
        const w = ease((37 - z) / 17);
        const front = ease((-z - 45) / 8.8);
        if (!w) continue;
        const read = (k) => Array.from(p.subarray(k, k + 3));
        const curve = meridian(read(f), read(f + 3), read(h - 3), read(h));
        const dx = p[h] - p[f],
          dy = p[h + 1] - p[f + 1],
          len = Math.hypot(dx, dy, p[h + 2] - p[f + 2]);
        const t = mix(0.7, 0.253, ease((z + 20.35) / 1.84));
        const width = Math.min(0.14 / len, 0.085);
        const knots = [
          0,
          t - width,
          t - width * 0.54,
          t,
          t + width * 0.54,
          t + width,
          1,
        ].map((v, k) => mix(v, k / 6, front));
        const recess = [0, 0, 0.044, 0.119, 0.044, 0, 0];
        const slope = [0, 0, 1.4, 0, -1.4, 0, 0];
        for (let c = 0; c < 3; c++) {
          const [A, B, E, D] = curve.map((q) => q[c]);
          const n = [dy / len, -dx / len, 0][c] * (1 - front);
          const put = (j, x) => {
            if (j > 0 && j < 18) p[f + 3 * j + c] = mix(p[f + 3 * j + c], x, w);
          };
          for (let j = 0; j < 7; j++) {
            const a = knots[j],
              b = 1 - a;
            const x =
              A * b ** 3 +
              3 * B * b * b * a +
              3 * E * b * a * a +
              D * a ** 3 +
              n * recess[j];
            const d =
              (B - A) * b * b +
              2 * (E - B) * a * b +
              (D - E) * a * a +
              (n * slope[j] * len) / 3;
            put(j * 3, x);
            if (j > 0) put(j * 3 - 1, x - d * (a - knots[j - 1]));
            if (j < 6) put(j * 3 + 1, x + d * (knots[j + 1] - a));
          }
        }
      }
    },
  };
}
// The sole descends from the reveal directly. Long chords in the first
// half give the bevel its straight run. The final row lands tangentially.
export function returnPanel(row, i, n, low) {
  const [x, y, z] = row[0],
    k = n - 1 - i,
    last = row[9];
  if (k > 10) return;
  const w = ease((19 - z) / 40);
  const ramp = [0, 0.083, 0.2, 0.34, 0.49, 0.64, 0.78, 0.91, 0.97, 1];
  const drop = [0, 0.13, 0.31, 0.52, 0.71, 0.89, 1, 1, 1, 1];
  for (let j = 1; j < 9; j++) {
    const t = ramp[j];
    const s = ease((30 - x) / 16);
    const q = [
      mix(x, last[0], t),
      mix(
        y,
        low,
        mix(drop[j], [0, 0.18, 0.36, 0.55, 0.74, 0.91, 1, 1, 1, 1][j], s)
      ),
      mix(z, last[2], mix(t * t, t * t * 0.72 + 0.28 * t, s)),
    ];
    row[j] = q.map((v, a) => mix(row[j][a], v, w));
  }
}
