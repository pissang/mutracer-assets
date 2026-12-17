import { rake, land, landSlope } from "./loft.js";
import { tilt, lean as faceLean, across } from "./bezel.js";
// Build rounded, tapered bezels perpendicular to the thumb wheel axle.
export function thumb(part, loft, sub) {
  function pad(
    m,
    x,
    y,
    z,
    h,
    d,
    r,
    steps,
    ends = "both",
    lean = faceLean,
    sweep = 0
  ) {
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
      loft(profile) + sub(1) + (sweep ? " | rotate(" + sweep + ",0,0)" : ""),
      x + across(y, z) * Math.tan(lean),
      y,
      z,
      tilt,
      -Math.PI / 2 - lean
    );
  }
  const recess = [
    [0, 0.24],
    [0.06, 0.06],
    [0.17, 0],
    [1, 0],
    [2, 0.1],
  ];
  pad("seal", -27.235, 43.86, 5.51, 10.55, 31.38, 5.27, recess);
  pad(
    "key",
    -27.53,
    46.41,
    12.28,
    9.98,
    16.65,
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
  pad("led", -27.65, 47.1, 14.23, 1.1, 4.55, 0.5, [
    [0, 0.1],
    [0.04, 0],
    [0.5, 0],
  ]);
  pad("seal", -28.14, 41.94, -0.54, 10.68, 17.05, 0.24, recess);
  const rocker = [
    [0, 0.97],
    [0.04, 0.71],
    [0.22, 0.47],
    [0.49, 0.22],
    [0.66, 0.1],
    [1.25, 0.07],
    [2, 0.14],
  ];
  for (const z of [-4.78, 7.13]) {
    const y = 32.1 + (z - 3.6) * 0.345;
    // Follow the outward turn of the cove with both the rocker and its gasket.
    const c = Math.cos(tilt),
      s = Math.sin(tilt);
    const lean = Math.atan(rake * c - landSlope * s);
    const sweep =
      (Math.atan((landSlope * c + rake * s) * Math.cos(lean)) * 180) / Math.PI;
    const seat = -land(y, z) - across(y, z) * Math.tan(lean);
    const end = z < 0 ? "front" : "back";
    pad(
      "seal",
      seat - 0.18,
      y,
      z,
      4.24,
      z < 0 ? 13.32 : 9.44,
      2.11,
      [
        [0, 0.23],
        [0.13, 0],
        [0.34, 0],
        [6.3, 0.15],
      ],
      end,
      lean,
      sweep
    );
    pad(
      "switch",
      seat - 0.82,
      y,
      z,
      3.52,
      z < 0 ? 12.39 : 8.55,
      1.79,
      rocker,
      end,
      lean,
      sweep
    );
  }
}
