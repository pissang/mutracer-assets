import {wheelSeat} from './relief.js'
import { buttons } from "./buttons.js";
import { indicator, led } from "./bezel.js";
export function controls(
  surface,
  at,
  port,
  patch = surface,
  open = false,
  line,
  empty = false
) {
  const PI = Math.PI,
    c = Math.cos(0.334),
    s = Math.sin(0.334);
  function pad(mapping, mat, t, h, L, H, r, base, D, round = 0.25) {
    const levels = [
      [0, -0.4],
      [0, D * 0.6],
      [round * 0.15, D * 0.95],
      [round, D],
      [round * 1.7, D],
      [round * 2, D],
      [round * 2, D],
    ];
    const net = levels.map(([off, height], k) => {
      const pts = [];
      for (let j = 0; j < 4; j++)
        for (let a = 0; a <= 5; a++) {
          const corner = r;
          const b = ((j + a / 5) * PI) / 2,
            R = Math.max(0.03, corner - off);
          const l =
            (j === 0 || j === 3 ? 1 : -1) * (L / 2 - corner) + R * Math.cos(b);
          const w = (j < 2 ? 1 : -1) * (H / 2 - corner) + R * Math.sin(b);
          const f = k === 6 ? 0.0003 : k === 5 ? 0.52 : 1;
          if (a === 0 && j > 0) {
            const [l0, w0] = pts.at(-1);
            for (let m = 1; m < 9; m++)
              pts.push([
                l0 + ((l * f - l0) * m) / 9,
                w0 + ((w * f - w0) * m) / 9,
              ]);
          }
          pts.push([l * f, w * f]);
        }
      const [l0, w0] = pts.at(-1);
      for (let m = 1; m <= 9; m++)
        pts.push([
          l0 + ((pts[0][0] - l0) * m) / 9,
          w0 + ((pts[0][1] - w0) * m) / 9,
        ]);
      return pts.map(([l, w]) => mapping(t + l, h + w, base + height));
    });
    (mapping === port ? patch : surface)(mat, net, 16, 130, -1);
  }
  // Port bezel follows the nose. A dark inset stands in for the interior.
  pad(port, "base", 0, 0, 11.5, 5.35, 2.62, 0, 0.23, 0.12);
  pad(port, "rim", 0, 0, 9.7, 3.9, 1.88, 0.2, 0.12, 0.08);
  pad(port, "seal", 0, 0, 8.85, 3.15, 1.56, 0.29, 0.12, 0.07);
  pad(port, "base", 0, 0, 6.6, 0.65, 0.31, 0.38, 0.11, 0.06);
  if (!open) {
    indicator(surface);
    pad(led, "led", 8.43, -0.51, 4.55, 1.14, 0.565, 0.05, 0.12, 0.08);
  }
  buttons(surface, open, line);
  wheelSeat(surface);


  function barrel(axis, mat, lo, hi, R, teeth) {
    const N = teeth ? teeth * 4 : 64;
    const net = [
      [lo, 0.01],
      [lo, R - 0.22],
      [lo, R - 0.04],
      [lo + 0.16, R],
      [hi - 0.16, R],
      [hi, R - 0.04],
      [hi, R - 0.22],
      [hi, 0.01],
    ].map(([t, r]) =>
      Array.from({ length: N + 1 }, (_, i) => {
        const q = (i * 2 * PI) / N,
          rr = r - (teeth && r === R ? [0,.0,.275,.275][i%4] : 0);
        return axis(t, rr * Math.cos(q), rr * Math.sin(q));
      })
    );
    surface(mat, net, 14, N * 2, 1);
  }
  const axle = (t, y, x) => [
    -26.93 + x,
    39.23 + c * y + s * t,
    3.9 + c * t - s * y,
  ];
  if (!open)
    for (const [l, r, mat, n] of [
      [-15.61, -7.86, "metal", 60],
      [-7.86, -5.92, "silver", 0],
      [-5.92, 1.88, "metal", 60],
    ])
      barrel(axle, mat, l, r, 4.25, n);
  if (!open)
    for (const t of [-15.61, 1.88]) {
      const side = t < 0 ? -1 : 1;
      const edge = [
        [0.01, 0.055],
        [2.6, 0.055],
        [3.76, 0.055],
        [3.99, 0.052],
        [4.11, 0.03],
        [4.18, -0.03],
      ];
      surface(
        "switch",
        edge.map(([r, off]) =>
          Array.from({ length: 65 }, (_, j) => {
            const a = (j * PI) / 32;
            return axle(t + side * off, r * Math.cos(a), r * Math.sin(a));
          })
        ),
        10,
        84,
        -side
      );
    }
  if (empty) return;
  const wheel = (x, y, z) => [x, 21.54 + y, -33.56 + z];
  for (const [l, r, n] of [
    [-3.68, -3.36, 0],
    [-3.36, -0.66, 89],
    [-0.66, 0.66, 0],
    [0.66, 3.36, 89],
    [3.36, 3.68, 0],
  ])
    barrel(wheel, "silver", l, r, 10.9, n);
}
