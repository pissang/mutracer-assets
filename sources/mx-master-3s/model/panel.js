import { floorHeight } from "./underbody.js";
import { fair } from "./guides.js";
import { pos as ramp } from "./arch.js";
import { ease, mix, c, s } from "./frame.js";
// Two longitudinal rails. The crown under the main key continues through
// the turn. The thumb seam is an interior cut line on the lower rail.
export function grayWidth(t, h, edge) {
  const [key, width] = edge(t);
  const H = key - 0.725;
  const d = ramp(-t - 32.12, 2.25);
  const v = ramp(-h - 9.8, 5);
  const foot =
    29.095 + 0.016 * (t + 16) - 0.4 * d + 0.57 * (1 - Math.exp(-d / 2));
  const scale = Math.max(4, H + 5.1);
  const u = ramp(h + 5.1, 2.5) / scale;
  const roll = foot - 0.014 * scale - width + 0.17;
  return foot - 0.014 * (h + 5.1) + 0.015 * v * v - roll * u * u;
}
function station(p, k) {
  const y = p[k + 1] - 39.55,
    z = p[k + 2] - 3.9;
  const t = c * z + s * y,
    w = -p[k],
    h = c * y - s * z;
  return [t, h, w];
}
export function casing(p, a, C, lower, edge) {
  for (let j = 0; j < C; j++) {
    const k = a + 3 * j;
    const [t, h, w] = station(p, k);
    if (t < -63 || t > -16 || h > 6 || h < -37 || w < 12) continue;
    const v =
      (j === 0 && !lower ? ease((-t - 20) / 5) * ease((-h - 3.7) / 1.3) : 1) *
      ease((t + 49) / 8) *
      ease((-t - 16) / 8) *
      ease((h + 24) / 8) *
      ease((w - 19) / 5);
    const crown = mix(w, grayWidth(t, h, edge), v);
    const [key, width] = edge(t);
    const H = key - 0.725;
    const reach = ease((t + 62) / 9) * ease((-t - 30) / 9);
    const rail =
      fair(t, h) + (width - 0.17 - fair(t, H)) * (1 - ease((H - h) / 14));
    const deck = lower
      ? ease(
          (p[k + 1] - floorHeight) /
            Math.min(6.5, 0.8 * (p[a + 1] - floorHeight))
        )
      : 1;
    p[k] = -mix(crown, rail, reach * deck);
  }
}
