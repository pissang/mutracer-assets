// The caps are lofted across their width, so both ends can sweep independently.
export function caps(part, loft, sub, surface) {
  function reveal(pts, r) {
    const path = pts.map(([x, z, y]) =>
      [
        x,
        -z,
        y ??
          surface(x, z) +
            0.032 -
            0.052 * Math.min(1, Math.max(0, (x - 14) / 6)),
      ].map((v) => +v.toFixed(4)),
    );
    part("seal", "tube(" + JSON.stringify(path) + ",r=" + r + ")");
  }
  for (const sign of [-1, 1]) {
    const widths =
      sign < 0
        ? [0.39, 0.51, 0.91, 5.4, 7.1, 9, 14, 19, 23, 24.8, 26, 26.58, 26.87]
        : [0.39, 0.51, 0.91, 5.4, 7.1, 9, 14, 18, 21, 23, 24, 24.78, 25, 25.1];
    function ring(x, seal) {
      const sx = x * sign;
      const tip =
        -62.98 +
        0.00542 * (sx + 20) ** 2 +
        0.68 * Math.exp(-((sx / 14) ** 2)) +
        0.42 * Math.exp(-(((sx - 10) / 9) ** 2)) +
        (sign < 0 ? 10.7 * (x / 27.2) ** 9 : 1.55 * (x / 25) ** 10);
      const tail =
        sign < 0
          ? -18.8 + 0.207 * x + 2.75 * (x / 27) ** 3
          : -17.25 + 0.297 * x;
      const start = tip + (seal ? 0.2 : 0),
        end = tail + (seal ? 0.6 : 0);
      const zList = [
        start,
        start + 0.38,
        start + 1.4,
        start + 3.5,
        Math.max(-48, start + 4.85),
        -40,
        -31,
        -24,
        end - 5,
        end - 2.45,
        end - 0.65,
        end - 0.12,
        end,
      ];
      function height(z) {
        const t = z + 62;
        const h = 19.3 + 0.781 * t - 0.00358 * t * t;
        const roll = 4 + 0.15 * t - (sign > 0 ? 0.00084 * t * t : 0);
        const front =
          h -
          roll * (sign > 0 ? ((x + 6) / 33) ** 2 : 0.18 * ((x - 8) / 19) ** 2) -
          0.43 * (x / 27) ** 14;
        if (sign > 0 && x > 8) {
          // A single longitudinal arc from the nose to the tangent of the palm.
          const limit = surface(sx, tail) + 0.165;
          const tangent = (surface(sx, tail + 2) - surface(sx, tail - 2)) / 4;
          const length = tail - tip;
          const startT = tip + 62;
          const y0 =
            19.3 +
            0.781 * startT -
            0.00358 * startT ** 2 -
            (4 + 0.15 * startT) * ((x + 6) / 33) ** 2 -
            0.43 * (x / 27) ** 14;
          const f = (tail - z) / length;
          const arc =
            limit -
            tangent * (tail - z) +
            (y0 - limit + tangent * length) * f * f +
            2.7 * f * (1 - f);
          const w = Math.min(1, (x - 8) / 10);
          const h0 = Math.max(0, Math.min(1, (z + 36) / (tail + 32)));
          const base =
            front + (surface(sx, z) + 0.2 - front) * h0 * h0 * (3 - 2 * h0);
          return base + (arc - base) * w * w * (3 - 2 * w);
        }
        if (z < -36) return front;
        const f = Math.min(1, (z + 36) / (tail + 32));
        const blend = f * f * (3 - 2 * f);
        return (
          front +
          (surface(sx, z) +
            0.19 +
            (sign > 0 ? 0.085 * Math.exp(-(((x - 17) / 6) ** 2)) : 0) -
            front) *
            blend
        );
      }
      const upper = zList.map((z, j) => [
        z,
        height(z) - (seal ? 2.09 : 0) - (j === 0 ? 0.3 : j === 12 ? 0.16 : 0),
      ]);
      const lower = zList
        .map((z, j) => [
          z,
          height(z) - (seal ? 3.32 : 2.41) + (j === 0 || j === 12 ? 0.3 : 0),
        ])
        .reverse();
      if (seal)
        upper
          .slice(-3)
          .forEach(
            (v, j) =>
              (v[1] =
                surface(sx, v[0]) +
                [0.027, 0.148, 0.086][j] -
                0.085 * Math.min(1, Math.max(0, (sx - 14) / 6))),
          );
      if (x === widths.at(-1)) {
        const z0 = sign < 0 ? -30 : -36;
        for (const q of upper) {
          const f = Math.min(1, Math.max(0, (q[0] - z0) / (tail - z0)));
          if (seal && f > 0 && sign > 0)
            q[1] = Math.max(
              q[1],
              surface(sx, q[0]) + 0.07 - (1 - f) ** 3 * 0.25,
            );
          if (!seal) q[1] -= 0.28 * (1 - f);
        }
      }
      return [sx, [...upper, ...lower].map(([z, y]) => [-y, -z])];
    }
    for (const seal of [false, true]) {
      const rings = widths
        .map((x) => ring(x, seal))
        .sort((a, b) => a[0] - b[0]);
      const slot = seal ? 6.42 : 7.25;
      const tool =
        " | cut(box(65,44," +
        2 * slot +
        ",at=(-35,27.5,0)) | bevel(all,2.08,segs=9))";
      part(
        seal ? "seal" : "key",
        loft(rings) + sub(2) + tool,
        0,
        0,
        0,
        0,
        -Math.PI / 2,
      );
    }
    const shifted = sign < 0 ? 26.94 : 25.1;
    const tail = (x) =>
      sign < 0 ? -18.8 + 0.207 * x + 2.75 * (x / 27) ** 3 : -17.25 + 0.297 * x;
    const border = [];
    for (let j = 0; j <= 16; j++) {
      const x = 7.2 + ((shifted - 8.1) * j) / 16;
      border.push([sign * x, tail(x) + 0.29]);
    }
    const stop = tail(shifted) + 0.29;
    border.push(
      [sign * (shifted - 0.39), stop - 0.1],
      [sign * (shifted - 0.1), stop - 0.36],
      [sign * shifted, stop - 0.85],
    );
    const end = sign < 0 ? -50 : -40;
    for (let j = 1; j <= 40; j++) {
      const z = stop - 0.85 + ((end - stop + 0.85) * j) / 40;
      const u = Math.min(1, Math.max(0, (-z - 16) / 15));
      const x =
        sign * shifted +
        (sign < 0 ? 0.08 * u + 0.85 * Math.max(0, (-z - 39) / 10) ** 2 : 0);
      const t = z + 62;
      const y =
        19.3 + 0.781 * t - 0.00358 * t * t - (4 + 0.15 * t) * 0.166 - 2.63;
      const face = surface(x, z) + 0.055;
      border.push([
        x,
        z,
        sign < 0 ? Math.max(face, y - 0.48 * u) : face - 0.07,
      ]);
    }
    if (sign < 0) {
      const corner = surface(-shifted, stop);
      reveal(
        Array.from({ length: 9 }, (_, i) => [
          -shifted - 0.17 * i,
          stop + 0.16 * i,
          corner - 0.063 * i * i,
        ]),
        0.33,
      );
    }
    reveal(border, sign < 0 ? 0.36 : 0.215);
    reveal(
      Array.from({ length: 18 }, (_, j) => [
        7 * sign,
        tail(7) + 0.31 - j * 0.85,
      ]),
      0.215,
    );
  }
}
