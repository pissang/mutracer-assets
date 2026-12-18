import { face, plane, reach } from "./arch.js";
import { flutePoles } from "./flutes.js";
import { wing } from "./wing.js";
import { cover, rim } from "./loft.js";
import { shelf, depth } from "./guide.js";

import { sideTarget } from "./relief.js";
import { local, c, s, ease, mix } from "./frame.js";
import { wells } from "./buttons.js";
import { span, centre, radius, end } from "./fair.js";
export const aperture = [2, c, s, 3.9, 39.55, end, centre, radius - 0.02];
// Insert knots inside selected original spans only. The other knot intervals
// keep their parameterization and the original control net stays editable.
function knots(count, first, last, density) {
  const result = [];
  for (let span = first; span < last; span++) {
    for (let j = 1; j < density; j++)
      result.push((span + j / density) / (count - 3));
  }
  return result;
}
export function pocket(shell, line, lift) {
  return {
    band: 1.47,
    sampling: [4.7 / (shell[0].length - 3), 6.1 / (shell[0].length - 3), 4],
    u: [
      ...knots(shell.length, 4, 12, 3),
      ...knots(shell.length, 12, 18, 8),
      ...knots(shell.length, 18, 35, 13),
    ],
    v: [
      ...knots(shell[0].length, 0, 3, 22),
      ...knots(shell[0].length, 3, 8, 28),
      ...knots(shell[0].length, 8, 11, 16),
    ],
    shape(points, rows, cols) {
      for (let i = 1; i < rows - 1; i++)
        for (let j = 0; j < cols - 1; j++) {
          const k = 3 * (i * cols + j);
          const x = points[k],
            y = points[k + 1],
            z = points[k + 2];
          if (lift && Math.abs(x) < 12 && y > 12 && z < -8)
            points[k + 1] += lift(x, z);
          if (x > -16) continue;
          const t = (z - 3.9) * c + (y - 39.55) * s,
            h = (y - 39.55) * c - (z - 3.9) * s;

          if (j === 0) {
            points[k] = -shelf(t, h, -x, "rubber");
            wing(points, k, t, h, -x, "rubber");
            continue;
          }
          if (t <= -15.69 && x < -18) {
            const arc =
              ease((-t - 25) / 4) *
              ease((t + 34) / 1.7) *
              ease((-h - 3.8) / 1.44) *
              ease((h + 16) / 4.5);
            const floor = depth(t, h);
            const shoulder =
              ease((-t - 15.85) / 0.56) *
              ease((t + 30) / 5) *
              ease((h + 5.16) / 1.18) *
              ease((5.6 - h) / 4.8);
            const recess =
              ease((-t - 15.7) / 0.75) *
              ease((t + 30) / 4) *
              ease((floor - 0.07) / 0.9);
            const W = -wells(t, h, x + 1.81 * shoulder) - 1.25 * recess;
            points[k] = mix(
              x,
              -shelf(
                t,
                h,
                mix(
                  W,
                  -sideTarget(t, h) - 1.23 * ease((floor - 0.22) / 0.84),
                  arc
                ),
                "rubber"
              ),
              ease((-x - 18) / 6)
            );
          }
          cover(points, k, t, h, -x);
          wing(points, k, t, h, -x, "rubber");
          flutePoles(points, k);
        }
    },
  };
}
export function indicator(surface) {
  const strip = [];
  const r = radius - 0.24;
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48 - 0.5) * Math.PI,
      h = centre + r * Math.sin(a),
      right = end + r * Math.cos(a);
    strip.push(
      Array.from({ length: 29 }, (_, j) => {
        const t = mix(2.08, right, j / 28);
        const roll = Math.min(j, i, 48 - i, 28 - j) === 0 ? 0.065 : 0;
        return local(t, h, -face(t, h) + roll);
      })
    );
  }
  surface("indicator", strip, 96, 64, -1);
  const join = Array.from({ length: 14 }, (_, i) => {
    const h = 4.71 + (i * 1.995) / 13;
    return [
      [-16.37, 27.69],
      [-16.21, 28.06],
      [-16.15, 28.122],
      [-15.8, 28.123],
      [-15.7, 28.11],
      [-15.68, 27.4],
    ].map(([t, w]) => local(t, h, -w - 0.065 * ease((6.6 - h) / 1.32)));
  });
  surface("seal", join, 18, 15, -1);
  const stop = Array.from({ length: 32 }, (_, i) => {
    const h = mix(-5.1, 4.8, i / 31);
    return [
      [-16.48, -1.1],
      [-16.4, -0.39],
      [-16.35, -0.05],
      [-16.12, 0.01],
      [-15.57, -0.06],
      [-15.48, -1.6],
    ].map(([t, o]) => local(t, h, -span(t, h) - o));
  });
  surface("seal", stop, 64, 16, -1);
  const pts = [];
  for (let i = 0; i < 122; i++)
    pts.push([mix(-15.98, end, i / 122), -Math.PI / 2]);
  for (let i = 0; i < 80; i++) pts.push([end, (i / 80 - 0.5) * Math.PI]);
  for (let i = 0; i <= 122; i++)
    pts.push([mix(end, -15.76, i / 122), Math.PI / 2]);
  function frame(material, profile, rows) {
    surface(
      material,
      pts.map(([u, a]) =>
        profile.map(([d, o]) => {
          const t = u + (radius + d) * Math.cos(a),
            h = centre + (radius + d) * Math.sin(a);
          const edge = mix(rim(t, h), plane(t, h), reach(t, h));
          const apron = ease((-h - 4.12) / 0.94) * ease((5 - t) / 4);
          const runout =
            ease((t + 2) / 5.8) * (0.16 + 0.65 * ease((d + 0.06) / 0.38));
          return local(t, h, -mix(edge, -sideTarget(t, h), apron) - o + runout);
        })
      ),
      630,
      rows,
      -1
    );
  }
  frame(
    "seal",
    [
      [-0.5, -0.66],
      [-0.245, -0.3],
      [-0.22, -0.22],
      [0.13, -0.22],
      [0.32, -0.59],
    ],
    9
  );
}
export function led(t, h, d) {
  const v = h + centre;
  return local(t, v, -face(t, v) - d);
}
