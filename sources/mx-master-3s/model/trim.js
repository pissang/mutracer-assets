export function loop(width, start, end, r, skew = 0, n = 5, steps = 1) {
  const pts = [];
  for (let j = 0; j < 4; j++) {
    for (let a = 0; a <= n; a++) {
      const q = ((j + a / n) * Math.PI) / 2;
      const x =
        (j === 0 || j === 3 ? 1 : -1) * (width / 2 - r) + r * Math.cos(q);
      const z = (j < 2 ? end - r : start + r) + r * Math.sin(q);
      pts.push([x, z + skew * x]);
    }
  }
  if (steps === 1) return pts;
  return pts.flatMap(([x, z], j) => {
    const [X, Z] = pts[(j + 1) % pts.length];
    const m = (j + 1) % (n + 1) ? 1 : steps;
    return Array.from({ length: m }, (_, k) => [
      x + ((X - x) * k) / m,
      z + ((Z - z) * k) / m,
    ]);
  });
}
// Sample the visible surface in millimetres, including at a trimmed edge.
export function height({ p, i }, x, z) {
  let y = -Infinity;
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 3,
      b = i[k + 1] * 3,
      d = i[k + 2] * 3;
    if (
      z < Math.min(p[a + 2], p[b + 2], p[d + 2]) ||
      z > Math.max(p[a + 2], p[b + 2], p[d + 2])
    )
      continue;
    const X = x - p[a],
      Z = z - p[a + 2],
      B = p[b] - p[a],
      C = p[b + 2] - p[a + 2],
      D = p[d] - p[a],
      E = p[d + 2] - p[a + 2];
    const u = (X * E - Z * D) / (B * E - C * D),
      v = (Z * B - X * C) / (B * E - C * D);
    if (u >= 0 && v >= 0 && u + v <= 1)
      y = Math.max(y, (1 - u - v) * p[a + 1] + u * p[b + 1] + v * p[d + 1]);
  }
  return y;
}
