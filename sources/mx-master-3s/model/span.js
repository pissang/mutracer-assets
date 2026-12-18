import { ease } from "./frame.js";
// Project each design section onto the diagonal plane normal to the
// front/side roll. Each row is a 6 mm station along z - 0.65 y.
// Columns follow y - x, also in 6 mm steps from 4 mm.
import { guides } from "./stations.js";
export function station(p, start, C, u, lower, cubic) {
  const width = ease((u - 1.2) / 3.7) * ease((24 - u) / 3);
  if (!width) return;
  for (let j = 0; j < C; j++) {
    const k = start + j * 3;
    const x = p[k],
      y = p[k + 1],
      z = p[k + 2],
      a = z - 0.65 * y,
      b = y - x;
    const f =
      width *
      ease((a + 74) / 12) *
      ease((1 - a) / 12) *
      ease((b - 12.1) / 4.8) *
      (lower ? ease((C - 2 - j) / 3) : 1) *
      ease((54 - b) / 11) *
      ease((22 - y) / 8);
    if (!f) continue;
    const h = cubic(
      guides.map((row) => cubic(row, (b - 4) / 6)),
      (a + 72) / 6
    );
    const d = f * (h - y);
    p[k] += d;
    p[k + 1] += d;
    p[k + 2] += 0.65 * d;
  }
}
