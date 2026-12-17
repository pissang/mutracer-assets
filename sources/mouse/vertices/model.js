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
      part.u = new Float32Array(count * 2);
      for (let k = 0; k < count; k++) {
        const x = p[k * 3],
          y = p[k * 3 + 1],
          z = p[k * 3 + 2];
        part.u[2 * k] = (z + 65) / 130;
        part.u[2 * k + 1] =
          (y + 0.52 * Math.min(0, x + 21) + Math.max(0, x + 16) * 3 + 20) / 200;
      }
    }
    return parts;
  }
  return { jobs, prepare };
}
