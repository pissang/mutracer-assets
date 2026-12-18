import { shoulder } from "./hull.js";
import { returnNet, jointPoles } from "./return.js";
import { casing } from "./panel.js";
import { wing, bridgeRim, section } from "./wing.js";
import {
  shelf,
  returnGuides,
  width,
  land,
  depth,
  chassisSection,
  flare,
} from "./guide.js";
import { smooth, c, s, local, clearance, ease, mix } from "./frame.js";

// Give the button tips a short overhang above the front band. Move the
// shared boundary only once, including the matching points on the port rim.
export function relieve(shell, bands) {
  const visited = new Set();
  for (const net of [
    shell,
    bands[2].rim,
    bands[2].base,
    bands[3].rim,
    bands[3].base,
  ])
    for (const row of net)
      for (const p of row) {
        if (visited.has(p)) continue;
        visited.add(p);
        const [x, y, z] = p;
        p[2] +=
          4.18 *
          smooth((x - 17.8) / 7.2) *
          smooth((-z - 43.4) / 9) *
          smooth((12.04 - y) / 1.22);
        p[2] -=
          3.27 *
          smooth((x - 23.26) / 1.8) *
          smooth((y - 10.27) / 1.83) *
          smooth((-z - 44) / 5.8) *
          smooth((15 - y) / 2.8);
        p[2] +=
          1.17 *
          smooth((8 - Math.abs(x)) / 6) *
          smooth((-z - 54) / 4) *
          smooth((y - 7.7) / 2.6);
      }
}
// z stations, facing x coordinates at each end, and the lower limit.
export const tip = [1, -57, -48.32, 23.43, 23.98, 24.33, 24.992, 10.83];
// Form a concave return ahead of the thumbwheel. The narrow shoulder of
// the front panel blends into its longest edge around the thumb pocket.
function deck(edge, t, h, x) {
  if (t < -65 || t > -29 || h < -17) return x;
  const [y, w] = edge(t),
    d = y - clearance - h;
  const slope = 0.3 - 0.46 * ease((t + 50) / 17);
  const skin = -w + 0.17 + slope * d + 0.004 * d * d;
  return mix(
    x,
    skin,
    ease((t + 65) / 10) * ease((-t - 29) / 10) * ease((h + 17) / 11)
  );
}
export function scallop(net, edge, lower = false, tangent = [], guide) {
  const knots = (length, first, last, n) =>
    Array.from(
      { length: (last - first) * (n - 1) },
      (_, j) =>
        (first + Math.floor(j / (n - 1)) + ((j % (n - 1)) + 1) / n) /
        (length - 3)
    );
  return {
    u: knots(net.length, 3, 24, 12),
    v: knots(net[0].length, 0, lower ? 4 : 6, lower ? 24 : 9),
    shape(p, R, C) {
      const original = p.slice();
      for (let i = lower ? 2 : 1; i < R - (lower ? 2 : 1); i++) {
        const a = 3 * i * C;
        const U = (p[a + 2] - 3.9) * c + (p[a + 1] - 39.55) * s;
        const V = (p[a + 1] - 39.55) * c - (p[a + 2] - 3.9) * s;
        const [key, half] = edge(U);
        const run =
          ease((U + 62) / 8) * ease((-U - 26) / 8) * ease((V + 4.9) / 1.45);
        const rise = key - clearance - V;
        const shift = -half + 0.17 - p[a];
        for (let j = 0; j < C - 1; j++) {
          const k = 3 * (i * C + j),
            x = p[k],
            y = p[k + 1],
            z = p[k + 2];
          let t = (z - 3.9) * c + (y - 39.55) * s,
            h = (y - 39.55) * c - (z - 3.9) * s;
          if (lower) continue;
          if (t > -16.35 && t < -12 && h > -4.7) {
            t = -16.35;
            const corner = local(t, h, x);
            p[k + 1] = corner[1];
            p[k + 2] = corner[2];
          }
          const d = distance(t, h);
          const influence = run * ease(1 - j / (C - 1));
          if (influence > 0) {
            h += rise * influence;
            p[k] += shift * influence;
            p[k + 1] += c * rise * influence;
            p[k + 2] -= s * rise * influence;
            if (run >= 0.9999) continue;
          }
          if (t < -14 && t > -53 && h > -0.95 && x < -22) {
            const [lip, w] = edge(t);
            const stop = lip - clearance;
            const gain =
              ease((t + 50) / 10) *
              ease((h + 0.98) / 3) *
              ease((-t - 14) / 1.87) *
              ease((-x - 22) / 2.6);
            const atEdge = j === 0 ? stop : Math.min(h, stop - 0.08);
            const delta = Math.max(0, stop - atEdge);
            const body = w - 0.17 + 0.144 * delta + 0.012 * delta ** 2;
            const wt =
              j === 0 && h > 0 && t < -25
                ? 1
                : (1 - run) * gain * ease((h + 1.1) / 3.4);
            const pos = local(t, mix(h, atEdge, wt), mix(p[k], -body, wt));
            p[k] = pos[0];
            p[k + 1] = pos[1];
            p[k + 2] = pos[2];
            if (h > 2.5 || j === 0) continue;
          }
          if (!j) continue;
          const envelope =
            smooth((-t - 13.9) / 2.15) *
            smooth((t + 37.9) / 6.5) *
            smooth((h + 16.1) / 9.2);
          const blend = envelope * smooth((7.3 - d) / 4.75);
          const target = -width(t) + 0.425 + 1.07 * smooth((d + 0.36) / 3.72);
          p[k] += blend * (target - x) * (1 - ease((h + 0.7) / 3.2));
        }
        for (let j = 0; j < C; j++) {
          const k = a + 3 * j,
            y = p[k + 1] - 39.55,
            z = p[k + 2] - 3.9;
          const t = z * c + y * s,
            h = y * c - z * s;
          const pole = -p[k];
          p[k] = deck(edge, t, h, p[k]);
          if (
            t >= -42 &&
            t <= -15.6 &&
            h <= 5 &&
            (j > 0 || lower || (t > -16.7 && h < -0.05))
          )
            p[k] = -chassisSection(t, h, edge, -p[k]);
          const follow = lower ? 1 - ease(j / 6) * ease((-h - 9) / 7) : 1;
          p[k] = mix(p[k], -shelf(t, h, -p[k], "gray"), follow);
          if (!lower) wing(p, k, t, h, pole, "gray", j);
        }
        if (!lower) bridgeRim(p, a, C);
        returnNet(p, original, i, C, lower);
        casing(p, a, C, lower, edge);
        shoulder(p, original, i, C, lower, guide);
        jointPoles(p, i, C, lower, tangent);
      }
    },
  };
}

