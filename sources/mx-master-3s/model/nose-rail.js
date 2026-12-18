// One quadratic plan curve under the key, with a constant narrow flange.
export function offset(x) {
  return 0.145 * x + 0.0068 * x * x;
}
import { ease } from "./frame.js";
function railZ(x) {
  return -57.92 + offset(x) - 0.65 * ease(-x / 15);
}
export function frontDeck(shell) {
  // Sections follow one continuous plan curve. Preserve the two side rails.
  for (let i = 1; i < 7; i++) {
    const row = shell[i];
    const blend = 1 - ease((i - 2) / 5);
    const d = [0, 0.42, 1.26, 2.13, 3.02, 4, 5.25][i];
    for (let j = 1; j < 13; j++) {
      const t = j / 13;
      const w = blend * ease(j / 3) * ease((13 - j) / 3);
      const x = row[0][0] + (row[13][0] - row[0][0]) * t;
      const q = [
        x,
        10.95 + 0.012 * x + d * (1 - 0.52 * ease((x - 5) / 16)),
        railZ(x) + 0.24 * d * d,
      ];
      row[j] = row[j].map((v, k) => v + w * (q[k] - v));
    }
  }
}
export function noseRail(shell, bands) {
  const right = bands[2],
    front = bands[3];
  for (let i = 0; i < front.rim.length; i++) {
    const row = front.rim[i],
      x = row[0][0];
    const Z = railZ(x);
    const Y = 10.95 + 0.012 * x;
    row[0] = [x, Y, Z];
    row[8] = [x, Y - 0.46, Z + 0.23];
    shell[0][15 - i] = row[0];
    front.base[i][0] = row[8];
  }
  bands[0].base[0][0] = front.rim.at(-1)[8];
  const top = front.rim[0][0],
    lower = front.rim[0][8];
  const x = front.rim[1][0][0],
    h = x - top[0],
    g = offset(top[0] + 0.5) - offset(top[0] - 0.5);
  front.rim[1][0] = shell[0][14] = [x, top[1] + 0.127, top[2] + g * h - 0.075];
  front.rim[1][8] = front.base[1][0] = [
    x,
    lower[1] + 0.012 * h,
    lower[2] + g * h,
  ];
  right.rim.at(-1)[0] = front.rim[0][0];
  right.rim.at(-1)[8] = right.base.at(-1)[0] = front.rim[0][8];
}
