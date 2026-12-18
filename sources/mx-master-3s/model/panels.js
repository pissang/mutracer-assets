import { primary } from "./primary.js";
export function panels(surface, { p, n }, V) {
  const crowns = primary(surface);
  const strip = Array.from({ length: 12 }, (_, i) =>
    Array.from({ length: 4 }, (_, j) => {
      const a = 132 + i,
        b = 8 + j,
        k = (a * (V + 1) + b) * 3;
      return [0, 1, 2].map((d) => p[k + d] + 0.115 * n[k + d]);
    })
  );
  surface("key", strip, 24, 6);
  return crowns;
}
