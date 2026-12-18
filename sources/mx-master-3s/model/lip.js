import { mix, ease, s, c } from "./frame.js";
// The two open edges are evaluated on the finished NURBS, before any trimming.
export function borders() {
  const count = 1040;
  let shell, base;
  function read(cb) {
    return { count, accept: cb };
  }
  function at(q, i) {
    return q.subarray(12 * i, 12 * i + 3);
  }
  function guide(u) {
    function outer(i) {
      const A = at(shell, i);
      const T = Array.from(at(shell, i + 1), (x, k) => x - at(shell, i - 1)[k]);
      const N = Array.from(shell.subarray(i * 12 + 3, i * 12 + 6));
      if (N[0] > 0) for (let d = 0; d < 3; d++) N[d] *= -1;
      const R = T.map(
        (_, k) =>
          T[(k + 1) % 3] * N[(k + 2) % 3] - T[(k + 2) % 3] * N[(k + 1) % 3]
      );
      const L = Math.hypot(...R),
        M = Math.hypot(...N);
      return Array.from(A, (x, k) => x + (0.4 * R[k]) / L - (0.17 * N[k]) / M);
    }
    const j = (u - 1) * 20,
      i = Math.floor(j),
      v = outer(i + 1);
    return outer(i).map((x, k) => mix(x, v[k], j - i));
  }
  function section(i) {
    const u = i / 20 + 1,
      A = at(shell, i),
      B = at(base, i);
    const f = ease((u - 15.05) / 1.25) * ease((23.9 - u) / 2.4);
    const D = Array.from(B, (x, k) => x - A[k]),
      length = Math.hypot(...D);
    const T = Array.from(at(shell, i + 1), (x, k) => x - at(shell, i - 1)[k]);
    const N = Array.from(shell.subarray(i * 12 + 3, i * 12 + 6));
    if (N[0] > 0) for (let d = 0; d < 3; d++) N[d] *= -1;
    const R = T.map(
      (_, k) =>
        T[(k + 1) % 3] * N[(k + 2) % 3] - T[(k + 2) % 3] * N[(k + 1) % 3]
    );
    const top = ease((19.7 - u) / 1.4);
    const dt = c * T[2] + s * T[1],
      dh = c * T[1] - s * T[2];
    const flat = [0, -dt * c + dh * s, dh * c + dt * s];
    for (let d = 0; d < 3; d++) R[d] = mix(R[d], flat[d], top);
    const size = Math.hypot(...R);
    const cover = Math.max(0.1, 1 - 0.18 / length);
    const side = Math.min(0.26, length * 0.34, cover * length * 0.46);
    const point = (q, r) =>
      Array.from(A, (x, k) => x + q * D[k] + (side * r * R[k]) / size);
    const share = f * cover;
    const wall = [
      [0, 0],
      [0, 0.45],
      [0.21, 0.92],
      [0.6, 0.78],
      [0.92, 0.22],
      [1, -0.06],
    ].map(([q, r]) => point(q * share, r * f));
    return {
      wall,
      slot: [
        wall.at(-1),
        point(share + 0.18 * (1 - share), -0.13 * f),
        point(0.98, -0.1 * f),
        Array.from(B),
      ],
    };
  }
  return {
    guide,
    shell: read((q) => (shell = q)),
    base: read((q) => (base = q)),
    close(form) {
      const shape = form.shape;
      form.shape = (p, R, C) => {
        shape(p, R, C);
        for (let i = 0; i < R; i++) {
          const u = 13 + (i - 13) / 12;
          if (u <= 14 || u >= 24.8) continue;
          const f = ease((u - 14) / 0.6) * ease((24.8 - u) / 0.8);
          const k = (u - 1) * 20,
            l = Math.floor(k);
          const a = section(l).slot,
            b = section(l + 1).slot;
          for (let j = 0; j < C; j++)
            for (let d = 0; d < 3; d++) {
              const index = 3 * (i * C + j) + d;
              const value = (slot) =>
                j === 0
                  ? slot[0][d]
                  : j === C - 1
                  ? slot.at(-1)[d]
                  : mix(slot[1][d], slot[2][d], (j - 1) / (C - 3));
              p[index] = mix(p[index], mix(value(a), value(b), k - l), f);
            }
        }
      };
      return form;
    },
    net: () => Array.from({ length: 171 }, (_, i) => section(284 + i).wall),
  };
}
