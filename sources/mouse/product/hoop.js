import { widthAt, land as landWidth } from "./loft.js";
import { tilt, lean } from "./bezel.js";
const C = Math.cos(tilt),
  S = Math.sin(tilt),
  L = Math.tan(lean);
const blend = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const sat = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
function world(t, h, d) {
  return [L * h - d, 44 + C * h - S * t, 5.63 + S * h + C * t];
}
// Distances along the wheel axle. A half turn joins the two runs.
// The lower run has more stations to follow the key land and the bend.
const center = 10.12;
const top = [-21, -18.3, -15.8, -12.7, -9.9, -7.2, -4.6, -2, 1, 4.2, 7.2];
const bottom = [
  9.15, 8.15, 7.1, 5.94, 4.6, 3, 1.3, -0.55, -2.52, -4.6, -6.65, -8.62, -10.61,
  -12.6, -14.55, -16.48, -18.37, -20.2, -22, -23.8, -25.65,
];
// All six rails use the same normal in the switch plane. In order
// from outside in: shoulder, roll, crest, rim, seat and well.
function section(j) {
  const a = ((j - 11) * Math.PI) / 14;
  const t = j < 11 ? top[j] : j > 25 ? bottom[j - 26] : center;
  const dx = j < 11 || j > 25 ? 0 : Math.sin(a),
    dy = j < 11 ? 1 : j > 25 ? -1 : Math.cos(a);
  const w = (1 - dy) / 2;
  const front = ease((-t - 7) / 20);
  const back = ease((t + 9) / 17);
  const face = 26.73 + 0.72 * (1 - back);
  const crest = 28.83 - 0.78 * back - 0.14 * dx;
  const rise = -1.36 * w * ease((-t - 11) / 14);
  const depth =
    crest -
    (0.15 + 0.31 * w) * front -
    0.36 * w * back -
    w * (0.86 - 0.76 * back);
  const r = 5.42 - 0.11 * dy;
  const path = (radius, d) => world(t + dx * radius, dy * radius - rise, d);
  return [
    path(r + 2.45, depth - 1.45 - w * 1.8),
    path(r + 1.07 + 0.93 * w, depth - 0.25 - 0.35 * w + 0.12 * dx),
    path(r + 0.7 + 0.31 * w, depth + 0.08 - 0.31 * w),
    path(r + 0.26 - 0.055 * (1 - w) - 0.41 * w * front, depth + 0.08),
    path(r - 0.23 - w * front, face - 0.24 - 1.86 * w * front),
    path(r - 1.9 - 0.91 * w * front, face - 0.12 - 1.13 * w * front),
  ];
}
export function hoop({
  points,
  vertex,
  face,
  grid,
  lines,
  first,
  last,
  up,
  down,
}) {
  for (let k = 39; k <= down; k++)
    lines.push(grid.slice(first - 5, first + 1).map((row) => row[k]));
  const outer = [];
  for (let i = first; i < last; i++) outer.push(grid[i][up]);
  for (let k = up; k < down; k++) outer.push(grid[last][k]);
  for (let i = last; i >= first; i--) outer.push(grid[i][down]);
  const rings = [outer];

  const columns = outer.map((id, j) => {
    const col = [id],
      sectionPoints = section(j);
    const left = j < 11,
      idx = left ? j : outer.length - 1 - j;
    for (let k = 1; k <= 6; k++) {
      const firstId = grid[first][left ? up + k : down - k];
      let p = sectionPoints[k - 1];
      if (k === 1) {
        const base = points[id];
        const crown = blend(base, sectionPoints[1], 0.62);
        const shoulder = ease((j - 7) / 5) * ease((20 - j) / 4);
        crown[1] += shoulder * (0.06 - 0.36 * ease((j - 11) / 5));
        const [, y, z] = base;
        const t0 = C * (z - 5.63) - S * (y - 44);
        const t1 = C * (p[2] - 5.63) - S * (p[1] - 44);
        const t = t0 * 0.34 + t1 * 0.66;
        const land = world(t, -8.37 + 1.22 * ease((-t - 11) / 13), 0);
        land[0] = -widthAt(land[1], land[2]);
        // A common shoulder tangent continues over the cap. The crown
        // and the flank share the same intermediate row at the tip.
        const roll = sectionPoints[1];
        const join = blend(base, roll, 0.61);
        join[0] -= 0.16;
        join[1] += 0.14;
        const arc = blend(crown, join, ease((j - 10) / 5));
        const level = ease((j - 20) / 6);
        arc[0] += (-widthAt(arc[1], arc[2]) - arc[0]) * level;
        p = blend(arc, land, ease((j - 22) / 8));
      }
      if (k === 2) {
        const w = ease((j - 20) / 6);
        p[0] += w * (-widthAt(p[1], p[2]) - p[0]);
      }
      if (!left && j >= 36) {
        const f = ease((j - 36) / 7);
        p[0] += (-landWidth(p[1], p[2]) - p[0]) * f;
      }
      const initial = points[firstId];
      if (idx < 4) {
        const step = left ? 2.56 : 1.9;
        const start = [
          initial[0] - (left ? 0.04 : 0) * idx,
          initial[1] - S * step * idx,
          initial[2] + C * step * idx,
        ];
        p = blend(start, p, ease(idx / 3.1));
      }
      if (!left && idx > 0 && idx < 4) {
        p[0] = -landWidth(p[1], p[2]);
      }
      col.push(idx === 0 ? firstId : vertex(p));
    }
    return col;
  });
  // Bridge the long span below the wheel with two longitudinal
  // rails. End the runs on the two short edges outside the switch.
  const begin = 21,
    end = 43;
  for (let k = 1; k <= 6; k++) {
    const ring = columns.map((c) => c[k]),
      prev = rings.at(-1);
    for (let j = 0; j < outer.length - 1; j++) {
      if (k === 1 && j >= begin && j < end) continue;
      face([prev[j], ring[j], ring[j + 1], prev[j + 1]]);
    }
    rings.push(ring);
  }
  bridgeLand({
    begin,
    end,
    outer,
    inner: rings[1],
    columns,
    points,
    lines,
    vertex,
    face,
  });
  // Close the recessed floor under the controls. Transition faces take
  // up the difference in sample counts inside the recess.
  const rim = rings.at(-1);
  const spine = [grid[first][37]];
  for (let k = 1; k <= 11; k++) {
    const t = top[k] ?? center;
    const f = 26.19 + 1.08 * ease((-t - 5) / 14);
    const v = vertex(world(t, 0, f));
    face([rim[k - 1], spine[k - 1], v, rim[k]]);
    spine.push(v);
  }
  let m = rim.length - 1;
  for (let k = 1; k < spine.length; k++) {
    const j = rim.length - 1 - Math.round((k * bottom.length) / 11);
    face([spine[k - 1], ...rim.slice(j, m + 1).reverse(), spine[k]]);
    m = j;
  }
  for (let j = 11; j < 25; j++) face([rim[j], spine.at(-1), rim[j + 1]]);
  lines.push(...rings, ...columns);
}
function bridgeLand({
  begin,
  end,
  outer,
  inner,
  columns,
  points,
  lines,
  vertex,
  face,
}) {
  const rows = [outer.slice(begin, end + 1)];
  for (const f of [0.36, 0.72]) {
    const row = [];
    for (let j = begin + 1; j < end; j++) {
      const base = points[outer[j]],
        upper = points[inner[j]];
      const p = blend(base, upper, f);
      const d = widthAt(p[1], p[2]);
      const u = ease((j - begin) / 3);
      p[0] += (-d - p[0]) * u;
      row.push(vertex(p));
    }
    rows.push(row);
    lines.push(row);
  }
  rows.push(inner.slice(begin, end + 1));
  for (let k = 0; k < 3; k++) {
    const a = rows[k],
      b = rows[k + 1];
    for (let i = 0; i < end - begin - 2; i++) {
      const u = i + (k === 0 ? 1 : 0),
        v = i + (k === 2 ? 1 : 0);
      face([a[u], b[v], b[v + 1], a[u + 1]]);
    }
  }
  for (const rev of [false, true]) {
    const l = rows.map((row) => (rev ? [...row].reverse() : row));
    const q = [l[0][1], l[0][0], l[3][0], l[3][1], l[2][0], l[1][0]];
    face(rev ? q.reverse() : q);
  }
  for (let j = begin + 1; j < end; j++)
    columns[j].splice(1, 0, rows[1][j - begin - 1], rows[2][j - begin - 1]);
}
