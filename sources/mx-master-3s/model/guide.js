// Sections in the axle frame, in mm. Each section is used on both sides of
// the seam. Width is measured toward the outside of the thumb rest.
import { ease, mix } from "./frame.js";
export const width = (t) =>
  29.56 + 0.016 * (t + 16) - 0.006 * Math.max(0, t - 4) ** 2;
export function flare(h) {
  const z = Math.max(0, -h - 11.3);
  return z * z * (0.034 + 0.00082 * z);
}
export function depth(t, h) {
  return Math.hypot(Math.min(0, t + 26), Math.max(0, h + 11.27)) - 6.15;
}
export function land(t, h) {
  const d = depth(t, h),
    turn = ease((-t - 25) / 5);
  const flat = width(t) - 0.028 * d - 0.47 * ease((d + 4.25) / 4.25);
  const shoulder =
    width(t) - 0.028 * d - 0.465 * ease((d + 2.64) / 2.72) + flare(h);
  return mix(flat, shoulder, turn);
}
export function front(t, h) {
  const d = depth(t, h);
  return width(t) - 0.465 + flare(h) - 0.13 * d - 0.047 * d * d;
}
export function chassisSection(t, h, edge, old) {
  const [y, w] = edge(t),
    H = y - 0.725,
    u = Math.max(0, Math.min(1, (h + 5.12) / (H + 5.12)));
  const lower = width(t) - 0.44,
    upper = w - 0.17;
  const wall = mix(lower, upper, u) - 0.18 * u * (1 - u);
  const d = depth(t, h),
    radial = front(t, h);
  const top = ease((h + 5.15) / 5);
  const outward = mix(radial, wall, 1 - (1 - top) * (1 - ease((t + 30) / 4)));
  const blend =
    ease((t + 40) / 6) *
    ease((h + 21) / 8) *
    mix(ease((5.7 - d) / 4), 1, ease((t + 36) / 6));
  return mix(old, outward, blend);
}

// Intermediate stations on the gray return. Leave the seam toward the
// underside of the primary key, then round into the side of the base.
export function returnGuides(rim, local) {
  const sections = [
    [
      [-24.8, -4.04],
      [-28.9, -3.55],
      [-33.3, -3.95],
    ],
    [
      [-28.24, -4.7],
      [-30.56, -4.6],
      [-33.1, -5.38],
    ],
    [
      [-30.88, -5.39],
      [-32.34, -6.28],
      [-33.36, -7.74],
    ],
    [
      [-32.94, -8.63],
      [-33.31, -9.84],
      [-33.41, -11.12],
    ],
    [
      [-32.69, -12.84],
      [-32.85, -14.28],
      [-32.81, -15.96],
    ],
    [
      [-32.12, -17.95],
      [-31.89, -19.62],
      [-31.42, -21.31],
    ],
  ];
  for (const [i, stations] of sections.entries()) {
    const row = rim[i + 16];
    for (let k = 0; k < 3; k++) {
      const [t, h] = stations[k];
      row[k + 1] = local(t, h, row[k + 1][0]);
    }
    for (let k = 4; k < 8; k++) {
      const a = (k - 3) / 5;
      row[k] = row[3].map((v, j) => mix(v, row[8][j], a));
    }
  }
}

// Side section from the turn down to the thumb shelf. Use it for both
// boundary rows and the recessed strip between them.
export function shelf(t, h, w, part) {
  const z = Math.max(-h - 11.3, 0);
  const weight =
    ease((z + 0.75) / 3.15) * ease((16.8 - z) / 4.8) * ease((-t - 21) / 9);
  if (!weight) return w;
  const edge = -32.19 + 0.021 * z * z - 0.00032 * z * z * z;
  const x = t - edge;
  const crown = width(t) - 0.452 + flare(h);
  if (part === "seam") return mix(w, crown - 0.047, weight);
  if (part === "rubber") {
    const breadth = ease(x / 3.58);
    const land = crown + (0.52 - 0.27 * ease((z - 3) / 5)) * breadth;
    return mix(w, land, weight * ease((t + 34) / 1.7));
  }
  const dist = Math.max(0, -x);
  const out = crown - 0.21 * dist - 0.13 * dist * dist;
  return mix(w, out, weight * ease((3.7 - dist) / 2.4));
}
