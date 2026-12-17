import { hoop } from "./hoop.js";
import { mount } from "./patch.js";
import { splitRim } from "./lip.js";
import { mouse } from "./jobs.js";
export function plan(level) {
  const materials = [],
    alignment = [];
  const { jobs: pieces, net, steps } = mouse(level);
  const jobs = pieces.map(({ m, align, ...job }) => {
    alignment[job.id] = align;
    materials[job.id] = m;
    return job;
  });
  function prepare({ id, parts }) {
    for (const part of parts) {
      part.m = materials[id];
      if (id === 0) mount(part, net, steps, hoop);
      if (alignment[id]) {
        slope(part, alignment[id]);
        if (alignment[id] !== "cap") channel(part);
      }
      if (id !== 0) continue;
      const p = part.p,
        count = p.length / 3;
      part.u = new Float32Array(count * 2);
      for (let k = 0; k < count; k++) {
        const x = p[k * 3],
          y = p[k * 3 + 1],
          z = p[k * 3 + 2];
        // Tilt the texture plane around the heel to keep its return visible.
        const f = Math.min(1, Math.max(0, (z + 9) / 46));
        const wrap = f * f * (3 - 2 * f);
        // Round the two projection transitions through the thumb cove.
        const grip =
          y +
          0.31 * (x + 21 - Math.hypot(x + 21, 7)) +
          0.375 * (x + 16 + Math.hypot(x + 16, 7));
        const u = z + 0.47 * (22 - y) * wrap;
        part.u[2 * k] = (u + 65) / 140;
        const fan =
          ribOffset(x, y, z) * wrap +
          (1 - wrap) * (9 - z + Math.hypot(9 - z, 6)) * 0.0695;
        const v = grip + wrap * (0.91 * x + 0.48 * y + 27 - grip) + fan;
        part.u[2 * k + 1] = (grooves(x, y, z, u, v) + 20) / 130;
      }
    }
    if (id === 0) parts.unshift(...splitRim(parts[0]));
    return parts;
  }
  return { jobs, prepare };
}

// The first flute runs just below the two switches before easing
// into the palm. Spacing follows the height of the guide on the wall.
function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
function grooves(x, y, z, u, v) {
  if (x >= -3 || z <= -22 || z >= 55) return v;
  const guide = 23.6 + 14.15 * ease((z + 6.6) / 41.8);
  const h = y - guide;
  const w =
    ease((-3 - x) / 15) *
    ease((z + 22) / 14) *
    ease((55 - z) / 19) *
    ease((h + 19) / 18) *
    ease((21 - h) / 20);
  // Inverse of the upper groove phase in the texture plane.
  const top = 23.71 + u * (0.1995 + u * (0.00276 + 0.000026 * u));
  return v + (top + h * (1.01 - 0.04 * ease((z + 4) / 31)) - v) * w;
}

