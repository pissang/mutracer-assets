import { screwSeat } from "./socket.js";
// In plan, each corner is shared by adjacent rails at its bisector.
// A constant-width rolled edge connects those rails to four straight
// boundaries of a gridded face. No edge loop collapses to a point.
const pi = Math.PI;
function rim(x, z, w, l, front, back, offset, s) {
  const X = w / 2 - offset,
    Z = l / 2 - offset;
  const rf = front - offset,
    rb = back - offset;
  const c = [
    [X - rb, Z - rb, rb],
    [-X + rb, Z - rb, rb],
    [-X + rf, -Z + rf, rf],
    [X - rf, -Z + rf, rf],
  ];
  const list = [];
  function arc(k, start) {
    const [a, b, r] = c[k % 4];
    for (let j = 0; j <= 6; j++) {
      const t = (k * pi) / 2 + ((j / 6 + start) * pi) / 4;
      const radius = r * (j === 0 || j === 6 ? 1 : 1.0029);
      list.push([x + a + Math.cos(t) * radius, z + b + Math.sin(t) * radius]);
    }
  }
  arc(s, 1);
  const a = list.at(-1);
  arc(s + 1, 0);
  const b = list[7];
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.45);
  const chord = [];
  for (let i = 1; i < n; i++)
    chord.push(a.map((v, k) => v + ((b[k] - v) * i) / n));
  list.splice(7, 0, ...chord);
  return list;
}
function greville(i, n) {
  const knot = (k) => Math.min(1, Math.max(0, k / (n - 3)));
  return (knot(i - 2) + knot(i - 1) + knot(i)) / 3;
}
export function shoes(lower) {
  function pad(mat, x, z, w, l, rf, rb, face, round, depth, bounds = null) {
    round = Math.min(round, 0.82 * depth);
    const build = (net, ...args) => {
      if (x > 20)
        net = net.map((row) =>
          row.map(([u, y, v]) => [
            u + 0.76 * (1 - ((v - z) / (l * 0.5)) ** 2),
            y,
            v,
          ])
        );
      lower(mat, net, ...args);
    };
    const plane = face + depth;
    const midX = w / 2 - 0.39 * Math.max(rf, rb) - round,
      midZ = l / 2 - 0.39 * Math.max(rf, rb) - round;
    const corners = [
      [midX, midZ],
      [-midX, midZ],
      [-midX, -midZ],
      [midX, -midZ],
    ];
    const layers = [
      [0, plane],
      [0, face + round],
      [0.025 * round, face + 0.45 * round],
      [0.44 * round, face + 0.04 * round],
      [round, face],
    ];
    const nx = Math.max(26, Math.ceil(w * 3)),
      nz = Math.max(26, Math.ceil(l * 3));
    let side;
    for (let s = 0; s < 4; s++) {
      const net = layers.map(([d, h]) =>
        rim(x, z, w, l, rf, rb, d, s).map(([u, v]) => [u, h, v])
      );
      const row = net.at(-1);
      const a = corners[s],
        b = corners[(s + 1) % 4];
      for (const t of [0.09, 0.52, 1]) {
        net.push(
          row.map(([u, y, v], i) => {
            const r = greville(i, row.length);
            const q = (k) => a[k] + (b[k] - a[k]) * r;
            return [u + t * (x + q(0) - u), y, v + t * (z + q(1) - v)];
          })
        );
      }
      if (s === 3) side = net.at(-1);
      build(net, 12, s % 2 ? nz : nx, -1);
    }
    const planeNet = side.map(([, , v]) =>
      Array.from({ length: 4 }, (_, j) => [x + midX * (j / 1.5 - 1), face, v])
    );
    build(planeNet, nz, nx, -1, 0, null, bounds);
  }
  const capsule = (mat, x, z, w, l, y, round, depth) => {
    const r = 0.485 * Math.min(w, l);
    pad(mat, x, z, w, l, r, r, y, round, depth);
  };
  for (const [x, z, w, l] of [
    [-36.65, 15.1, 9.45, 37.5],
    [22.91, 15.2, 5.63, 37.8],
  ]) {
    capsule("seal", x, z, w + 0.46, l + 0.46, -0.755, 0.08, 1.9);
    capsule("skate", x, z, w, l, -1.22, 0.34, 0.52);
  }
  for (const s of [-1, 1]) {
    const z = s * 41.44;
    const arc = (mat, w, l, y, round, depth) => {
      const a = w / 2 - 0.12,
        b = 0.67;
      pad(mat, 0, z, w, l, s < 0 ? a : b, s < 0 ? b : a, y, round, depth);
    };
    arc("seal", 22.8, 12.16, -0.75, 0.08, 2.2);
    arc("skate", 22.35, 11.7, -1.22, 0.34, 0.55);
  }
  capsule("seal", 0, -53.15, 3.9, 3.9, screwSeat - 0.19, 0.09, 0.91);
  capsule("rim", 0, -53.15, 3.37, 3.37, screwSeat - 0.28, 0.23, 0.16);
  capsule("seal", 0, -53.15, 1.46, 1.46, screwSeat - 0.31, 0.08, 0.1);
  const slots = [
    [-23, 6.55, 9.55],
    [1.25, 6.65, 9.48],
    [25.75, 6.8, 6.8],
  ];
  capsulePanel();
  function capsulePanel() {
    pad("seal", 0, 0, 22.85, 70.54, 0.86, 0.86, -0.73, 0.05, 0.76);
    pad(
      "housing",
      0,
      0,
      22.37,
      70.05,
      0.69,
      0.69,
      -0.91,
      0.18,
      0.24,
      slots.map(([z, w, l]) => [0, w, z - l / 2, z + l / 2, w * 0.48, 0, 0, 0])
    );
  }
  for (const [z, w, l] of slots) {
    capsule("rim", 0, z, w - 0.47, l - 0.47, -0.855, 0.16, 0.15);
  }
  capsule("seal", 0, -23, 5.13, 8.02, -0.89, 0.12, 0.13);
  capsule("switch", 0, -23.92, 4.61, 5.28, -1.11, 0.37, 0.24);
  capsule("seal", 0, 1.25, 4.9, 7.8, -0.926, 0.18, 0.12);
  capsule("base", 0, 1.25, 4.4, 6.83, -0.997, 0.24, 0.13);
  capsule("seal", 0, 1.25, 3.76, 2.73, -1.04, 0.14, 0.1);
  capsule("switch", 0, 25.75, 5.17, 5.17, -1.09, 0.28, 0.27);
}
