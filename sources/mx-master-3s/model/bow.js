import { anchored as foreDelta } from "./fore.js";
import { seamStrip } from "./sidewall.js";
import { socket } from "./socket.js";
import { sole } from "./sole.js";
import { ease } from "./frame.js";
import { heights } from "./bow-guides.js";
import { floorHeight } from "./underbody.js";
function knots(length, first, end, n) {
  const list = [];
  for (let i = first; i < end; i++)
    for (let j = 1; j < n; j++) list.push((i + j / n) / (length - 3));
  return list;
}
function cubic(p, t) {
  const u = 1 - t;
  return (
    p[0] * u ** 3 + 3 * p[1] * u * u * t + 3 * p[2] * u * t * t + p[3] * t ** 3
  );
}
function span(p, t) {
  const u = 1 - t;
  return (
    p[0] * u ** 5 +
    5 * p[1] * t * u ** 4 +
    10 * p[2] * t * t * u ** 3 +
    10 * p[3] * t ** 3 * u * u +
    5 * p[4] * t ** 4 * u +
    p[5] * t ** 5
  );
}
// A single Bezier sheet in an oblique frame. Its height stays single-valued
// from the front panel to the thumb ledge, including across the patch boundary.
function rise(x, y, z) {
  const a = -z + 0.65 * y,
    b = -x * (1 + y / 20);
  const w = ease((a - 32) / 19) * ease((43 - b) / 22) * ease((10.8 - x) / 10);
  if (!w) return 0;
  const q =
    cubic(
      heights.map((row) => span(row, b / 100 + 0.5)),
      (a - 25) / 50
    ) - floorHeight;
  // Integral of quintic ease gives a level C2 landing on the centre plate.
  const width = 0.8,
    t = q / width;
  const h =
    q <= 0
      ? 0
      : q >= width
      ? q - width / 2
      : width * t ** 4 * (2.5 + t * (t - 3));
  return (floorHeight + h - y) * w;
}
export function bow(id, net, lower, initial, probe) {
  if (id === 1 && !lower) return initial;
  const L = net.length,
    K = net[0].length;
  const u =
    id === 2
      ? knots(L, 0, L - 3, 6)
      : id === 0
      ? knots(L, 0, 3, 12)
      : knots(L, 0, L - 3, 12);
  const v = lower
    ? [...(id === 0 ? [] : knots(K, 0, 4, 24)), ...knots(K, 4, 7, 9)]
    : id === 0
    ? [0.5 / 54]
    : [0.5 / 54, ...knots(K, 0, 6, 9)];
  function shape(p, R, C) {
    if (probe) {
      probe(id, lower, R, C, p);
      return;
    }
    if (id === 1) return sole(p, R, C, id);
    const start = p.slice();
    // Edge handles use the directional derivative at the edge. Both sides
    // retain the original parametric speed ratio after changing the guide.
    function delta(i, j) {
      const k = (i * C + j) * 3;
      const l =
        id !== 2 && i === 1
          ? k - C * 3
          : id !== 0 && i === R - 2
          ? k + C * 3
          : lower && j === 1
          ? k - 3
          : !lower && j === C - 2
          ? k + 3
          : k;
      function at(t) {
        const coord = (m) => start[l + m] + t * (start[k + m] - start[l + m]);
        const x = coord(0),
          y = coord(1),
          d =
            rise(x, y, coord(2)) *
            ease((-x - 11) / 12) *
            (lower ? ease((j - 1) / 62) : 0);
        const z = coord(2);
        function anchored() {
          const b = l - (l % (C * 3)),
            a = k - (k % (C * 3));
          const pole = (r) => start[b + r] + t * (start[a + r] - start[b + r]);
          return foreDelta(x, y, z, [pole(0), pole(1), pole(2)]);
        }
        const q = lower ? anchored() : 0;
        const u =
          lower && id >= 2
            ? ease((x + 11) / 4) *
              ease((y - coord(2) - 38) / 10) *
              ease((j - 1) / 26)
            : 0;
        return [
          ((-x * d) / (20 + y + d)) * (1 - u),
          d * (1 - u) + q,
          0.65 * d * (1 - u) + q,
        ];
      }
      const e = 1e-4;
      if (l === k) return at(0);
      const a = at(0),
        b = at(e),
        c = at(-e);
      return a.map((d, k) => d + (b[k] - c[k]) / (2 * e));
    }
    for (let i = 0; i < R; i++)
      for (let j = 0; j < C; j++) {
        const k = (i * C + j) * 3,
          [dx, d, dz] = delta(i, j);
        p[k] += dx;
        p[k + 1] += d;
        p[k + 2] += dz;
      }
    if (lower) sole(p, R, C, id);

    if (lower && id === 3) socket(p, R, C);
  }
  if (id === 2 && !lower) return seamStrip(L);
  return { u, v, shape, prior: initial };
}
