import { smooth, mix } from "./frame.js";
export const keyColumns = 144;
export const keyEdge = (z) => 25.55 + 0.021 * (z + 11.22);
export function sideHeight(z) {
  const d = z + 51.06;
  return 12.6 + d * (0.531 - 0.00315 * d);
}

// Each row is a control section, not a profile for the loft to pass through.
// z at centre and side, inner and outer heights, signed camber, width, drop.
const left = [
  [-60.53, -60.08, 13.2, 13.89, -0.24, 20.2, 2.07],
  [-58.0, -57.95, 14.7, 16.6, -0.42, 25.44, 2.18],
  [-44.0, -43.02, 22.65, 27.26, -0.22, 26.53, 3.32],
  [-27.5, -23.12, 32.1, 37.85, 0.82, 27.47, 2.54],
  [-18.32, -13.73, 37.22, 41.1, 0.9, 28.11, 1.63],
];
const right = [
  [-60.42, -51.06, 13.2, 12.6, 0.03],
  [-45.8, -37.23, 21.95, 20.12, 0.23],
  [-30.95, -23.4, 30.22, 25.95, 0.8],
  [-16.13, -9.54, 37.46, 29.43, 1.3],
];

// The centre split and side return have their own short transverse spans.
// Only the wide interval between them carries the finger contact face.
function sections(side, stations) {
  return stations.map(
    ([z0, z1, a, b, h, w = keyEdge(z1) - 0.07, drop = 0.82], i) => {
      const L = side < 0,
        front = i === 0,
        end = i === stations.length - 1;
      const r = L ? 1 : 0.52;
      const shoulder = w - r;
      const contact = (x) => {
        const t = (x - 0.335) / (shoulder - 0.335);
        const y = mix(a, b, t) + 4 * h * t * (1 - t);
        const bow = L
          ? front
            ? -2.11
            : end
            ? -0.27
            : -0.68
          : front
          ? -1.63
          : -0.86;
        const z = mix(z0, z1, t) + 4 * bow * t * (1 - t);
        return [side * x, y, z];
      };
      const xs = [
        0.31,
        0.35,
        1.12,
        ...[0.19, 0.38, 0.57, 0.735, 0.855, 0.95, 1].map((t) =>
          mix(0.335, shoulder, t)
        ),
      ];
      const row = xs.map(contact);
      row[0][1] -= 0.16;
      row[1][1] -= 0.02;
      const overhang = L && end ? 0.345 : 0;
      // Keep the vertical return in the tangent plane of the side rail.
      const slope =
        L && front ? (stations[1][1] - z1) / (stations[1][5] - w) : 0;
      const offset = front ? (L ? slope * r : 0.85) : 0;
      for (let j = 0; j < xs.length; j++)
        row[j][2] -= offset * ((xs[j] - 0.335) / (shoulder - 0.335)) ** 3;
      for (const [inset, down, t] of [
        [0.48, 0, 0.38],
        [0.12, 0.16, 0.68],
        [0.02, 0.52, 0.88],
        [0, 0.95, 0.97],
        [0, drop / r - 0.2, 1],
        [0.035, drop / r, 1],
      ]) {
        row.push([
          side * (w - r * inset),
          b - r * down,
          z1 - offset * (L ? inset : 1 - t) + overhang * r * down,
        ]);
      }
      return row;
    }
  );
}
export function leftSections() {
  return sections(-1, left);
}
export function primary(surface) {
  return [
    loft(surface, leftSections(), -1),
    loft(surface, sections(1, right), 1),
  ];
}
// The lower edge follows a cubic guide into the side tangent plane.
// Keep the last two tangents slightly apart so the corner cell has area.
function landing(front, leading, side) {
  const rail = front.map(([x, , z], j) => [
    x - side * smooth((j - 7) / 8) * 0.57,
    11.31 + 0.012 * x,
    z - 0.27,
  ]);
  if (side > 0) return rail;

  const start = 6;
  const a = rail[start],
    p = front.at(-1),
    d = leading.at(-1);
  const onSide = (inset, y) => [p[0] + inset, y, p[2] + (inset * d[2]) / d[0]];
  const b = onSide(3.52, 11.11),
    c = onSide(2.63, 11.09),
    end = onSide(1.15, 11.41);
  for (let j = start + 1; j < rail.length; j++) {
    const t = (j - start) / (rail.length - 1 - start),
      v = 1 - t;
    rail[j] = end.map(
      (q, k) =>
        v ** 3 * a[k] + 3 * t * v * v * b[k] + 3 * t * t * v * c[k] + t ** 3 * q
    );
  }
  return rail;
}
function loft(surface, rows, side) {
  const patch = (mat, rows, sign) =>
    surface(mat, rows, 160, 88, sign, 0, "crown");
  const crown = patch("key", rows, side);
  const edge = landing(rows[0], crown.leading, side);
  const extent = side < 0 ? 0.14 : 0.023;
  // The first handle row preserves the full leading derivative field.
  const nose = [
    [0, 0],
    [0.24, 0],
    [0.6, 0.13],
    [0.84, 0.39],
    [1, 1],
  ].map(([run, drop]) =>
    rows[0].map((point, j) =>
      point.map(
        (x, k) =>
          mix(x, edge[j][k], drop) + extent * (run - drop) * crown.leading[j][k]
      )
    )
  );
  const back = [0, 0.28, 0.68, 1].map((drop) =>
    rows.at(-1).map(([x, y, z], j) => {
      const f = 0.55 * smooth((j - 4) / 7);
      return [x - side * f * drop, y - (1 - f) * drop, z + 0.18 * drop];
    })
  );
  delete crown.leading;
  surface("key", nose, 15, keyColumns, -side, 0, "skinPoles");
  surface("key", back, 15, 96, side, 0, "skinPoles", null, true);
  // The underside follows the same stations, inset by a constant wall
  // thickness. No independent shaping of its contact face.
  const liner = rows.map((row) =>
    row.map(([x, y, z], j) => {
      const turn = smooth((j - 9) / 6);
      return [x - side * 0.36 * turn, y - 0.35 * (1 - turn), z + 0.13];
    })
  );
  patch("seal", liner, side);
  return crown;
}
