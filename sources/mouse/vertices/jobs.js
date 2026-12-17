export function mouse(level = 3) {
  const jobs = [];
  function part(m, expr, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
    jobs.push({
      id: jobs.length,
      m,
      script: 'units("mm")\npiece = ' + expr,
      x,
      y,
      z,
      rx,
      rz,
    });
  }
  const { PI, min, max, cos, sin } = Math;
  const loft = (r) =>
    "loft(" +
    JSON.stringify(r, (_, v) => (typeof v === "number" ? +v.toFixed(4) : v)) +
    ")";
  const sub = (n) => " | subsurf(" + n + ") | smooth(68)";
  const cross = (m, r, mods = "") => part(m, loft(r) + mods, 0, 0, 0, PI / 2);
  // Longitudinal stations. Crown, roll, ridge, throat, wing, starboard, sole, ledge rise.
  const net = [
    [-60, 17, 1, -15, -14, -14, 15, 15.6, 0],
    [-58, 18.2, 4, -23, -22, -21, 22, 13.8, 0],
    [-53, 23.7, 5, -25, -23, -22, 24, 9.2, 0],
    [-43, 30.7, 7, -26, -22, -22, 25, 5.18, 0.2],
    [-32, 37.5, 9, -26, -21, -21, 26, 5.18, 0.3],
    [-23, 42.55, 10, -26, -20, -21, 26, 5.18, 0.5],
    [-17, 45.22, 11, -26, -19, -28, 26, 5.18, 1],
    [-12, 47.7, 11, -26, -20, -45, 27, 5.18, 1.7],
    [-6, 51.82, 12, -26, -21, -48, 27, -0.34, 3.18],
    [3, 55.14, 12, -27, -21, -49, 28, 0, 2.6],
    [15, 56.49, 11, -27, -22, -51, 30, 0, 2.7],
    [27, 54.17, 8, -26, -25, -52.8, 30, 0, 2.8],
    [38, 46.82, 6, -24, -28, -49, 29, -1, 3.95],
    [47, 40.07, 4, -22, -26, -36, 25, 4.4, 4.9],
    [54, 33.7, 3, -18, -20, -24, 18, 11.28, 4],
    [59, 29, 1.5, -13, -13, -16, 12, 16.6, 3],
    [62, 25, 0.6, -6, -6, -8, 6, 20.85, 1],
    [62.55, 23.6, 0.1, -1, -1, -1.2, 0.3, 23, 0.1],
  ];
  function section([z, h, d, l, t, w, r, b, a]) {
    t = max(t, w + min(3, (h - b) * 0.32));
    d = min(d, (h - b) * 0.5);
    const f = b + a,
      s = h - f,
      k = min(1, s / 24),
      q = min(1, s / 11),
      c = h - d;
    const p = [
      [w, f + 0.035 * s],
      [w + 0.1 * q, f + 0.013 * s],
      [w + 0.5 * q, f],
      [w + (t - w) * 0.59, f * 0.76 + b * 0.24],
      [t, b],
      [r * 0.62, b],
      [r - 2 * k, b + 1 * k],
      [r, b + 3 * k],
      [r + 1.2 * k, b + (c - b) * 0.65],
      [r, c - 2 * k],
      [r - 1 * k, c],
      [r * 0.7, h - d * 0.41],
      [r * 0.23, h - d * 0.08],
      [-3 * k, h + 0.25 * k],
      [l * 0.52, h],
      [l + 2 * k, h - 1.1 * k],
      [l, h - 2.6 * k],
      [l, f + 0.76 * s],
      [0.48 * l + 0.52 * t, f + 0.62 * s],
      [t, f + 0.47 * s],
      [t, f + 0.28 * s],
      [t + 0.13 * (w - t), f + 0.12 * s],
      [t + 0.55 * (w - t), f + 0.062 * s],
      [w + 0.5 * q, f + 0.05 * s],
    ];
    if (z <= -58 || z > 62)
      return [
        z,
        p.map((_, i) => {
          let a =
            ([
              199, 211, 222, 233, 248, 298, 316, 330, 355, 376, 387, 410, 435,
              454, 480, 495, 506, 513, 524, 534, 543, 547, 552, 555,
            ][i] *
              PI) /
            180;
          return [
            (z < 0
              ? z === -60
                ? 12
                : z === -58
                ? 20
                : 24
              : z === 62
              ? 6
              : 0.35) *
              cos(a) -
              0.5,
            (z < 0 ? (h + b) / 2 : 23.36) +
              (z < 0 ? s * 0.45 : z === 62 ? 2 : 0.13) * sin(a),
          ];
        }),
      ];
    return [z, p];
  }
  cross(
    "rubber",
    net.map(section),
    sub(level) + " | cut(box(9,17,22,at=(0,36,-33)))"
  );
  for (const sign of [-1, 1]) {
    const rows = [
      [-62.6, 18.74, 0.6, 13],
      [-62, 19.54, 1.2, 22],
      [-60, 21.4, 2.8, 25],
      [-52.6, 26.4, 5, 26.7],
      [-52, 26.8, 5, 26.7],
      [-51.6, 27, 5, 26.7],
      [-49, 28.9, 5, 26.6],
      [-44, 32.65, 7, 27],
      [-32, 39.1, 9, 27],
      [-23, 43.7, 10, 27],
      [-17, 46.8, 11, 27],
      [-13, 48.94, 11, 27],
      [-12.5, 49.1, 11, 27],
    ];
    const rings = rows.map(([z, h, d, w]) => {
      const a = z <= -52 ? 0.28 : 7.12,
        e = w - a;
      const p = [0, 0.045, 0.32, 0.66, 0.95, 1].map((u) => {
        const x = a + e * u;
        return [
          sign * x,
          h -
            d *
              (sign === 1
                ? ((x + 6) / (w + 6)) ** 2
                : 0.18 * ((x - 8) / 19) ** 2),
        ];
      });
      return [
        z,
        [
          ...p,
          ...p
            .slice()
            .reverse()
            .map(([x, y]) => [x, y - (z < -61 ? 1.8 : 2.55)]),
        ],
      ];
    });
    cross("key", rings, sub(2));
    const joint = rings
      .slice(1)
      .map(([z, p]) => [
        z,
        p.map(([x, y], j) => [x * 0.992, y + (j < 6 ? -2.22 : -0.43)]),
      ]);
    cross("seal", joint, sub(2));
  }
  const deck = [
    [-52, 26.7],
    [-51.7, 27.1],
    [-46, 31.2],
    [-38, 36.2],
    [-29, 41.25],
    [-19, 46.21],
    [-13, 48.82],
    [-12, 49.09],
  ].map(([z, y]) => [
    z,
    [
      [-6.66, y - 4],
      [6.66, y - 4],
      [6.66, y - 0.95],
      [6.55, y - 0.46],
      [5, y - 0.18],
      [0, y],
      [-5, y + 0.1],
      [-6.66, y],
    ],
  ]);
  cross("switch", deck, sub(2) + " | cut(box(8.45,40,20,at=(0,35,-34)))");
  const box = (m, x, y, z, w, h, d, r, a = 0) =>
    part(m, "box(" + [w, d, h] + ") | bevel(all," + r + ",segs=4)", x, y, z, a);
  box("black", 0, 47.9, -13, 6, 2.3, 9, 0.84, -0.43);
  box("key", 0, 48.14, -13, 5, 2.38, 7.9, 0.81, -0.43);
  const seat = (m, x, y, z, w, h, d, r) =>
    part(
      m,
      "box(" + [h, d, w] + ") | bevel(vertical," + r + ",segs=8)",
      x,
      y,
      z,
      -0.335,
      PI / 2
    );
  seat("rubber", -24.6, 43.5, 6, 7.8, 13.6, 38, 6.6);
  seat("black", -26.1, 43.5, 6, 5.4, 10.6, 35.3, 5.15);
  seat("key", -26.6, 46, 13.6, 4.82, 9.84, 17.65, 4.85);
  seat("led", -29, 46.8, 15, 0.34, 1.03, 4.25, 0.5);
  seat("seal", -26.3, 40.9, -0.1, 5.41, 10.4, 18.6, 0.5);
  for (const z of [-3.2, 10.6]) {
    const y = 29.7 + (z - 3.7) * 0.343;
    seat("black", -22.12, y, z, 5.3, 4.35, 13.7, 1.65);
    seat("switch", -22.49, y, z, 5.25, 3.25, 12.55, 1.2);
  }
  for (const side of [false, true]) {
    const [x, y, z, r, d, n] = side
      ? [-25.75, 40.9, -0.1, 5.55, 16.8, 56]
      : [0, 30.1, -33.6, 11.32, 7, 80];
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
    wheel(
      side ? "black" : "silver",
      "cyl(" + (r - 0.25) + "," + d + ",segs=96) | cut(cyl(1.2,20))",
      0
    );
    const ring = Array.from({ length: n * 3 }, (_, i) => {
      const a = (i * PI * 2) / (n * 3),
        R = r - (i % 3 ? 0 : 0.21);
      return [R * cos(a), R * sin(a)];
    });
    for (const sign of [-1, 1]) {
      wheel(
        "metal",
        loft([
          [-d * 0.21, ring],
          [d * 0.21, ring],
        ]) + " | cut(cyl(2,12)) | flat()",
        sign * d * 0.26
      );
      wheel(
        "silver",
        "cyl(" + r + "," + d * 0.06 + ",segs=96) | cut(cyl(1.8,15))",
        sign * d * 0.47
      );
    }
  }
  box("rim", -45, 5.72, 14, 0.95, 0.5, 6.5, 0.21);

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
    const l = z < -5 ? -r : z < 0 ? -40 : z < 34 ? -44 : -33;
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
  const foot = (m, x, z, w, d, y) =>
    part(
      m,
      "box(" +
        [w, d, 0.48] +
        ") | bevel(vertical," +
        (w / 2 - 0.06) +
        ",segs=12)",
      x,
      y,
      z
    );
  for (const [x, z, w, d] of [
    [-36, 17, 9, 30],
    [22, 16, 6, 30],
    [0, 15, 21, 35],
  ]) {
    foot("base", x, z, w + 1, d + 1, -0.07);
    foot("black", x, z, w, d, -0.39);
  }
  for (const z of [3, 14, 26]) {
    foot("rim", 0, z, 7, 9, -0.56);
    foot("switch", 0, z, 6, 8, -0.67);
  }
  foot("led", 0, 3, 2, 3, -0.74);
  foot("silver", 0, 14, 3.4, 4, -0.74);
  box("black", 0, 15.6, -58.9, 9, 2.25, 3, 0.7);
  box("rim", 0, 15.6, -60.3, 6, 0.5, 0.75, 0.2);
  return jobs;
}
