import { offset } from "./nose-rail.js";
import { ease } from "./frame.js";
import { floorHeight as floor } from "./underbody.js";
// Use one section in oblique (x,y-z) coordinates on both sides of the
// patch boundary. Neither guide has an interior crest or a local dent.
function join(a, b, width) {
  const d = Math.abs(a - b),
    r = Math.max(0, 1 - d / width);
  return Math.max(a, b) + (width * r ** 3 * (2 - r)) / 4;
}
function height(x, v) {
  const d = Math.max(0, v + offset(x) - 38);
  const ramp = Math.max(0, x - 14);
  const side = ramp * (0.5 + 0.0115 * (v - 34) + 0.005 * ramp);
  return floor + join(0.0123 * d * d, side, 2.35);
}
export function fore(x, y, z) {
  const v = y - z;
  const w = ease((x + 16) / 8) * ease((v - 39) / 9) * ease((25 - x) / 6);
  return (height(x, v) - y) * w;
}

export function anchored(x, y, z, pole) {
  if (y - z <= 39 || pole[1] - pole[2] <= 39) return 0;
  const scale = (y - z - 39) / (pole[1] - pole[2] - 39);
  return fore(x, y, z) - fore(...pole) * scale ** 3;
}
