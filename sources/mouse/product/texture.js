export function texture() {
  const { min, max, hypot } = Math;
  const sat = (x) => max(0, min(1, x));
  const n = 1536,
    pixels = new Uint8Array(n * n * 4),
    colors = pixels.slice();
  const height = (z, y) => {
    const edge = min(
      y + 23,
      35.7 + 0.347 * z - y + 0.058 * max(z - 10, 0) ** 2,
      z +
        22 -
        0.071 * max(0, y - 21) ** 2 * sat(1 - z / 22) -
        0.018 * max(0, 21 - y) ** 2
    );
    const mask = sat((edge - 0.4) * 0.62) * sat((41 + 0.72 * z - y) / 23);
    // Fit the groove phase in surface coordinates. Ease the spacing
    // toward the thumb shelf, outside the sampled fan.
    const u = (z - 25) / 25;
    const v = (y - 23 + 0.012 * min(0, y + 3) ** 2) / 25;
    const t =
      0.7057 +
      v * (4.6799 + v * (-0.805 + 0.2185 * v)) +
      u *
        (-1.5097 -
          0.4551 * v +
          0.0803 * v * v +
          u * (-0.2506 - 0.1252 * v + 0.007 * u));
    const q = t - Math.floor(t);
    return (
      mask * 0.012 * q * (1 - q ** 25) -
      0.32 *
        max(0, 1 - Math.abs(edge) * 2.54) *
        sat((9 - z) / 10) *
        sat((y + 5) / 8)
    );
  };
  let seed = 1;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const z = (i * 140) / n - 65,
        y = (j * 130) / n - 20;
      const a = height(z, y),
        dx = (height(z + 0.1, y) - a) * 10,
        dy = (height(z, y + 0.1) - a) * 10;
      const k = 127 / hypot(1, dx, dy);
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = (seed >>> 27) - 16;
      const off = (j * n + i) * 4;
      pixels.set(
        [
          min(255, max(0, 128 - k * dx + noise * 0.48)),
          min(255, max(0, 128 - k * dy + (((seed >>> 20) & 31) - 16) * 0.48)),
          128 + k,
          255,
        ],
        off
      );
      const v = max(
        0,
        min(255, 164 - 95 * sat(-a * 6) - 127 * sat(a * 61) + noise * 0.29)
      );
      colors.set([v, v, v, 255], off);
    }
  return { n, pixels, colors };
}
