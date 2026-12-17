// Millimetres. The switch surround and the thumb wheel share this local frame.
export const tilt = -0.334;
export const lean = 0.249;
const cos = Math.cos(tilt),
  sin = Math.sin(tilt);
export function across(y, z) {
  return cos * (y - 44) + sin * (z - 5.63);
}

// The slot has a round return behind the LED. Ahead of the barrel the
// lower rail turns down into the thumb recess.
export const bendRadius = 13,
  turn = 24.3;
function along(y, z) {
  return cos * (z - 5.63) - sin * (y - 44);
}
function entry(h, t) {
  return Math.hypot(Math.max(0, h + bendRadius), Math.min(0, t + turn));
}
export function seam(y, z) {
  const h = across(y, z),
    t = along(y, z);
  return (
    entry(h, t) - (bendRadius - 5.32) + 0.027 * Math.min(0, h + bendRadius) ** 2
  );
}

// Section dimensions in the slanted plane of the switch, in millimetres.
// From front to back: z, upper ledge, face, bottom of face, lower rim,
// distance under the rim, and depth of the side button land.
const sections = [
  [-26, 29, 26, 22.5, 21.3, 19.9, 18.55],
  [-22, 29.3, 26.2, 22.9, 22.7, 20.7, 18.85],
  [-18, 29.5, 26.35, 23.62, 23.15, 21.1, 19.25],
  [-14, 29.54, 26.65, 25.23, 25.53, 21.55, 19.5],
  [-10, 29.36, 27.18, 26.63, 27.31, 21.9, 19.68],
  [-6, 29.18, 27.84, 27.62, 28.4, 22.25, 19.86],
  [-2, 29.0, 27.93, 27.92, 28.8, 22.65, 20.1],
  [2, 28.7, 27.6, 27.79, 28.8, 23.25, 20.55],
  [6, 28.22, 27.06, 27.25, 28.4, 24.05, 21.35],
  [9, 28.02, 26.84, 26.66, 28.04, 24.95, 22.16],
  [12, 27.88, 26.86, 26.67, 27.88, 25.5, 22.92],
  [15, 27.85, 26.84, 26.66, 27.86, 25.72, 23.45],
  [18, 27.9, 26.74, 26.39, 27.51, 25.87, 23.79],
  [21, 28.65, 29.68, 28.33, 26.34, 24.7, 23.6],
  [24, 27.08, 27.24, 26.28, 25.08, 24.3, 23.3],
];
function measure(z) {
  const j = sections.findIndex((row) => row[0] >= z);
  if (j < 1) return sections[j === 0 ? 0 : sections.length - 1];
  const a = sections[j - 1],
    b = sections[j];
  return a.map((v, k) => v + ((b[k] - v) * (z - a[0])) / (b[0] - a[0]));
}
export function surround(z, arc) {
  if (z < -28 || z > 26) return;
  const [_, top, seat, base, lip, neck, land] = measure(z);
  const inset = Math.tan(lean);
  const toXY = ([d, h]) => [inset * h - d, 44 + (h - sin * (z - 5.63)) / cos];
  const original = arc.slice(29, 49).map(([x, y]) => {
    const h = across(y, z);
    return [-x + inset * h, h];
  });
  const H = original[0][1];
  const U = Math.max(0, z - 14);
  const edge = 5.47 - 0.25 * U - 0.064 * U * U;
  const ramp = Math.max(0, -z - 14);
  const lower = -5.42 - 0.039 * ramp * ramp + 0.04 * Math.max(0, z - 15) ** 2;
  const run = Math.min(1, Math.max(0, (z - 7) / 13));
  const A = seat + Math.min(0.12, Math.max(0, (base - seat) * 0.45));
  const crest = Math.max(0.3, Math.min(1, (z + 21) / 9, (20 - z) / 10));
  const topRow = [
    original[0],
    [top - 2.64, H - 0.71],
    [top - 1.01, H - 1.22],
    [top - 0.21, edge + 0.36 * (H - edge)],
    [top + 0.05, edge + 0.65],
    [top - 0.21, edge + 0.2],
    [A, edge - 0.27],
    [seat, edge * 0.75 + lower * 0.25],
    [seat, (edge + lower) / 2],
    [base, lower * 0.8 + edge * 0.2],
    [base, lower + 0.09],
    [lip - 0.31, lower - 0.55],
    [lip + 0.17 * crest, lower - 1.1],
    [lip - 0.82 + 0.43 * run, lower - 1.84],
    [neck - 0.38 + 0.4 * run, lower - 2.75],
    [land - 0.64, lower - 5.06],
    ...original.slice(16),
  ];
  // Use the nose section until the transition to the wheel opening
  const w = Math.min(1, Math.max(0, (z + 14) / 6));
  for (let k = 0; k <= 7; k++) {
    const lead =
      k === 7
        ? [28.18, 2.36]
        : k === 6
        ? [28.98, 4.15]
        : k === 5
        ? [29.33, 5.65]
        : original[k];
    const start = Math.min(1, Math.max(0, (z + 26) / 8));
    topRow[k] = topRow[k].map(
      (v, j) =>
        w * v + (1 - w) * (lead[j] * start + original[k][j] * (1 - start))
    );
  }
  const fade = Math.min(1, Math.max(0, (z + 17) / 8));
  topRow[8][0] += (1 - fade) * 0.2;
  const rear = Math.min(1, (27 - z) / 5.5);
  const weight = Math.min(1, (z + 27) / 10.5, rear);
  if (z >= 15) {
    const r = Math.min(1, (z - 15) / 6);
    const end = [
      [27.1, -3.92],
      [26.28, -5.34],
      [27.16, -6.81],
      [26.28, -7.55],
      [25.25, -10.24],
      [23.61, -14.68],
    ];
    for (let j = 0; j < 6; j++)
      topRow[j + 10] = topRow[j + 10].map((v, i) => v + (end[j][i] - v) * r);
  }
  if (z < -11) {
    const r = Math.min(1, (-11 - z) / 10);
    const entry = [
      [24.2, -2.68],
      [23.4, -3.98],
      [22.65, -5.04],
      [21.94, -6.21],
      [21.34, -7.13],
      [20.73, -7.88],
      [19.98, -8.94],
    ];
    for (let j = 0; j < 7; j++)
      topRow[j + 9] = topRow[j + 9].map((v, i) => v + (entry[j][i] - v) * r);
  }

  for (let k = 1; k <= 15; k++) {
    const f = k <= 7 ? rear : Math.max(0, weight);
    if (k === 14 || k === 15) {
      const t = k === 14 ? 0.21 : 0.58;
      const along = topRow[13][1] * (1 - t) + original[16][1] * t;
      topRow[k][1] = Math.max(topRow[k][1], along);
      if (k === 15)
        topRow[k][0] = Math.max(topRow[k][0], original[16][0] + 0.27);
    }
    const p = toXY(topRow[k]);
    arc[k + 29] = arc[k + 29].map((v, j) => v + (p[j] - v) * f);
  }
}
