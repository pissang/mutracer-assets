import { c, s, ease } from "./frame.js";
// (front station, q, drift, depth) in mm, from the key ledge to the foot.
// All guides are defined in the same oblique frame as the master sections.
export const guides = [
  [-29.2, 15.5, 0.028, 0.098],
  [-28.4, 21.6, 0.016, 0.096],
  [-27.6, 27.4, -0.004, 0.093],
  [-26.8, 33.0, -0.014, 0.098],
  [-25.6, 38.7, -0.009, 0.093],
  [-24.2, 44.5, 0.018, 0.087],
];
export function flutePoles(p, k) {
  const y = p[k + 1] - 39.55,
    z = p[k + 2] - 3.9;
  const t = c * z + s * y,
    q = s * z - c * y - p[k] - 29;
  if (t <= -29.2 || q < 12 || q > 49 || t >= 26 || p[k] > -24) return;
  for (const [front, level, slope, depth] of guides) {
    const d = t + 24;
    const h = q - level - d * (slope + 0.0014 * d);
    const u = h / 3.05;
    if (Math.abs(u) >= 1) continue;
    const end =
      ease((t - front) / 9) * ease((26 - t) / 16) * ease((30 - z) / 12);
    const relief = -depth * 0.8 * end * (1 - u * u) ** 3 * (1 - 0.32 * u);
    p[k] -= relief;
    p[k + 1] += c * relief;
    p[k + 2] -= s * relief;
  }
}
