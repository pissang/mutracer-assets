// Sections on a 45 degree plane turn up into the connector wall and
// back under the bridge. Both return radii are defined in this section.
const blend = (a, b, k) => {
  const h = Math.max(0, k - Math.abs(a - b));
  return Math.max(a, b) + (h * h * h) / (6 * k * k);
};
const wall = 48.65;
const roof = 8.85;
export function socket(p, R, C) {
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < C; j++) {
      const k = 3 * (i * C + j);
      const x = p[k],
        y = p[k + 1],
        z = p[k + 2];
      const a = y - z;
      const lift = -blend(z + wall, y - roof, 2.6);
      const edge = 7.98 - Math.abs(x);
      const side = edge - 0.006 * (a - 53) ** 2;
      const height = -blend(-lift, -side * 2.4, 4.1);
      const d = blend(0, height, 1.72);
      p[k + 1] += d;
      p[k + 2] += d;
    }
  }
}
export const port = (x, h, depth) => [x, 4.15 + h, -wall - depth];
export const screwSeat = roof;
