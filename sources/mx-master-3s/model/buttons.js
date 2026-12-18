import { rim } from "./loft.js";
import { thumbRail } from "./relief.js";
import { local, smooth, c, s } from "./frame.js";
// A narrow web between the pockets keeps the inner ends nearly square.
// A single rail sweeps the domed caps and their dark recessed borders.
const rail = -9.34,
  half = 2.025,
  inner = 0.49;
const pair = [
  [-13.25, 12.52, true],
  [0.55, 12.69, false],
];
// Blend outward over the whole thumb slope, not around each individual key.
function apron(t, h) {
  const along = smooth((t + 25) / 11) * (1 - smooth((t - 5) / 14));
  const down = smooth((-h - 4.45) / 3.84) * smooth((h + 24) / 12);
  return along * down * (0.56 + 0.3 * smooth((t + 12) / 14));
}
// Evaluate both lips and button skirts against the same uncut sidewall.
export function datum(at) {
  return (t, h) => {
    const [, y, z] = local(t, h, 0);
    return t >= -15.7 ? -rim(t, h) : thumbRail(t, h, at(z, y) - apron(t, h));
  };
}
export const rockerOpenings = pair.map(([t, L, front]) => [
  3,
  c,
  s,
  t,
  rail,
  ((front ? -1 : 1) * L) / 2,
  half,
  inner,
]);
export function wells(t, h, x) {
  return thumbRail(t, h, x - apron(t, h));
}
export function buttons(surface, empty, line) {
  if (empty) return;
  for (const [t, L, front] of pair) {
    function section(shrink, depth) {
      const H = half - shrink,
        T = L / 2 - shrink;
      const r = Math.min(H * 0.92, Math.max(0.185, inner - shrink * 0.57));
      const a = [];
      function segment(u, v, count) {
        for (let j = 0; j < count; j++) a.push([u(j / count), v(j / count)]);
      }
      const arc = (x, y, R, b, span, N) =>
        segment(
          (f) => x + R * Math.cos(b + span * f),
          (f) => y + R * Math.sin(b + span * f),
          N
        );
      const pi = Math.PI;
      arc(T - H, 0, H, -pi / 2, pi, 16);
      segment(
        (f) => T - H - f * (2 * T - H - r),
        () => H,
        17
      );
      arc(-T + r, H - r, r, pi / 2, pi / 2, 5);
      segment(
        () => -T,
        (f) => (H - r) * (1 - 2 * f),
        6
      );
      arc(-T + r, -H + r, r, pi, pi / 2, 5);
      segment(
        (f) => -T + r + f * (2 * T - H - r),
        () => -H,
        17
      );
      a.push(a[0]);
      return a.map(([u, v]) => {
        const x =
            t +
            (front ? -1 : 1) *
              (u - 0.58 * Math.max(0, shrink - 0.6) * Math.max(0, -u / T) ** 3),
          y = rail + v;
        return local(x, y, line(x, y) - depth);
      });
    }
    const patch = (mat, levels, n) =>
      surface(
        mat,
        levels.map((r) => section(...r)),
        n,
        144,
        front ? 1 : -1
      );
    patch(
      "seal",
      [
        [-0.12, -1.4],
        [-0.12, -0.08],
        [-0.055, -0.025],
        [0.19, -0.07],
        [0.38, -0.08],
        [0.5, -0.21],
        [1.7, -0.29],
        [2.024, -0.29],
      ],
      12
    );
    patch(
      "thumbKey",
      [
        [0.56, -0.6],
        [0.56, -0.24],
        [0.56, 0.009],
        [0.59, 0.64],
        [0.73, 1.05],
        [1.09, 1.26],
        [1.54, 1.33],
        [1.87, 1.36],
        [2.024, 1.36],
      ],
      20
    );
  }
}
