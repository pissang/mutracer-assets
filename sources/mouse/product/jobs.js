import { stations } from "./loft.js";
import { well } from "./well.js";
import { shell } from "./shell.js";
import { crown } from "./crown.js";
import { underside } from "./sole.js";
import { thumb } from "./side.js";
import { caps } from "./keys.js";
export function mouse(level = 3) {
  const jobs = [];
  let align = "body";
  function part(m, expr, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
    jobs.push({
      id: jobs.length,
      align,
      m,
      script: 'units("mm")\npiece = ' + expr,
      x,
      y,
      z,
      rx,
      rz,
    });
  }
  const { PI, cos, sin } = Math;
  const loft = (r) =>
    "loft(" +
    JSON.stringify(r, (_, v) => (typeof v === "number" ? +v.toFixed(4) : v)) +
    ")";
  const sub = (n) => " | subsurf(" + n + ") | smooth(68)";
  const cross = (m, r, mods = "") => part(m, loft(r) + mods, 0, 0, 0, PI / 2);
  const rings = shell(),
    surface = crown(rings);
  // Shared centres keep the shell opening, deck and recessed switch registered.
  const slotZ = -36.55,
    buttonZ = -13.34;
  const bore = (w, h, z, r) =>
    " | cut(box(" +
    [w, 38, h] +
    ",at=(0,41," +
    z +
    ")) | bevel(all," +
    r +
    ",segs=5))";
  const button = well(loft, buttonZ, 48.4, 25.5, 5.74, 8.68, 1.08, 0.28, 0.82);
  const net = stations(rings),
    steps = Math.max(1, level - 1);
  cross("rubber", net, sub(steps) + bore(9.54, 21.8, slotZ, 1.02) + button);
  align = "cap";
  caps(part, loft, sub, surface);
  align = "plate";
  function deck(seal) {
    const radius = seal ? 1.93 : 1.52;
    const front = seal ? -49.68 : -48.94;
    const levels = [
      front,
      front + 0.06,
      front + 0.26,
      front + 0.64,
      front + 1.1,
      front + 1.62,
      front + 2.23,
      -45,
      -39,
      -32,
      -26,
      -21,
      -18,
      -15,
      -13,
      -11.8,
    ];
    return levels.map((z, j) => {
      const h = Math.max(0, radius - (z - front));
      const w =
        (seal ? 7.38 : 6.74) - radius + Math.sqrt(radius * radius - h * h);
      const face = [
        -w,
        -w + 0.12,
        -w + 0.46,
        -4,
        0,
        4,
        w - 0.46,
        w - 0.12,
        w,
      ].map((x) => {
        const t = z + 62;
        const nose =
          19.3 +
          0.781 * t -
          0.00358 * t * t -
          (4 + 0.15 * t) * ((x + 6) / 33) ** 2;
        const f = Math.min(1, Math.max(0, (z + 36) / 17));
        const top = nose + (surface(x, z) + 0.16 - nose) * f * f * (3 - 2 * f);
        const edge =
          Math.abs(x) > w - 0.1 ? 0.17 : Math.abs(x) > w - 0.3 ? 0.045 : 0;
        return [
          x,
          top -
            (seal ? 0.72 : edge) -
            (j === 0 ? 0.28 : 0) -
            Math.max(0, z + 19) ** 2 * 0.017,
        ];
      });
      return [
        z,
        [[-w, face[0][1] - 3], [w, face.at(-1)[1] - 3], ...face.reverse()],
      ];
    });
  }
  cross(
    "key",
    deck(false),
    sub(2) +
      well(loft, slotZ, 36.26, 29.4, 8.04, 18.74, 0.72, 0.85, 1.18) +
      button
  );
  cross("seal", deck(true), sub(2) + bore(8.03, 18.8, slotZ, 0.67) + button);
  const box = (m, x, y, z, w, h, d, r, a = 0) =>
    part(m, "box(" + [w, d, h] + ") | bevel(all," + r + ",segs=4)", x, y, z, a);
  align = "button";
  box("seal", 0, 46.23, buttonZ, 6.48, 2.2, 10.7, 1.04, -0.45);
  box("key", 0, 47.18, buttonZ + 0.16, 5.1, 2.55, 8.98, 0.91, -0.45);
  align = undefined;
  thumb(part, loft, sub);
  for (const side of [false, true]) {
    const [x, y, z, r, d, n] = side
      ? [-25.84, 41.96, -0.54, 5.67, 17.5, 41]
      : [0, 30.65, slotZ + 2.33, 10.64, 6.69, 86];
    const angle = side ? -0.34 : 0;
    const wheel = (m, expr, offset) =>
      part(
        m,
        expr,
        x + (side ? 0 : offset),
        y - offset * sin(angle),
        z + (side ? offset * cos(angle) : 0),
        side ? angle + PI / 2 : 0,
        side ? 0 : -PI / 2
      );
    if (!side)
      for (const sign of [-1, 1])
        wheel(
          "alloy",
          "cyl(10.36,0.38,segs=96) | bevel(all,0.16,segs=3)",
          sign * d * 0.493
        );
    // Narrow machined flats separated by recessed, dark flutes.
    const gap = side ? 0.122 : 0.221;
    const knurl = (0.45 - gap / 2) / 2;
    // The flutes sit above a dark barrel, interrupted by the recessed metal waist.
    if (side)
      wheel("black", "cyl(" + (r - 0.19) + "," + d * 0.925 + ",segs=128)", 0);
    else {
      const waist = (d * gap) / 2;
      const circles = [
        [-d * 0.46, r - 0.17],
        [-waist, r - 0.17],
        [-waist + 0.02, r - 0.66],
        [waist - 0.02, r - 0.66],
        [waist, r - 0.17],
        [d * 0.46, r - 0.17],
      ];
      wheel(
        "black",
        loft(
          circles.map(([at, radius]) => [
            at,
            Array.from({ length: 96 }, (_, i) => [
              radius * cos((i * PI) / 48),
              radius * sin((i * PI) / 48),
            ]),
          ])
        ),
        0
      );
    }
    wheel(
      "silver",
      "cyl(" +
        (r + (side ? 0.025 : -0.51)) +
        "," +
        d * (gap + 0.005) +
        ",segs=128) | bevel(all,0.08,segs=3)",
      0
    );
    const ring = [];
    for (let i = 0; i < n; i++) {
      for (const [phase, inset] of [
        [0, 0.36],
        [0.26, 0.36],
        [0.32, 0.045],
        [0.4, 0],
        [0.89, 0],
        [0.94, 0.045],
      ]) {
        const a = ((i + phase) * 2 * PI) / n;
        ring.push([(r - inset) * cos(a), (r - inset) * sin(a)]);
      }
    }
    for (const sign of [-1, 1]) {
      if (side)
        wheel(
          sign < 0 ? "seal" : "silver",
          "cyl(5.34,0.46,segs=96) | bevel(all,0.15,segs=4)",
          sign * (d / 2 + 0.08)
        );
      wheel(
        "metal",
        loft([
          [-d * knurl, ring],
          [d * knurl, ring],
        ]) + " | cut(cyl(2,12)) | flat()",
        sign * d * (0.45 - knurl)
      );
      wheel(
        "silver",
        "cyl(" + (r - 0.04) + "," + d * 0.047 + ",segs=96) | cut(cyl(1.8,15))",
        sign * d * 0.467
      );
    }
  }
  part(
    "rim",
    "box(1.18,6.7,0.86) | bevel(all,0.25,segs=4)",
    -45.65,
    6.36,
    6.8,
    -0.058,
    0.32
  );

  const outsole = [
    [-9, 11, 5.1],
    [-6, 22, 2.5],
    [-3, 26, 1.45],
    [0, 28, 0.22],
    [5, 28, -0.05],
    [27, 28, -0.05],
    [34, 23, -0.4],
    [38, 17, -0.17],
    [40, 12, 0.6],
  ].map(([z, r, b]) => {
    const l = z < -5 ? -r : z < 0 ? -34 : z < 34 ? -41.7 : -33;
    const e = r * 0.9;
    return [
      z,
      [
        [l + 1.4, b],
        [e - 1, b],
        [e, b + 0.4],
        [e, b + 3],
        [e * 0.8, b + 5],
        [l + 5, b + 4.5],
        [l, b + 3],
        [l, b + 1],
      ],
    ];
  });
  cross("base", outsole, sub(2));
  underside(part, loft, sub, box, cross);
  return { jobs, net, steps };
}
