// Build rounded, tapered bezels perpendicular to the thumb wheel axle.
export function thumb(part, loft, sub) {
  const tilt = -0.334;
  function pad(m, x, y, z, h, d, r, steps, ends = "both", lean = 0.168) {
    const radii =
      ends === "both" ? [r, r] : ends === "front" ? [r, 0.35] : [0.35, r];
    const profile = steps.map(([offset, inset]) => {
      const H = h / 2 - inset,
        D = d / 2 - inset;
      const pts = [];
      for (let j = 0; j < 4; j++) {
        const R = Math.min(
          H - 0.01,
          Math.max(0.14, radii[j < 2 ? 0 : 1] - inset)
        );
        for (let i = 0; i <= 5; i++) {
          const t = ((j + i / 5) * Math.PI) / 2;
          pts.push([
            (j === 0 || j === 3 ? 1 : -1) * (H - R) + R * Math.cos(t),
            (j < 2 ? 1 : -1) * (D - R) + R * Math.sin(t),
          ]);
        }
      }
      return [offset, pts];
    });
    part(
      m,
      loft(profile) + sub(1),
      x + (y - 44 - 0.347 * (z - 5.63)) * lean,
      y,
      z,
      tilt,
      -Math.PI / 2 - lean
    );
  }
  const lip = [
    [0, 1.68],
    [0.16, 0.9],
    [0.46, 0.45],
    [1, 0.1],
    [2, 0],
    [3, 0.16],
    [4.8, 2.65],
  ];
  const recess = [
    [0, 0.24],
    [0.06, 0.06],
    [0.17, 0],
    [1, 0],
    [2, 0.1],
  ];
  pad("rubber", -28.21, 44.02, 5.63, 13.65, 35.45, 6.8, lip);
  pad("seal", -28.45, 44.05, 6.05, 10.7, 32.7, 5.27, recess);
  pad(
    "key",
    -28.77,
    46.6,
    12.83,
    9.98,
    17.65,
    5,
    [
      [0, 0.37],
      [0.04, 0.1],
      [0.14, 0],
      [1, 0],
      [2, 0.3],
    ],
    "back"
  );
  pad("led", -28.97, 47.37, 15, 1.1, 4.55, 0.5, [
    [0, 0.1],
    [0.04, 0],
    [0.5, 0],
  ]);
  pad("seal", -28.52, 41.94, -0.54, 10.68, 17.05, 0.24, recess);
  const rocker = [
    [0, 0.97],
    [0.04, 0.71],
    [0.22, 0.47],
    [0.49, 0.22],
    [0.66, 0.1],
    [1.25, 0.07],
    [2, 0.14],
  ];
  for (const z of [-3.33, 8.58]) {
    const y = 30.95 + (z - 3.6) * 0.345;
    const end = z < 0 ? "front" : "back";
    pad(
      "seal",
      -23.82,
      y,
      z,
      3.97,
      z < 0 ? 13.52 : 9.62,
      2.11,
      [
        [0, 0.23],
        [0.13, 0],
        [0.34, 0],
        [6.3, 0.15],
      ],
      end,
      0
    );
    pad(
      "switch",
      -24.47,
      y,
      z,
      3.54,
      z < 0 ? 12.75 : 8.85,
      1.79,
      rocker,
      end,
      0
    );
  }
}
