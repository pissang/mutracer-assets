import { station } from "./span.js";
import { local, mix, ease, c, s } from "./frame.js";
// One open cubic control polygon from the cover edge to the flat underside.
// Rows follow the long axis of the mouse. Columns are ordered from the
// reveal toward the flat floor. Dimensions in mm in the wheel frame.
const rails = [
  [
    [-29.6, -4.96, 28.38],
    [-32, -4.75, 28.16],
    [-34.96, -7, 27.94],
    [-34.72, -17.4, 27.75],
    [-33.2, -23.3, 26.4],
  ],
  [
    [-32.52, -7.73, 28.28],
    [-33.45, -8.5, 28.02],
    [-33.97, -10.3, 28.1],
    [-34.15, -19.6, 28.07],
    [-32.3, -24.5, 27.15],
  ],
  [
    [-32.73, -11.55, 28.36],
    [-33.31, -12.25, 28.05],
    [-33.44, -15.1, 28.1],
    [-33.67, -22.1, 28.79],
    [-31.3, -26.1, 28.3],
  ],
  [
    [-32.38, -16.38, 29.27],
    [-33.22, -16.92, 28.97],
    [-32.98, -20.6, 29.38],
    [-32.9, -25.65, 30.47],
    [-30.4, -27.53, 30.8],
  ],
  [
    [-29.85, -25.54, 36.72],
    [-31.65, -25.83, 36.25],
    [-32.63, -27, 35.53],
    [-30.84, -28.06, 34.9],
    [-28.76, -28.8, 34.12],
  ],
];
export function cradle({ rim, base }) {
  for (let idx = 0; idx < rails.length + 8; idx++) {
    const i = 18 + idx,
      r = rim[i],
      b = base[i];

    const r0 = r.slice(),
      b0 = b.slice();
    const [A, P, Q, R, S] =
      idx < rails.length
        ? rails[idx].map(([t, h, w]) => local(t, h, -w))
        : toe(i, r, b);
    // Exact split at knot one, retaining the same curve and its two jets.
    const C = P.map((x, k) => (x + Q[k]) / 2);
    const E = P.map((x, k) => (3 * x + 7 * Q[k] + 2 * R[k]) / 12);
    b[0] = E;
    b[1] = Q.map((x, k) => (2 * x + R[k]) / 3);
    b[2] = R;
    b[3] = S;
    // Blossom of the first Bezier span in the rim's uniform knot vector.
    const knot = (k) => Math.min(1, Math.max(0, k / 6));
    for (let j = 0; j < 9; j++) {
      const a = knot(j - 2),
        d = knot(j - 1),
        e = knot(j);
      r[j] = A.map(
        (x, k) =>
          x * (1 - a) * (1 - d) * (1 - e) +
          P[k] *
            (a * (1 - d) * (1 - e) +
              d * (1 - a) * (1 - e) +
              e * (1 - a) * (1 - d)) +
          C[k] * (a * d * (1 - e) + a * e * (1 - d) + d * e * (1 - a)) +
          E[k] * a * d * e
      );
    }
    // Join the longitudinal curves over the full straight portion.
    if (i > 26) {
      const w = ease((i - 26) / 5);
      const join = (q, p) => q.map((x, k) => mix(x, p[k], w));
      for (let j = 0; j < 9; j++) r[j] = join(r[j], r0[j]);
      b[0] = r[8];
      b[1] = join(b[1], b0[1]);
    }
  }
}
// Front to rear every four millimetres, measured in the tilted axle
// frame. Using one height field prevents the shorter ribs from folding.
const ribs = [
  [
    27.448, 27.008, 26.572, 26.213, 26.058, 26.19, 26.503, 26.804, 27.017,
    27.246, 27.554, 27.913, 28.267,
  ],
  [
    27.201, 26.976, 26.732, 26.558, 26.578, 26.86, 27.237, 27.505, 27.662,
    27.862, 28.172, 28.508, 28.839,
  ],
  [
    26.407, 26.441, 26.448, 26.556, 26.877, 27.399, 27.851, 28.045, 28.126,
    28.257, 28.576, 28.95, 29.354,
  ],
  [
    25.104, 25.468, 25.805, 26.269, 26.96, 27.793, 28.396, 28.542, 28.543,
    28.531, 28.829, 29.394, 30.033,
  ],
  [
    23.574, 24.374, 25.1, 25.888, 26.868, 27.979, 28.85, 29.199, 29.348, 29.45,
    29.849, 30.594, 31.437,
  ],
  [
    22.309, 23.483, 24.524, 25.524, 26.639, 27.876, 29.043, 29.985, 30.751,
    31.395, 32.132, 33.029, 33.943,
  ],
  [
    21.492, 22.849, 24.061, 25.177, 26.38, 27.766, 29.331, 31.035, 32.657,
    34.053, 35.289, 36.41, 37.353,
  ],
  [
    20.668, 22.057, 23.35, 24.55, 25.89, 27.566, 29.662, 32.121, 34.582, 36.748,
    38.562, 40.016, 41.042,
  ],
  [
    18.999, 20.344, 21.671, 23.005, 24.597, 26.679, 29.341, 32.473, 35.683,
    38.597, 41.064, 42.991, 44.232,
  ],
  [
    15.847, 17.18, 18.596, 20.175, 22.141, 24.675, 27.828, 31.469, 35.269,
    38.872, 42.059, 44.604, 46.282,
  ],
  [
    10.931, 12.419, 14.103, 16.084, 18.514, 21.488, 25.014, 28.988, 33.19,
    37.35, 41.212, 44.472, 46.912,
  ],
  [
    4.332, 6.15, 8.269, 10.78, 13.734, 17.124, 20.921, 25.085, 29.533, 34.114,
    38.598, 42.673, 46.096,
  ],
];
function cubic(p, x) {
  const i = Math.floor(x),
    v = x - i,
    u = 1 - v;
  const at = (j) => p[Math.max(0, Math.min(p.length - 1, j))];
  return (
    (at(i - 1) * u ** 3 +
      at(i) * (4 - 6 * v * v + 3 * v ** 3) +
      at(i + 1) * (4 - 6 * u * u + 3 * u ** 3) +
      at(i + 2) * v ** 3) /
    6
  );
}
export function shoulder(p, root, i, C, lower, guide) {
  const u = 4 + (i - 4) / 12;
  const weight = ease((u - 17.2) / 2.1) * ease((26.5 - u) / 2.1);
  for (let j = 0; j < C * 3; j++) {
    const k = 3 * i * C + j;
    p[k] = mix(p[k], root[k], weight);
  }

  const H = (j) =>
    s * (p[start + 3 * j + 2] - 3.9) - c * (p[start + 3 * j + 1] - 39.55);
  const blend = ease((u - 14.8) / 1.8) * ease((23.8 - u) / 2.5);
  const end = !lower && blend ? guide(u) : null;
  const start = 3 * i * C;
  const b0 = H(0),
    b1 = H(C - 1);
  const A = (j) =>
    c * (p[start + 3 * j + 2] - 3.9) +
    s * (p[start + 3 * j + 1] - 39.55) -
    0.9 * (p[start + 3 * j] + 29);
  const a0 = A(0),
    a1 = A(C - 1);
  const fan = lower ? 0 : ease((u - 8.85) / 1.4) * ease((20 - u) / 2.6);
  const arch = ease((u - 12.6) / 1.75) * ease((19.9 - u) / 2);
  let da = 0,
    db = 0;
  for (let j = 0; j < C; j++) {
    const k = start + 3 * j;
    const w = -p[k],
      y = p[k + 1] - 39.55,
      z = p[k + 2] - 3.9,
      t = c * z + s * y,
      h = c * y - s * z;
    const a = t + 0.9 * (w - 29),
      v = j / (C - 1);
    const b = lower
      ? -h
      : mix(
          mix(-h, mix(b0, b1, v), fan),
          mix(b0, b1, v * v) - 5.7 * ease((18.9 - u) / 3.8) * v * (1 - v),
          arch
        );
    const f =
      ease((y + 39.55) / 12) *
      ease((a + 61) / 10) *
      ease((-a + 3) / 11) *
      ease((b + 10) / 4) *
      ease((35 - b) / 6) *
      ease((u - 6) / 2.5) *
      ease((24 - u) / 2);
    if (!f && !fan && !arch) continue;
    const g = end ? blend * (1 - ease(j / (C - 1))) : 0;
    if (j === 0 && end) {
      const [x, Y, Z] = end;
      da = c * (Z - 3.9) + s * (Y - 39.55) - 0.9 * (x + 29) - a;
      db = s * (Z - 3.9) - c * (Y - 39.55) - b;
    }
    const da0 = fan * (mix(a0, a1, v) - a) + (g ? g * da : 0),
      db0 = g ? g * db : 0;
    const d =
      f *
      (cubic(
        ribs.map((r) => cubic(r, (a + da0 + 56) / 4)),
        (b + db0 + 8) / 4
      ) -
        w);
    p[k + 1] -= c * (b + h);
    p[k + 2] += s * (b + h);
    p[k] -= d;
    p[k + 1] += s * (da0 - 0.9 * d) - c * db0;
    p[k + 2] += c * (da0 - 0.9 * d) + s * db0;
  }
  station(p, start, C, u, lower, cubic);
}

// The same five-pole section follows the turn onto the straight rail.
function toe(i, r, b) {
  const [x, y, z] = r[0];
  const [dx, dz, depth, Y] = [
    [0.57, -0.82, 0.82, 2.12],
    [0.71, -0.7, 1.06, 1.67],
    [0.84, -0.54, 1.28, 1.36],
    [0.93, -0.37, 1.43, 1.19],
    [0.97, -0.24, 1.54, 1.16],
    [0.99, -0.15, 1.63, 1.19],
    [1, -0.08, 1.7, 1.22],
    [1, 0, 1.76, 1.24],
  ][i - 23];
  const pt = (d, h) => [x + dx * d, h, z + dz * d];
  return [r[0], pt(0.23, y - 0.92), pt(depth * 0.62, Y + 0.22), b[2], b[3]];
}
