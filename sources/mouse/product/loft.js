import { surround } from "./bezel.js";
// A cubic subdivision step doubles the number of stations without
// changing the limit surface of the original uniform cubic loft.
export function halve(rows, periodic) {
  const out = [];
  const m = rows.length;
  for (let j = 0; j < m; j++) {
    const a = rows[(j + m - 1) % m],
      b = rows[j],
      c = rows[(j + 1) % m];
    out.push(
      !periodic && (j === 0 || j === m - 1)
        ? b
        : b.map((v, i) => (a[i] + 6 * v + c[i]) / 8)
    );
    if (periodic || j < m - 1) out.push(b.map((v, i) => (v + c[i]) / 2));
  }
  return out;
}

// Redistribute knots inside a run of regular quads. Interpolate the
// cubic limit at the added midpoints and solve the uniform tridiagonal
// interpolation system, holding the two end control rows fixed.
function dense(rows, first, last) {
  const q = [rows[first - 1]];
  const weights = [0];
  function through(f) {
    const prev = q.at(-1);
    const scale = 1 / (4 - weights.at(-1));
    q.push(prev.map((v, i) => (f(i) - v) * scale));
    weights.push(scale);
  }
  for (let j = first; j <= last; j++) {
    const a = rows[j - 1],
      b = rows[j],
      c = rows[j + 1],
      d = rows[j + 2];
    through((i) => a[i] + 4 * b[i] + c[i]);
    if (j !== last) through((i) => (a[i] + 23 * b[i] + 23 * c[i] + d[i]) / 8);
  }
  q.push(rows[last + 1]);
  for (let j = q.length - 2; j > 0; j--)
    q[j] = q[j].map((v, i) => v - weights[j] * q[j + 1][i]);
  return [...rows.slice(0, first - 1), ...q, ...rows.slice(last + 2)];
}

function ease(v) {
  const a = Math.max(0, Math.min(1, v));
  return a * a * a * (10 - 15 * a + 6 * a * a);
}
// Nominal land width at switch height and the two slopes of its plane.
export const rake = 0.132,
  landSlope = -0.018;
export function land(y, z) {
  return 28.69 - rake * (y - 30) + landSlope * z;
}
export function widthAt(y, z) {
  const t = Math.max(0, z - 36 + (y - 25) + 0.035 * Math.max(0, z - 33) ** 2);
  return land(y, z) - (t * t * t) / (225 + 20 * t);
}
const contact = [
  [29, land(29, 0), landSlope],
  [25.5, land(25.5, 0), landSlope],
  [21.5, land(21.5, 0), landSlope],
  [17, land(17, 0), landSlope],
  [13.8, land(13.8, 0), landSlope],
  [10, 32.25, -0.015],
  [7.88, 39.6, 0.096],
  [6.52, 44.74, 0.114],
  [5.72, 47.84, 0.103],
];
function gripRail(z, j, original) {
  const [height, width, slope] = contact[j];
  const w = ease((z + 25 - Math.max(0, j - 3) * 2) / 8) * ease((43 - z) / 10);
  return [
    original[0] * (1 - w) - w * (width + z * slope),
    original[1] * (1 - w) + height * w,
  ];
}

// Cubic control rails fitted to design dimensions by minimum bending energy.
// The roughness term uses divided differences in physical z (millimetres).
function fit(t, values, weights, stiffness) {
  const n = t.length;
  const a = values.map(([x, y], i) => {
    const row = new Float64Array(n + 2);
    const w = weights[i];
    row[i] = w;
    row[n] = x * w;
    row[n + 1] = y * w;
    return row;
  });
  for (let i = 1; i < n - 1; i++) {
    const l = t[i] - t[i - 1],
      r = t[i + 1] - t[i],
      m = (l + r) / 2;
    const d = [1 / l, -1 / l - 1 / r, 1 / r];
    const w = stiffness[i] / m;
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++) a[i - 1 + j][i - 1 + k] += d[j] * d[k] * w;
  }
  for (let i = 0; i < n; i++) {
    const row = a[i],
      scale = 1 / row[i];
    for (let j = i + 1; j < n + 2; j++) row[j] *= scale;
    for (let j = i + 1; j < Math.min(i + 3, n); j++) {
      const factor = a[j][i];
      for (let k = i + 1; k < n + 2; k++) a[j][k] -= row[k] * factor;
    }
  }
  for (let i = n - 2; i >= 0; i--)
    for (let j = i + 1; j < Math.min(i + 3, n); j++) {
      a[i][n] -= a[i][j] * a[j][n];
      a[i][n + 1] -= a[i][j] * a[j][n + 1];
    }
  return a.map((row) => [row[n], row[n + 1]]);
}

