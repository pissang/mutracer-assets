import { sideTarget } from "./relief.js";
import { local, c, s, ease, mix, clearance } from "./frame.js";

export const end = 9.8,
  centre = -0.18,
  radius = 4.94;
// Shared profile of the insert and rounded housing.
export function span(t, h) {
  const u = t + 16;
  return (
    27.97 + 0.032 * u - 0.00157 * u * u - (0.136 + 0.00044 * u) * (h - 4.76)
  );
}
// Elevation above the straight aperture. The end return is evaluated
// using the tangent station of the straight section, then wraps around.
export function crown(t) {
  const u = t + 16;
  return (
    7.468 +
    0.044 * u -
    0.0017 * u * u -
    0.000213 * Math.max(0, t + 4) ** 3 -
    0.012 * Math.max(0, t - 6) ** 2
  );
}
// Project the inserted poles to the crown, tangent round and outer draft.
// Use the same uncut surface to seat the return around the indicator.
export function shoulder(t, h, w, edge = false) {
  const dt = Math.max(t - end, 0),
    dh = h - centre,
    R = Math.max(0.01, Math.hypot(dt, dh));
  const b = dh / R;
  const d = R - radius;
  const A = Math.min(t, end);
  const dr = crown(t) - (centre + radius);
  const v = span(t, centre + radius) + 0.13;
  const delta = 0.031 + 0.099 * ease((A + 16) / 18);
  const slope =
    -0.052 + 0.132 * ease((A + 16) / 18) - 0.086 * ease((t - 1) / 13);
  const cornerW = v - delta * dr;
  const rise = h - centre - radius;
  const q = w - cornerW - 0.92 * (rise - dr);
  const r = 0.756 + 0.33 * ease((A + 16) / 21);
  const corner = ease((h - 0.2) / 4.55);
  let W = w,
    D = rise;
  if (q <= -r) {
    D = dr - slope * (w - cornerW);
  } else if (q >= r) {
    W = v - delta * rise;
  } else {
    const k = (q + r) / (2 * r);
    const du = -r / (1 + 0.92 * slope),
      dv = r / (0.92 + delta);
    W = cornerW + du * (1 - k) ** 2 + dv * delta * k * k;
    D = dr - du * slope * (1 - k) ** 2 - dv * k * k;
  }
  const cover = edge
    ? 1
    : ease((t + 16.1) / 0.43) *
      ease((w - 20.9) / 4.2) *
      ease((22.0 - t) / 7.75);
  const lip = ease((6.7 - d) / 5.9);
  const aw = cover * mix(lip, 1, corner);
  const expand = (D - rise) * corner * cover * ease((18 - t) / 7.5);
  W = mix(w, W, aw);
  const remote = span(t, h) + 0.13;
  W = mix(W, remote, cover * lip * (1 - corner));

  if (t > 0 && h < centre) {
    const down = ease((-b - 0.03) / 0.94);
    const aim = mix(
      -sideTarget(t, centre - radius - d),
      span(t, h) + 0.095 + 0.09 * d,
      ease((t - 5) / 6)
    );
    const amount =
      ease(t / 2) * ease((10.6 - t) / 5.4) * ease((5.1 - d) / 3.25) * down;
    W = mix(W, aim, amount);
  }
  // Set the receding shoulder from the natural longitudinal guides,
  // carrying the tangent off the insert before returning to the palm.
  if (!edge && t > 7) {
    const falloff = ease((23.6 - t) / 10.6) * ease((w - 19) / 5.6);
    const target = mix(w, remote, falloff);
    const band = ease((t - 7) / 5.8) * ease((h + 11.5) / 6.7);
    W = mix(W, target, band * ease((6.2 - h) / 3.6));
  }

  return [t, h + expand, W];
}
// Evaluate the outer isocurve of the same SMLib skin used for the left key.
export function sampleEdge(surface, parts, net) {
  const N = 400;
  const { p } = surface("", net, N, 3, -1, 0, "crown");
  parts.pop();
  const list = Array.from({ length: N + 1 }, (_, i) => {
    const k = 3 * (4 * i + 3);
    const y = p[k + 1] - 39.55,
      z = p[k + 2] - 3.9;
    return [c * z + s * y, c * y - s * z, -p[k]];
  });
  return (t) => {
    let lo = 0,
      hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (list[mid][0] > t) hi = mid;
      else lo = mid;
    }
    const a = list[lo],
      b = list[hi],
      f = (t - a[0]) / (b[0] - a[0]);
    return [mix(a[1], b[1], f), mix(a[2], b[2], f)];
  };
}

export function flange(surface, edge) {
  const band = Array.from({ length: 104 }, (_, i) => {
    const t = -60.0 + (44.2 * i) / 103,
      [h, w] = edge(t);
    const fade = ease((t + 60) / 6);
    return [
      [0.19, -1.54],
      [0.12, -0.37],
      [0.025, -0.19],
      [-0.19, -0.17],
      [-clearance + 0.04, -0.18],
      [-clearance - 0.13, -0.2],
      [-clearance - 0.22, -1.42],
    ].map(([d, r]) => local(t, h + d, -w - r + 1.8 * (1 - fade)));
  });
  surface("seal", band, 224, 14, -1);
}
