import { smoothCove } from "./smooth.js";
import { fairHeel } from "./patch.js";
import { splitRim } from "./lip.js";
import { mouse } from "./jobs.js";
export function plan(level) {
  const materials = new Map();
  const jobs = mouse(level).map(({ m, ...job }) => {
    materials.set(job.id, m);
    return job;
  });
  function prepare({ id, parts }) {
    for (const part of parts) {
      part.m = materials.get(id);
      if (id !== 0) continue;
      const p = part.p,
        count = p.length / 3;
      fairHeel(p, part.n);
      smoothCove(part);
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
        part.u[2 * k] = (z + 0.47 * (22 - y) * wrap + 65) / 140;
        const fan = ribOffset(x, y, z);
        part.u[2 * k + 1] =
          (grip + wrap * (0.91 * x + 0.48 * y + 27 - grip) + fan + 20) / 130;
      }
    }
    if (id === 0) parts.unshift(...splitRim(parts[0]));
    return parts;
  }
  return { jobs, prepare };
}

// Smooth corrections in shell space fitted to the rear and side groove paths.
// Each sample carries its position and a transverse displacement in mm.
const guides = [
  [-22.2, 29.0, 9.4, -3.439],
  [-22.4, 31.9, 16.9, -0.411],
  [-21.5, 33.6, 24.8, 5.143],
  [-18.7, 34.0, 32.6, 5.907],
  [-15.5, 33.5, 40.1, 4.161],
  [-11.6, 32.3, 47.2, 6.234],
  [-6.0, 30.5, 53.2, 8.268],
  [1.0, 28.9, 57.0, 1.889],
  [-27.3, 17.5, 9.4, -0.342],
  [-27.0, 19.6, 17.2, -0.9],
  [-26.0, 21.4, 25.1, 0.109],
  [-24.2, 22.6, 33.0, -1.252],
  [-21.8, 23.3, 40.9, -4.914],
  [-19.0, 23.3, 48.4, -5.423],
  [-41.3, 8.2, 9.4, -0.734],
  [-37.0, 10.3, 16.1, -0.673],
  [-34.7, 12.0, 23.6, 0.16],
  [-33.4, 13.2, 31.5, 0.622],
  [-31.7, 14.0, 39.4, -1.884],
  [-26.0, 18.1, -0.7, 1.401],
  [-17.6, 45.3, 28.6, -2.21],
  [-13.2, 43.2, 35.2, -2.659],
  [-6.0, 46.2, 37.4, -6.015],
  [-0.2, 42.9, 42.3, -3.188],
  [5.5, 38.6, 46.4, -2.56],
  [11.9, 34.1, 48.4, -5.92],
  [3.4, 49.0, 32.5, 2.189],
  [8.9, 44.8, 36.8, 3.159],
  [14.6, 39.9, 39.9, 2.027],
  [20.1, 33.9, 39.7, 1.175],
  [-33.9, 11.3, 4.3, 0.555],
  [-40.7, 9.2, 28.1, 3.141],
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
