// On regular quads the subdivision limit is a bicubic B-spline.
// Invert its monotone longitude and then the upper arc of the cross-section.
function blend(a, b, c, d, t) {
  const q = 1 - t;
  return (
    (q * q * q * a +
      (4 - 6 * t * t + 3 * t * t * t) * b +
      (4 - 6 * q * q + 3 * q * q * q) * c +
      t * t * t * d) /
    6
  );
}
function solve(target, start, end, coordinate) {
  for (let i = 0; i < 19; i++) {
    const mid = (start + end) / 2;
    if (coordinate(mid) < target) start = mid;
    else end = mid;
  }
  return (start + end) / 2;
}
function spline(t, read) {
  const j = Math.floor(t);
  return blend(read(j - 1), read(j), read(j + 1), read(j + 2), t - j);
}
export function crown(rings) {
  return (x, z) => {
    const u = solve(z, 2, rings.length - 3, (t) =>
      spline(t, (i) => rings[i][0])
    );
    const at = (j, k) => spline(u, (i) => rings[i][1][j][k]);
    const v = solve(-x, 9, 16.18, (t) => -spline(t, (j) => at(j, 0)));
    return spline(v, (j) => at(j, 1));
  };
}
