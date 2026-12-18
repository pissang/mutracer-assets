import { ease } from "./frame.js";
import { floorHeight as floor } from "./underbody.js";
// Integral of smoothstep. Height and its first two derivatives are
// continuous when the roll reaches the feet.
function ramp(distance, span) {
  const t = distance / span + 0.5;
  return t <= 0 ? 0 : t >= 1 ? distance : span * t ** 3 * (1 - 0.5 * t);
}
// One transverse arch between each rail and the central frame. Two
// asymmetric longitudinal sections describe the tail and thumb return.
function ordinate(x, y, z) {
  const thumb = x < 0;
  const u = Math.abs(x);
  // Cylindrical rear return. No bow across the landing.
  const end = 44.4 - 0.009 * ramp(u - 6, 12) ** 2;
  const d = ramp(z + 0.6 * (y - floor) - end, 6);
  const edge = ramp(u - (thumb ? 41 : 27.1), 4);
  const reach = ease((u - 12) / 13);
  const toe = thumb ? 5 + 0.34 * (u - 24) : 8;
  const bend = ramp(-z - toe, 18);
  return (
    floor +
    0.024 * d * d +
    0.028 * edge * edge +
    reach * (thumb ? 0.018 : 0.006) * bend * bend
  );
}
export function sole(p, R, C, id) {
  if (id === 3) return;
  const src = p.slice();
  for (let i = 0; i < R; i++)
    for (let j = 2; j < C - 2; j++) {
      const k = (i * C + j) * 3;
      const m = i === 1 ? k - C * 3 : i === R - 2 ? k + C * 3 : k;
      const at = (t) => {
        const a = (r) => src[m + r] + t * (src[k + r] - src[m + r]);
        const x = a(0),
          y = a(1),
          z = a(2);
        const limit = ease((z - 0.65 * y + 29) / 26);
        const dy = limit * (ordinate(x, y, z) - y);
        return [dy, -0.6 * dy * ease((z - 24) / 18)];
      };
      const e = 1e-4;
      const w = ease((j - 1) / 64);
      const delta = at(0);
      if (m !== k) {
        const a = at(e),
          b = at(-e);
        for (let c = 0; c < 2; c++) delta[c] += (a[c] - b[c]) / (2 * e);
      }
      p[k + 1] += w * delta[0];
      p[k + 2] += w * delta[1];
    }
}
