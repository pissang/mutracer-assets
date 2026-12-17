// Conform the central insert to the pitched nose and raised heel.
export function underside(part, loft, sub, box, cross) {
  const rows = [
    [-48, 7.05],
    [-46, 6.37],
    [-42, 5.73],
    [-38, 5.65],
    [-32, 5.81],
    [-20, 6.17],
    [-14, 5.89],
    [-11, 4.24],
    [-7, 1.11],
    [-3, -0.02],
    [1, 0.06],
    [9, 0],
    [23, 0],
    [31, -0.05],
    [35, -0.32],
    [38, -0.05],
    [41, 1.05],
    [44, 2.9],
    [46, 4.35],
    [48, 5.95],
  ];
  function panel(m, x, width, offset, data, radius, depth) {
    const start = data[0][0],
      end = data.at(-1)[0];
    const rings = data.map(([z, y]) => {
      const ext = Math.max(0, radius - Math.min(z - start, end - z));
      const a =
        width * 0.5 - radius + Math.sqrt(Math.max(0, radius ** 2 - ext ** 2));
      const h = y + offset;
      return [
        z,
        [
          [x - a, h + 0.16],
          [x - a + 0.12, h],
          [x + a - 0.12, h],
          [x + a, h + 0.16],
          [x + a, h + depth],
          [x - a, h + depth],
        ],
      ];
    });
    cross(m, rings, sub(2));
  }
  panel("rim", 0, 24.4, -0.32, rows, 11.75, 3.45);
  panel("black", 0, 22.7, -0.48, rows, 11.1, 1.1);
  for (const [x, w] of [
    [-37.4, 9.7],
    [24, 6.6],
  ]) {
    const track = [
      [-4, 0.85],
      [-3, 0.57],
      [-1, 0.01],
      [2, -0.15],
      [5, -0.19],
      [17, -0.19],
      [27, -0.19],
      [32, -0.12],
      [34, -0.3],
      [35, -0.14],
    ];
    panel("rim", x, w + 0.8, -0.34, track, w / 2 - 0.22, 2.15);
    panel("black", x, w, -0.56, track, w / 2 - 0.36, 1.28);
  }
  for (const [z, y] of [
    [-35, 5.13],
    [34, -0.87],
  ])
    box("rim", 0, y, z, 22, 0.16, 0.78, 0.07);
  const disc = (m, z, y, r) => part(m, "cyl(" + r + ",.19,segs=64)", 0, y, z);
  const plate = (m, x, z, y, w, d, r) =>
    part(
      m,
      "box(" + [w, d, 0.35] + ") | bevel(vertical," + r + ",segs=10)",
      x,
      y,
      z
    );
  plate("rim", 0, -23, 5.48, 6.9, 9.9, 3.38);
  plate("seal", 0, -23, 5.34, 5.99, 8.96, 2.91);
  disc("led", -21.43, 5.18, 2.47);
  disc("switch", -24.1, 5.07, 2.57);
  for (let j = -1; j <= 1; j++)
    box("black", 0, 4.94, -24.1 + j * 0.57, 3.42, 0.22, 0.24, 0.085);
  plate("rim", 0, 0.9, -0.57, 7.5, 10.2, 3.62);
  plate("seal", 0, 0.9, -0.7, 6.2, 8.8, 3.02);
  disc("alloy", 1, -0.82, 2.56);
  disc("black", 1, -0.92, 2.19);
  disc("metal", 1, -0.96, 1.33);
  box("black", 0, -0.99, 1, 4.52, 0.1, 0.82, 0.04);
  disc("rim", 25, -0.62, 3.84);
  disc("seal", 25, -0.73, 3.38);
  disc("switch", 25, -0.84, 2.8);
  for (const [x, z, num] of [
    [5, 19, 1],
    [0, 17.5, 2],
    [-5, 19, 3],
  ]) {
    box("rim", x, -0.54, z + 1.9, 3.12, 0.14, 0.28, 0.05);
    const stroke = (dx, dz, w, d) =>
      box("rim", x + dx, -0.57, z + dz, w, 0.14, d, 0.04);
    if (num === 1) stroke(0, 0, 0.24, 2);
    else {
      for (const k of [-1, 0, 1]) stroke(0, k, 1.32, 0.21);
      stroke(-0.56, -0.5, 0.2, 1);
      stroke(num === 2 ? 0.56 : -0.56, 0.5, 0.2, 1);
    }
  }
  box("switch", -2, 15.46, -57.43, 12, 4.6, 4, 1.82);
  box("seal", -2, 15.63, -59.38, 9.25, 3.18, 1.1, 0.51);
  box("alloy", -2, 15.57, -59.93, 6.1, 0.54, 0.51, 0.21);
}