// Both panel edges and the rocker datum are in the same axle frame.
const start = -26,
  top = -5.12,
  radius = 6.15;
export const distance = depth;
export const sideTarget = (t, h) => -land(t, h);
export function thumbRail(t, h, x) {
  const w =
    smooth((t + 36.6) / 6.9) *
    ease((17.15 - t) / 10.15) *
    smooth((h + 21) / 10) *
    smooth((-h - 2.5) / 1.7) *
    smooth((-x - 23.4) / 2);
  const turn =
    ease((t + 34) / 1.7) *
    ease((-t - 25) / 5) *
    ease((h + 25) / 7) *
    ease((-h - 4.4) / 1.6);
  return mix(x, -land(t, h), Math.max(turn, w));
}
export function edgeNet(shell, rim) {
  const path = [
    [-16.39, -1.44],
    [-16.31, -5.09],
    [-16.35, top],
    [-22, top],
    [start, top],
    [-29.36, top],
    [-32.25, -7.79],
    [-32.25, -11.5],
    [-31.74, -16.1],
  ];
  path.forEach(([t, h], j) => {
    const i = j + 13;
    const w = smooth((j + 0.35) / 1.33);
    const x =
      j === 0
        ? -28.55
        : rim[i][0][0] * (1 - w) + (-width(t) + 0.44 - flare(h)) * w;
    const angle = Math.max(0, (j - 4) * 0.45);
    const a = Math.sin(angle) * 0.082,
      b = Math.cos(angle) * 0.082;
    rim[i][0] = local(t - a, h + b, x);
    shell[i][0] = local(t + a, h - b, x + 0.025);
  });
  // Feed the inner rows through the bend without doubling back across
  // the first isocurve. Each station advances toward the rear of the grip.
  const flow = [
    [
      [-25, -4.0],
      [-25.2, -2.2],
      [-25.3, -0.3],
    ],
    [
      [-27.2, -4.28],
      [-26.8, -2.75],
      [-26.4, -1.15],
    ],
  ];
  flow.forEach((stations, i) =>
    stations.forEach(([t, h], k) => {
      const row = shell[16 + i];
      row[k + 1] = local(t, h, row[k + 1][0]);
    })
  );
  // Keep adjacent stations spaced along the bend in the same (t,q) frame.
  const web = [
    [
      [-29.18, 5.82],
      [-27.72, 4.38],
      [-26.62, 2.58],
    ],
    [
      [-30.04, 8.95],
      [-28.15, 7.95],
      [-26.28, 5.74],
    ],
    [
      [-29.53, 13.22],
      [-27.35, 12.25],
      [-25.35, 10.24],
    ],
    [
      [-28.9, 19.65],
      [-26.41, 18.47],
      [-24.46, 15.42],
    ],
    [
      [-27.03, 28.61],
      [-24.68, 25.15],
      [-22.81, 20.44],
    ],
    [
      [-25.65, 35.65],
      [-23.52, 30.12],
      [-21.59, 24.16],
    ],
    [
      [-24.39, 41.18],
      [-22.46, 34.78],
      [-20.19, 26.87],
    ],
  ];
  web.forEach((station, i) =>
    station.forEach(([t, q], k) => {
      const row = shell[i + 18];
      const w = section(t, q);
      row[k + 1] = local(t, w - 29 - q, -w);
    })
  );
  returnGuides(rim, local);
}

