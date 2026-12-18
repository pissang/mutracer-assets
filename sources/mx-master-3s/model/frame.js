// t runs along the axle. h runs up the face, perpendicular to t.
export const c = Math.cos(0.334),
  s = Math.sin(0.334);
export const sat = (t) => Math.min(1, Math.max(0, t));
export const smooth = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
export function local(t, h, x) {
  return [x, 39.55 + c * h + s * t, 3.9 + c * t - s * h];
}

export const ease = (x) =>
  x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 + x * (-15 + 6 * x));
export const mix = (a, b, u) => a + u * (b - a);
export const clearance = 0.725;
