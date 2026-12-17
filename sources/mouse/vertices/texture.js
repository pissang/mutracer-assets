export function texture() {
  const { min, max, cos, PI, hypot } = Math;
  const sat = (x) => max(0, min(1, x));
  const n = 1024,
    pixels = new Uint8Array(n * n * 4),
    colors = pixels.slice();
  const height = (z, y) => {
    const edge = min(
      y + 18,
      34 + 0.36 * z - y,
      z + 22 - 0.041 * max(0, y - 21) ** 2 - 0.024 * max(0, 21 - y) ** 2
    );
    const mask =
      sat((edge - 0.4) * 0.62) * sat((56 - z) * 0.06) * sat((40 - y) * 0.13);
    const t = (y - 0.31 * z + 0.004 * z * z) / (6.5 + 0.042 * z);
    const q = t - Math.floor(t);
    return (
      mask * 1.35 * q * (1 - q) ** 2 -
      0.25 * max(0, 1 - Math.abs(edge) * 1.32) * sat((29 - z) / 20)
    );
  };
  let seed = 1;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const z = (i * 130) / n - 65,
        y = (j * 200) / n - 20;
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
      const joint =
        sat(1 - Math.abs(y - (-9 + 0.044 * max(0, z - 32) ** 2)) * 2.4) *
        sat((z - 15) * 0.15);
      const c = 255 - 148 * joint - 120 * sat(-a * 6) - 36 * sat(a * 5);
      colors.set([max(0, c), max(0, c), max(0, c), 255], off);
    }
  return { n, pixels, colors };
}
