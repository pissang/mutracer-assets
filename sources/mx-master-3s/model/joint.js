import { keyEdge, sideHeight } from "./primary.js";
export function rightRail(atCrown, outer) {
  return Array.from({ length: 76 }, (_, i) => {
    const z = -50.98 + (i * 39.76) / 75;
    const x = keyEdge(z);
    const y = atCrown(x - 0.51, z);
    if (!Number.isFinite(y)) throw Error("right rail misses crown " + [x, z]);
    let j = 1;
    while (j < outer.length - 1 && outer[j][2] < z) j++;
    const a = outer[j - 1],
      b = outer[j],
      t = (z - a[2]) / (b[2] - a[2]);
    return [x, z, y, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

import { smooth } from "./frame.js";
// One smooth pair of rails from the side return across the two backs and
// around the bridge. Use the actual end isocurves of the SMLib lofts.
export function joint(surface, caps, at, width, start, r, skew) {
  const half = width / 2;
  const rows = [
    [-0.315, -0.46],
    [-0.307, -0.008],
    [-0.258, 0.033],
    [-0.19, 0.036],
    [0.19, 0.036],
    [0.258, 0.033],
    [0.307, -0.008],
    [0.315, -0.46],
  ];
  const rail = (side, d, depth) => {
    const p = caps.edges[side < 0 ? 0 : 1];
    // Choose corner stations by distance along the back edge. A fixed
    // vertex number moves the corner when profiles or tessellation change.
    const station = (x) => {
      let i = 0;
      while (i < p.length / 3 - 1 && Math.abs(p[3 * i]) < x) i++;
      return i;
    };
    const inner = station(half + 1.9),
      outer = station(23.65);
    const pts = [];
    const push = (x, z, h) => pts.push([x, (h ?? at(z, x, true)) + depth, z]);
    // d positive towards the key, negative towards the palm
    if (side > 0) {
      // Turn the end of the reveal down around the nose of the right key.
      const [, startZ, , startX, startY] = caps.right[0];
      // Wrap the seal back underneath the key instead of ending it on the face.
      const radius = 0.43;
      for (const angle of [Math.PI, 2.75, 2.22, 1.7, 1.15, 0.58]) {
        const rr = radius + depth * 0.59;
        const q = rr * Math.cos(angle) - radius;
        pts.push([
          startX + 0.13 - 0.85 * d + 0.52 * q,
          startY + 0.63 + 0.52 * d + 0.85 * q,
          startZ - rr * Math.sin(angle),
        ]);
      }
      // The right key wraps into its longitudinal seam with an inset quarter turn.
      const rearLift =
        at(-11.22, 25.55, true) + 0.14 - sideHeight(-11.22) + 0.19;
      for (let i = 0; i < 75; i++) {
        const [mid, z] = caps.right[i];
        const fade = smooth(i / 75);
        const angle = 0.55 * (1 - fade);
        pts.push([
          mid - Math.cos(angle) * d + Math.sin(angle) * depth,
          sideHeight(z) -
            0.19 +
            rearLift * fade +
            Math.sin(angle) * d +
            Math.cos(angle) * depth,
          z,
        ]);
      }
      for (let i = 0; i < 12; i++) {
        const t = i / 12,
          u = 1 - t;
        const x = 25.55 - d;
        const Z = p[3 * outer + 2] + 0.21 - d;
        const X = u * u * x + 2 * t * u * x + t * t * p[3 * outer],
          z = u * u * -11.22 + 2 * t * u * (Z + 0.59) + t * t * Z;
        const top =
          p[3 * outer + 1] +
          0.35 * (z - p[3 * outer + 2]) -
          0.45 * (X - p[3 * outer]);
        push(X, z, Math.max(top, at(z, X, true) + 0.14));
      }
    }
    for (let j = side < 0 ? p.length / 3 - 1 : outer; j >= inner; j--) {
      const x = p[3 * j],
        y = p[3 * j + 1],
        z = p[3 * j + 2];
      const q = side < 0 ? smooth((-x - 22) / 2.5) : smooth((x - 22) / 2);
      const off = 0.21 - d;
      const Z = z + off * (1 - 0.13 * q);
      const Y = y + off * (0.47 - 0.17 * q);
      const h =
        side < 0 && q === 1
          ? Y
          : Math.max(Y, at(Z, x, true) + 0.005 + (side > 0 ? 0.09 * q : 0));
      // Follow the section normal around the vertical return. A vertical
      // extrusion would run parallel to the key edge at its outermost end.
      if (side < 0 && q > 0) {
        const i0 = 3 * Math.min(j + 1, 96),
          i1 = 3 * (j - 1);
        const dx = p[i1] - p[i0],
          dy = p[i1 + 1] - p[i0 + 1];
        const angle = q * Math.atan2(dy, dx);
        pts.push([x - depth * Math.sin(angle), h + depth * Math.cos(angle), Z]);
      } else push(x, Z, h);
    }
    const [X, Y, Z] = pts.at(-1);
    const xc = side * (half - 0.25 + d);
    const turn = 1.45 - 0.48 * d;
    const slope =
      (Z - (p[3 * (inner + 1) + 2] + 0.21 - d)) / (X - p[3 * (inner + 1)]);
    const ze = Z - (X - xc) * slope;
    for (let i = 1; i < 9; i++) {
      const t = i / 8;
      const x = (1 - t) ** 2 * X + (2 * t - t * t) * xc,
        z = (1 - t) ** 2 * Z + 2 * t * (1 - t) * ze + t * t * (ze - turn);
      const along =
        Y -
        depth +
        (side < 0 ? -0.18 : -0.32) * (x - X) +
        0.48 * (z - Z - slope * (x - X));
      push(x, z, Math.max(along, at(z, x, true) + 0.06));
    }
    const x0 = side * (half - r);
    const from = pts.at(-1);
    const delta = from[1] - depth - at(from[2], xc, true);
    for (let j = 1; j <= 55; j++) {
      const z = from[2] + ((start + r + skew * xc - from[2]) * j) / 55;
      push(xc, z, at(z, xc, true) + delta * (1 - smooth((from[2] - z) / 4)));
    }
    const R = r - 0.25 + d;
    for (let i = 1; i <= 12; i++) {
      const a = ((Math.PI / 2) * i) / 12;
      const x = x0 + side * R * Math.cos(a);
      push(x, start + r - R * Math.sin(a) + skew * x);
    }
    for (let j = 1; j <= 15; j++) {
      const x = x0 * (1 - j / 16);
      push(x, start + 0.25 - d + skew * x);
    }
    return pts;
  };
  const split = rows.map(([d, h]) => {
    const pts = [];
    for (let j = 0; j <= 40; j++) {
      const t = j / 40,
        z = -56.98 + (start + 0.22 + 56.98) * t;
      const y = 13.195 + (0.51 + 0.038 * t) * (z + 60.54);
      pts.push([
        d,
        Math.max(y, at(z, d, true) * smooth((z + 59) / 5)) + 0.033 + h,
        z,
      ]);
    }
    return pts;
  });
  surface("seal", split, 12, 88, -1);
  surface(
    "seal",
    rows.map(([d, h]) => [
      ...rail(-1, d, h),
      [0, at(start + 0.25 - d, 0, true) + h, start + 0.25 - d],
      ...rail(1, d, h).reverse(),
    ]),
    12,
    808,
    1
  );
}
