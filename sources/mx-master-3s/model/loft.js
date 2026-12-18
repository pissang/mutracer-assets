import { ease, mix, c, s } from "./frame.js";
import { span, centre, end, radius } from "./fair.js";
import { turn, pos } from "./arch.js";
export const retreat = (t) => 0.034 * pos(t - 11.25, 3.5) ** 2;
// The wall, bezels and button seats all use this guide.
export function rim(t, h) {
  const top = span(t, h) + 0.13 - retreat(t);
  const wall =
    29.56 +
    0.016 * (t + 16) -
    0.028 * (h + 5.12) -
    0.014 * pos(t - 5.3, 4) ** 2;
  const d = Math.hypot(Math.max(0, t - end), h - centre) - radius;
  const side = mix(wall, top, ease((h + 6.5) / 9));
  const lip = 0.47 * (1 - ease(d / 4.25));
  return side - lip * ease((3 - h) / 5);
}
// A family of swept shoulder sections, extended through the wheel aperture.
export function cover(p, k, t, h, w) {
  const q = w - 29 - h;
  const a =
    mix(ease((t + 16.18) / 0.49), ease((t + 24) / 6), ease((h - 3) / 2.2)) *
    ease((20 - t) / 14) *
    ease((32 - p[k + 2]) / 6) *
    ease((w - 16) / 10) *
    ease((q + 23) / 12);
  if ((!a && t <= 2) || q > 29) return false;
  const u = t + 16;
  const H =
    7.19 +
    0.044 * u +
    0.278 * ease(u / 15) -
    0.0017 * u * u -
    0.000168 * pos(t + 6, 3) ** 3;
  const m = 0.031 + 0.11 * ease(u / 19);
  const X = span(t, 4.76) + 0.13 - m * (H - 4.76) - retreat(t);
  const Q = X - H - 29;
  const slope = 0.009 + 0.024 * ease(u / 18);
  const r = 1.03 + 0.58 * ease(u / 21) + 0.022 * pos(t - 4, 4) ** 2;
  const b = q - Q;
  const W = X - pos(-b, r) / (1 + slope) + (m * pos(b, r)) / (1 + m);
  const Y = W - q - 29;
  const blend = ease((Y + 3) / 7.75);
  const side = rim(t, h);
  const taper = ease((29 - q) / 12);
  const f = a * taper;
  const [x, y] = turn(
    t,
    mix(-p[k], mix(side, W, blend), f),
    mix(h, Y, f * blend)
  );
  p[k] = -x;
  p[k + 1] += c * (y - h);
  p[k + 2] -= s * (y - h);
}