export function stations(rings) {
  const rows = rings.map(([z, r]) => [z, ...r.flat()]);
  const data = dense(halve(rows, false), 20, 26).map(([z, ...coords]) => {
    const around = Array.from({ length: coords.length / 2 }, (_, i) =>
      coords.slice(2 * i, 2 * i + 2)
    );
    const arc = dense(halve(around, true), 31, 37);
    surround(z, arc);
    for (let j = 0; j < contact.length; j++)
      arc[44 + j] = gripRail(z, j, arc[44 + j]);
    return [z, arc];
  });
  const t = data.map(([z]) => z);
  // Strong positional constraints keep the contact rails straight.
  const fixed = 1e10;
  for (let k = 28; k <= 49; k++) {
    const weight = t.map((z) => {
      if (z < -43 || z > 45) return fixed;
      if (k >= 44 && z >= -16.9 && z <= 32.6) return fixed;
      if (k < 31) return 3;
      if (k <= 43 && z > -9 && z < 19) return 3;
      return 1;
    });
    // Stiffen the heel and front sweep, leaving the seat tightly fitted.
    const poles = fit(
      t,
      data.map(([, r]) => r[k]),
      weight,
      t.map((z) =>
        k < 43
          ? z > 8
            ? k < 38
              ? 80
              : 240
            : 460
          : k < 47
          ? z > 8
            ? 1050
            : 335
          : 125
      )
    );
    data.forEach(([, r], i) => (r[k] = poles[i]));
  }
  for (const [z, r] of data) {
    if (z < -39 || z > 44) continue;
    // Relax the transverse curvature penalty inside the narrow rim.
    const w = 1 - ease((z + 22) / 12) * ease((28 - z) / 9);
    const fitArc = fit(
      r.map((_, k) => k),
      r,
      r.map((_, k) =>
        k < 29 || k >= 50 || (k >= 44 && z >= -16.9 && z <= 32.6) ? fixed : 1
      ),
      r.map((_, k) => (k >= 43 ? 0.15 * w : 0.008 + 2.8 * w))
    );
    for (let k = 29; k <= 50; k++) r[k] = fitArc[k];
  }
  for (const [z, r] of data) {
    // At the entrance, construct the foot as fractions of the span from
    // the wall to the outer edge so the last rails turn together.
    const front = ease((z + 34) / 10) * ease((-z - 1) / 11);
    if (!front) continue;
    const a = r[47],
      b = r[53];
    const shelf = [
      [0.153, 0.421],
      [0.369, 0.727],
      [0.595, 0.871],
      [0.802, 0.945],
      [0.943, 0.982],
    ];
    shelf.forEach((frac, j) => {
      const mix = front * (j < 2 ? ease((-z - 8) / 9) : 1);
      r[48 + j] = frac.map(
        (u, k) => (1 - mix) * r[48 + j][k] + mix * (a[k] + u * (b[k] - a[k]))
      );
    });
  }
  sideWall(data);
  return data;
}

// Subdivision preserves coplanarity when all poles in a stencil
// belong to the same plane. Only roll the ends outside the land.
function sideWall(data) {
  for (let i = 16; i <= 36; i++) {
    const [z, r] = data[i];
    for (let k = 33; k <= 48; k++) {
      let [x, y] = r[k];
      if (k < 44 && i < 32) continue;
      if (i < 33 && k >= 44) {
        y = contact[k - 44][0];
        const lead = Math.max(0, 19 - i) / 3;
        y += lead * [-2.45, -1.5, 0, 1.7, 2.35][k - 44];
      }
      const top = ease((52 - y) / 7) * ease((k - 30) / 7);
      const w = top * ease((48 - z) / 13);
      const d = widthAt(y, z);
      r[k] = [x * (1 - w) - w * d, y];
    }
    if (i >= 32) {
      const row = r.slice(27, 50),
        lengths = [0];
      for (let k = 1; k < row.length; k++)
        lengths.push(
          lengths[k - 1] +
            Math.hypot(...row[k].map((v, j) => v - row[k - 1][j]))
        );
      const out = fit(
        lengths,
        row,
        row.map(([, y], k) =>
          k < 2 || k > 20 || (z < 34 && y <= 30) ? 1e10 : 1
        ),
        row.map((_, j) => (j < 2 || j > 20 ? 0 : 200 * ease((47 - z) / 5)))
      );
      for (let k = 2; k <= 20; k++) r[k + 27] = out[k];
    }
    if (i < 32) {
      for (let k = 38; k < 44; k++) {
        const t = (k - 37) / 7;
        r[k] = r[37].map((v, l) => v * (1 - t) + t * r[44][l]);
      }
    }
  }

  // Front rail sections join the nose on a shallow tangent ramp.
  for (let i = 8; i <= 16; i++) {
    const [z, r] = data[i];
    for (let k = 37; k <= 48; k++) {
      let [x, y] = r[k];
      const u = ease((z + 34) / 17.2);
      if (k >= 38 && k < 44)
        y += (r[37][1] + ((r[44][1] - r[37][1]) * (k - 37)) / 7 - y) * u;
      const f = ease((k - 35) / 5);
      const h = y - 19;
      const start = 21.2 + 0.022 * h * h;
      const d = start + (land(y, z) - start) * u;
      const t = ease((z + 34) / 5) * f;
      r[k] = [x - (x + d) * t, y];
    }
    // Follow the shortened foot at the nose.
    const a = r[47],
      b = r[53];
    for (let j = 1; j <= 5; j++) {
      const u = j / 6;
      r[47 + j] = [
        a[0] + ((b[0] - a[0]) * (1 - Math.cos(Math.PI * u))) / 2,
        b[1] + (a[1] - b[1]) * (1 - u) ** 2,
      ];
    }
  }
}
