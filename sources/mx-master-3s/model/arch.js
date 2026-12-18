import { ease } from "./frame.js";
import { end, centre, radius, span } from "./fair.js";
export function pos(x, r) {
  if (x <= -r) return 0;
  if (x >= r) return x;
  const u = (x + r) / (2 * r);
  return r * u * u * u * (2 - u);
}
const distance = (t, h) => Math.hypot(pos(t - end, 1), h - centre) - radius;
export const reach = (t, h) => {
  const r = Math.max(1, radius + distance(t, h));
  return ease((t + 6) / 14) * ease(1 + (h - centre) / r);
};
export const plane = (t, h) => span(t, h) - 0.48 - 0.016 * pos(t - 9, 3) ** 2;
export const face = (t, h) =>
  span(t, h) - 0.31 - 0.32 * ease((h + 4.85) / 6) - 0.018 * pos(t - 9, 3) ** 2;
export function turn(t, w, h) {
  const d = distance(t, h);
  if (t <= -6 || d > 6) return [w, h];
  // One Bezier section runs around the entire return. Its three final
  // control heights meet the parent at zero offset, slope and curvature.
  const u=Math.max(0,Math.min(1,(d+1)/6)),v=1-u
  const lip=v**3*(-.62*v**3-6*.62*u*v*v+15*.07*u*u*v+20*.52*u**3)
  return [w+lip*reach(t,h),h]
}
