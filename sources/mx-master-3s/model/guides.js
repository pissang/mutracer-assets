// Bicubic width guide in the wheel frame. Each row runs nose to thumb.
// Rows from the key down to the undercut share the same stations.
function bezier(a, b, c, d, t) {
  const v = 1 - t;
  return v * v * (v * a + 3 * t * b) + t * t * (3 * v * c + t * d);
}
export function fair(t, h) {
  const u = (t + 56) / 24;
  return bezier(
    bezier(25.4, 25.7, 26.3, 28.1, u),
    bezier(22.8, 23.4, 26.7, 29.3, u),
    bezier(19.3, 22.1, 26.6, 28.7, u),
    bezier(16.4, 19.9, 22.8, 26.8, u),
    -h / 24
  );
}
