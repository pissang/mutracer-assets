// Upper edge of the graphite base from the tip to the thumb rest.
// The lower stations are distributed over the whole width of the curved front.
const stations = [
  // x, y, z of the upper control rail
  [-17.7, 11.15, -60.18],
  [-19.8, 11.48, -59.72],
  [-22.3, 12.1, -58.78],
  [-24.1, 13.16, -57.2],
  [-25.22, 14.32, -55.45],
  [-25.67, 15.47, -53.65],
  [-25.8, 16.74, -51.72],
  [-25.85, 18.17, -49.45],
  [-25.92, 19.78, -46.8],
  [-26.03, 21.55, -43.85],
  [-26.17, 23.39, -40.72],
  [-26.35, 25.1, -37.58],
  [-26.58, 26.69, -34.55],
  [-26.84, 28.12, -31.6],
  [-27.17, 29.43, -28.9],
  [-27.45, 29.57, -26.52],
  [-27.8, 28.84, -24.87],
  [-28.23, 25.68, -24.27],
  [-28.79, 21.95, -24.33],
  [-29.52, 17.5, -22.85],
  [-30.65, 13.18, -20.2],
  [-33.42, 9.05, -17.6],
  [-37.0, 6.37, -15.15],
  [-40.54, 5.05, -13.23],
];
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const sat = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
function section(edge, old, i) {
  const f = smooth((i - 3) / 11);
  const foot = old[5];
  const row = [
    edge,
    mix(edge, foot, 0.19),
    mix(edge, foot, 0.53),
    mix(edge, foot, 0.82),
    mix(edge, foot, 0.962),
    foot,
    old[6],
    old[7],
    old[8],
  ];
  for (let j = 1; j < 5; j++) {
    const w = [0, 0.55, 0.94, 0.65, 0.23][j];
    row[j][0] -= w * (0.21 + 1.6 * f);
    row[j][2] -= w * (0.02 - 0.1 * f);
    row[j][1] -= w * 0.08;
  }
  row[4] = mix(row[4], old[4], 0.14);

  return row;
}
export function chassis(shell, bands) {
  const [side, , , front] = bands;
  const original = shell.map((r) => r.map((p) => [...p]));
  for (const [i, [x, y, z]] of stations.entries()) {
    const back = 1.17 * (1 - smooth((i - 2) / 4));
    const row = shell[i],
      pin = [
        x + [0, 0.18, 0.67, 1.12, 1.04, 0.63, 0][Math.min(i, 6)],
        y - 0.51 * (1 - smooth((i - 2) / 4)),
        z + back,
      ];
    const end = row[6];
    row[0] = pin;
    if (i < 6)
      for (let j = 1; j < 6; j++) {
        const q = mix(pin, end, [0, 0.12, 0.25, 0.45, 0.65, 0.84][j]);
        q[0] +=
          [0, 0.1, 0.27, 0.49, 0.58, 0.42][j] +
          [0, 0.32, 0.65, 1.05, 1.38, 1.14][j] * smooth(i / 2);
        row[j] = q;
      }
    const rim = side.rim[i],
      base = side.base[i];
    const h = 0.085 + 0.2 * smooth((i - 15) / 5);
    const upper = [pin[0] + 0.018, pin[1] - h, pin[2] - 0.005];
    const t = smooth((i - 19) / 5);
    const lower = section(upper, base, i);
    for (let j = 0; j < 9; j++) {
      const p = mix(pin, upper, j / 8);
      p[0] += 0.006 * Math.sin((j * Math.PI) / 8);
      rim[j] = mix(p, rim[j], t);
      base[j] = mix(lower[j], base[j], t);
    }
    rim[0] = row[0];
    base[0] = rim[8];
  }
  // Round the return across the USB end, sharing the boundary of the side loft.
  for (let i = 15; i >= 8; i--) {
    const t = (15 - i) / 7;
    const x = [-17.7, -15.6, -13.1, -10.5, -7.8, -5, -2.1, 0.6][15 - i];
    const pin = [
      x,
      11.15 - 0.55 * Math.sin(t * 2.3) - 0.51 * (1 - smooth(t)),
      -60.18 - 0.72 * Math.sin(t * 3.8) + 0.52 * t + 1.17 * (1 - smooth(t)),
    ];
    const r = front.rim[i],
      b = front.base[i];
    const lower = section([x + 0.018, pin[1] - 0.085, pin[2] - 0.005], b, 0);
    for (let j = 0; j < 9; j++) {
      b[j] = mix(lower[j], b[j], smooth(t));
      r[j] = mix(mix(pin, lower[0], j / 8), r[j], smooth(t));
    }
    shell[0][15 - i] = r[0];
  }
  front.rim[15] = side.rim[0];
  front.base[15] = side.base[0];
  return original;
}