// Narrow saddle below the axle. Its lower edge continues the housing seam.
export function wheelSeat(surface) {
  const lands = [
    [-5.12, 0],
    [-5.04, 0.012],
    [-4.87, 0.05],
    [-4.53, 0.74],
    [-4.31, 2.48],
    [-4.11, 3.22],
    [-2.95, 3.47],
    [0, 3.52],
    [3.93, 3.51],
    [4.19, 2.97],
    [4.36, 1.79],
    [4.58, 1.38],
    [4.83, 1.48],
  ];
  const seat = Array.from({ length: 46 }, (_, i) => {
    const t = -16.09 + (i / 45) * 18.31;
    return lands.map(([h, v]) => local(t, h, -width(t) + 0.38 + v));
  });
  surface("seal", seat, 96, 48, 1);
}

export function shelfSeam(net) {
  const u = [];
  for (let span = 12; span < 25; span++)
    for (let j = 1; j < 12; j++) u.push((span + j / 12) / (net.length - 3));
  return {
    u,
    v: [0.5],
    shape(p, R, C) {
      for (let k = 0; k < p.length; k += 3) {
        const y = p[k + 1] - 39.55,
          z = p[k + 2] - 3.9,
          t = c * z + s * y,
          h = c * y - s * z;
        const pole = -p[k];
        p[k] =
          -shelf(t, h, -p[k], "seam") +
          0.41 * ease((-t - 32) / 4) * ease((t + 53) / 9) * ease((h + 5) / 4);
        wing(p, k, t, h, pole, "seam");
      }
    },
  };
}