// Smooth corrections in shell space fitted to the rear and side groove paths.
// Each sample carries its position and a transverse displacement in mm.
const guides = [
  [-22.2, 29.0, 9.4, -7.271],
  [-22.4, 31.9, 16.9, -2.313],
  [-21.5, 33.6, 24.8, 4.244],
  [-18.7, 34.0, 32.6, 5.411],
  [-15.5, 33.5, 40.1, 3.02],
  [-11.6, 32.3, 47.2, 4.856],
  [-6.0, 30.5, 53.2, 9.241],
  [1.0, 28.9, 57.0, 4.035],
  [-27.3, 17.5, 9.4, 3.7],
  [-27.0, 19.6, 17.2, 3.812],
  [-26.0, 21.4, 25.1, 1.545],
  [-24.2, 22.6, 33.0, -1.017],
  [-21.8, 23.3, 40.9, -3.369],
  [-19.0, 23.3, 48.4, -4.51],
  [-41.3, 8.2, 9.4, -2.291],
  [-37.0, 10.3, 16.1, -2.085],
  [-34.7, 12.0, 23.6, -1.923],
  [-33.4, 13.2, 31.5, -0.916],
  [-31.7, 14.0, 39.4, 1.406],
  [-26.0, 18.1, -0.7, 2.873],
  [-17.6, 45.3, 28.6, -1.049],
  [-13.2, 43.2, 35.2, -2.279],
  [-6.0, 46.2, 37.4, -6.228],
  [-0.2, 42.9, 42.3, -5.487],
  [5.5, 38.6, 46.4, -4.09],
  [11.9, 34.1, 48.4, -7.899],
  [3.4, 49.0, 32.5, 4.475],
  [8.9, 44.8, 36.8, 4.385],
  [14.6, 39.9, 39.9, 3.337],
  [20.1, 33.9, 39.7, 1.571],
  [-33.9, 11.3, 4.3, 0.618],
  [-40.7, 9.2, 28.1, 0.24],
];
function ribOffset(x, y, z) {
  if (z <= -19 || x >= 35) return 0;
  let sum = 0;
  for (let i = 0; i < guides.length; i++) {
    const g = guides[i],
      a = x - g[0],
      b = y - g[1],
      c = z - g[2];
    sum += g[3] * Math.exp(-(a * a + b * b + c * c) / 460);
  }
  const t = Math.min(1, (z + 19) / 19, (35 - x) / 10);
  return sum * t * t * (3 - 2 * t);
}

// The front of the wheel opening and the mode switch follow the same
// transverse rake. Return to the undistorted crown outside the centre strip.

function slope({ p, n }, kind) {
  const key = kind === "button";
  const taper = kind === "cap" || kind === "body";
  const rise = key ? -0.038 : 0.049;
  const rake = 0.094;
  for (let j = 0; j < p.length; j += 3) {
    const x = p[j],
      z = p[j + 2];
    const t = taper ? Math.min(1, (11 - Math.abs(x)) / 3) : 1;
    const near = (z + 59) / 7;
    const far = kind === "cap" ? (-39 - z) / 6 : (-2 - z) / 5;
    const u = taper ? Math.min(1, near, far) : 1;
    if (t <= 0 || u <= 0) continue;
    const w = t * t * (3 - 2 * t),
      v = u * u * (3 - 2 * u);
    const dx = (w - 2 * Math.abs(x) * t * (1 - t)) * v;
    const dz =
      x *
      w *
      6 *
      u *
      (1 - u) *
      (near < far ? 1 / 7 : kind === "cap" ? -1 / 6 : -1 / 5);
    p[j + 2] += rake * x * w * v;
    p[j + 1] += rise * x * w * v;
    // Apply the inverse transpose of the local shear to the normal.
    const k = (rise * n[j + 1] + rake * n[j + 2]) / (1 + rake * dz);
    const a = n[j] - dx * k,
      c = n[j + 2] - dz * k;
    const l = Math.hypot(a, n[j + 1], c);
    n[j] = a / l;
    n[j + 1] /= l;
    n[j + 2] = c / l;
  }
}

// Shallow channel joining the wheel well and the mode switch. Share
// the depression across both substrates so the panel can blend into the shell.
function channel({ p, n }) {
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      z = p[i + 2];
    if (Math.abs(x) > 5.6 || z < -34 || z > -2) continue;
    const a = Math.min(1, Math.max(0, (5.6 - Math.abs(x)) / 2.75));
    const front = (z + 34) / 8,
      rear = (-2 - z) / 12;
    const b = Math.min(1, front, rear);
    const h = a * a * (3 - 2 * a),
      v = b * b * (3 - 2 * b);
    const depth = 0.74;
    p[i + 1] -= depth * h * v;
    const k = 6 * depth * n[i + 1];
    const nx = n[i] - (k * v * a * (1 - a) * Math.sign(x)) / 2.75;
    const nz =
      n[i + 2] + k * h * b * (1 - b) * (front < rear ? 1 / 8 : -1 / 12);
    const l = Math.hypot(nx, n[i + 1], nz);
    n[i] = nx / l;
    n[i + 1] /= l;
    n[i + 2] = nz / l;
  }
}
