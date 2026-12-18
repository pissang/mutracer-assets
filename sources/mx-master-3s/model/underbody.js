import { returnPanel } from "./sidewall.js";
import { mix, ease } from "./frame.js";
// The boundaries of the center panel are straight. Greville abscissae
// make all four clamped cubic edges exactly linear even with unequal knot counts.
export const floorHeight = -0.68;
const low = floorHeight,
  width = 10.95,
  nose = -35.25,
  tail = 35.25;
function greville(i, count) {
  const knot = (k) => Math.max(0, Math.min(1, k / (count - 3)));
  return (knot(i - 2) + knot(i - 1) + knot(i)) / 3;
}
function inner(id, u) {
  switch (id) {
    case 0:
      return [-width, low, mix(nose, tail, u)];
    case 1:
      return [mix(-width, width, u), low, tail];
    case 2:
      return [width, low, mix(tail, nose, u)];
    case 3:
      return [mix(width, -width, u), low, nose];
  }
}
export function floorFrame(bands) {
  bands.forEach(({ base }, id) => {
    for (const [i, row] of base.entries()) {
      const last = inner(id, greville(i, base.length));
      // The whole perimeter shares the same two stations at the landing.
      // Distance is measured from the centre line segment of the bottom pad.
      const radius = ([x, , z]) =>
        Math.hypot(x, Math.max(0, Math.abs(z) - tail));
      // Longitudinal side rails roll onto the two outer landing strips.
      if (id === 2) {
        const [X, Y, Z] = row[0];
        const span = ease((Z + 39) / 33) * ease((51 - Z) / 18);
        for (let k = 1; k <= 3; k++) {
          const d = [0, 0.12, 0.82, 2.75][k];
          row[k] = row[k].map((n, axis) =>
            mix(
              n,
              [X - d, mix(Y, low, [0, 0.22, 0.87, 1][k]), Z * 0.95][axis],
              span
            )
          );
        }
      }
      const [x, y, z] = row[3],
        flank = ease((-x - 11) / 10) * ease((z + 52) / 28) * ease((8 - z) / 18);
      const shoulder = ease((-x - 26) / 14);
      const rise = mix(1.45, 4.5, flank) * (1 - 0.58 * shoulder);
      const end = radius(row[3]) - width;
      const outer = Math.max(end, 1);
      const rail = (v, h) => [mix(x, last[0], v), h, mix(z, last[2], v)];
      // A long inclined transition to the thumb rest, with a level tangent at the plate.
      const high = Math.min(y - 0.1, low + rise + 0.24 * outer);
      const high2 = Math.min(high - 0.03, low + rise * 0.86);
      row[4] = rail(0.17, high);
      row[5] = rail(0.39, high2);
      row[6] = rail(0.62, low);
      row[7] = rail(0.76, low);
      row[8] = rail(0.91, low);
      // All three skates share one landing plane.
      for (let k = 4; k <= 8; k++)
        row[k][1] = mix(
          row[k][1],
          low,
          ease((z + 27) / 21) * ease((51 - z) / 15)
        );
      // Side and bottom silhouettes place the two ends of the footprint on
      // arcs centred on the same two transverse stations as the centre panel.
      if (id === 1 || id === 3) {
        const v = greville(i, base.length);
        const coverage = ease(Math.min(v, 1 - v) * 3.4);
        const cap = tail + Math.sqrt(12.5 ** 2 - last[0] ** 2);
        const sign = id === 3 ? -1 : 1;
        const landing = [
          [cap + 1.7, low + 1.68],
          [cap + 0.44, low],
          [cap - 1.05, low],
          [mix(tail, cap, 0.59), low],
          [mix(tail, cap, 0.26), low],
        ];
        for (const [idx, [pos, height]] of landing.entries()) {
          const r = row[4 + idx];
          r[2] = mix(r[2], sign * pos, coverage);
          r[1] = mix(r[1], height, coverage);
        }
      }
      row[9] = last;
      if (id === 2 || (id === 3 && i < 4))
        returnPanel(row, id === 3 ? base.length - 1 : i, base.length, low);
    }
  });
  bands[3].base[0] = bands[2].base.at(-1);
  shareCorners(bands);
  return Array.from({ length: 4 }, (_, i) =>
    Array.from({ length: 4 }, (_, j) => [
      mix(-width, width, j / 3),
      low,
      mix(nose, tail, i / 3),
    ])
  );
}

// Matched directional controls across the four radial seams. The final
// tangent rows lie in the bottom plane and turn with the rectangular frame.
function shareCorners(bands) {
  for (let k = 0; k < 4; k++) {
    const a = bands[k].base,
      b = bands[(k + 1) % 4].base;
    const r = a.at(-1),
      l = a.at(-2),
      h = b[1];
    const len = (x, y) => Math.hypot(...x.map((v, i) => v - y[i]));
    const f = len(r[0], l[0]) / (len(r[0], l[0]) + len(r[0], h[0]));
    for (let j = 0; j <= 8; j++) {
      const d = h[j].map((v, i) => v - l[j][i]);
      l[j] = r[j].map((v, i) => v - d[i] * f);
      h[j] = r[j].map((v, i) => v + d[i] * (1 - f));
    }
    const lr = bands[k].rim.at(-2),
      hr = bands[(k + 1) % 4].rim[1];
    lr[8] = l[0];
    hr[8] = h[0];
  }
}
