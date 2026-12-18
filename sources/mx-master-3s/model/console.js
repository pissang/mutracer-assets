import { joint } from "./joint.js";
import { loop } from "./trim.js";
import { smooth } from "./frame.js";
const width = 14.55,
  start = -49.37,
  skew = 0.085,
  radius = 2.04;
// The top of the wheel bridge is part of the palm shell. Register its lift
// against the skinned buttons before cutting the U in both keys.
export function bridgeRail(side, atCrown) {
  const x = (side * width) / 2;
  const h = [];
  for (let z = -53; z <= (side < 0 ? -18 : -16); z++) {
    const y = atCrown(x, z);
    if (!Number.isFinite(y)) throw Error("bridge misses crown " + [x, z]);
    h.push([x, y, z]);
  }
  return h;
}
export function bridge(original, rails) {
  const rail = (side) => {
    const h = rails[side < 0 ? 0 : 1].map(
      ([x, y, z]) => y - original(z, x, true)
    );
    h.push(0.0, 0, 0);
    return (z) => {
      const u = Math.max(0, Math.min(h.length - 1.001, z + 53)),
        i = Math.floor(u);
      return h[i] + (h[i + 1] - h[i]) * (u - i);
    };
  };
  const L = rail(-1),
    R = rail(1);
  return (x, z) => {
    const t = Math.max(0, Math.min(1, 0.5 + x / width));
    const blend = (1 - t) * L(z) + t * R(z);
    const trough =
      1.03 *
      smooth((z + 49) / 4.8) *
      smooth((-z - 8) / 10) *
      smooth((5.55 - Math.abs(x)) / 1.88);
    return (
      -trough +
      (blend - 0.012) *
        smooth((z - start + 3) / 2.85) *
        smooth((10.6 - Math.abs(x)) / 3.1) *
        smooth((-z - 14.85 + 1.05 * (2 * t - 1)) / 2.74)
    );
  };
}
const wells = [
  [10.15, -46.21, -25.45, 1.1, 0.078, 17.55],
  [6.14, -17.36, -8.03, 1.05, 0.097, 2.6],
];
const opening = ([w, a, b, r, tilt]) => [0, w, a, b, r, tilt, 0, 0];
export const bridgeBoundary = opening([width, start, -6, radius, skew]);
// Stop the palm shell at the front of the bridge. Its top face must not
// run under the keys at the same height as their contact surfaces.
export const bridgeClearance = opening([
  width,
  start - 6,
  start + 0.08,
  0.36,
  skew,
]);
export const wellBoundaries = wells.map(opening);
export function inset(surface, caps, at, empty) {
  const top = (t, x, d) => [x, at(t, x, true) + d, t];
  const map = (pts, d) => pts.map(([x, z]) => top(z, x, d));
  joint(surface, caps, at, width, start, radius, skew);
  function well(w, a, b, r, tilt, depth) {
    const ring = (off, d) => {
      const pts = loop(w + 2 * off, a - off, b + off, r + off, tilt, 8, 22);
      pts.push(pts[0]);
      return map(pts, d);
    };
    surface(
      "key",
      (depth > 5
        ? [
            [0.17, -0.15],
            [0.13, -0.006],
            [0.018, 0.011],
            [-0.085, -0.009],
            [-0.49, -0.32],
            [-0.57, -0.41],
            [-0.6, -0.61],
          ]
        : [
            [0.12, -0.14],
            [0.08, -0.005],
            [0.015, 0.004],
            [-0.11, -0.024],
            [-0.17, -0.16],
            [-0.18, -0.33],
            [-0.18, -0.62],
          ]
      ).map((q) => ring(...q)),
      14,
      208,
      1
    );
    const root = depth > 5 ? ring(-0.6, -0.61) : ring(-0.18, -0.62);
    const mid = top((a + b) / 2, 0, -depth);
    const wall = (drop, flare) =>
      root.map(([x, y, z]) => [
        x,
        Math.max(mid[1], y - drop),
        z + flare * smooth((z - b + 2) / 1.72),
      ]);
    const sides =
      depth > 5
        ? [
            wall(0.18, 0.08),
            wall(1.65, 3.25),
            wall(4.1, 5.15),
            wall(10, 5.92),
            wall(28, 6.02),
          ]
        : [ring(-0.18, -1), ring(-0.18, -depth)];
    surface(
      "seal",
      [
        root,
        ...sides,
        ...[0.91, 0.4, 0.0001].map((t) =>
          root.map((p) =>
            p.map((v, k) => (k === 1 ? mid[1] : mid[k] + t * (v - mid[k])))
          )
        ),
      ],
      16,
      208,
      1
    );
  }
  for (const profile of wells) well(...profile);
  if (!empty) {
    const net = [
      [0, -1.6],
      [0, -0.22],
      [0.035, 0.055],
      [0.16, 0.28],
      [0.4, 0.36],
      [0.66, 0.37],
      [0.9, 0.38],
      [1, 0.38],
    ].map(([off, d], j) => {
      const pts = loop(5.3, -16.93, -8.46, 0.8, 0.097, 7, 9);
      pts.push(pts[0]);
      return map(
        pts.map(([x, z]) => [
          x * (1 - off * (j > 5 ? 0.9999 : 0.38)),
          -12.695 + (z + 12.695) * (1 - off * (j > 5 ? 0.9999 : 0.23)),
        ]),
        d
      );
    });
    surface("switch", net, 24, 152, 1);
  }
}
