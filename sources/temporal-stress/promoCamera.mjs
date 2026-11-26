// Smooth promo camera for the temporal stress room: the camera walks an
// ellipse around the table (200° over the shot), pushes in toward mid-shot and
// pulls back out, while its gaze sweeps the mirror, the screen and the window.
// Returns a position and a look-at target in metres for time t in seconds.
// CC0 1.0, Yi Shen.

/** Shot length in seconds. */
export const promoDuration = 16.6;
/** Vertical field of view in degrees and sensor height in millimetres. */
export const promoLens = {fov: 50, sensorHeight: 24};

const orbit = {a0: 100, a1: -100, cx: .3, cz: -.35, rx: 2.1, rz: 1.65, y: 1.45, look: 1.3, phase: 180, ty: 1.05, push: .3};

// Trapezoid speed profile: accelerate over the first 10 % of the shot, glide, then decelerate.
function easeTime(x) {
  const e = .1, k = 1 / (2 * e * (1 - e));
  x = Math.min(Math.max(x, 0), 1);
  return x < e ? x * x * k : x > 1 - e ? 1 - (1 - x) * (1 - x) * k : (x - e / 2) / (1 - e);
}

/** Camera pose at `t` seconds. Angle 0 is the +Z side of the table, facing the mirror wall. */
export function promoCamera(t) {
  const o = orbit, u = easeTime(t / promoDuration);
  const a = (o.a0 + (o.a1 - o.a0) * u) * Math.PI / 180;
  const r = 1 - o.push * Math.sin(Math.PI * u) ** 2;
  const position = [o.cx + r * o.rx * Math.sin(a), o.y - .3 * (1 - r), o.cz + r * o.rz * Math.cos(a)];
  const g = a + o.phase * Math.PI / 180;
  return {position, target: [o.cx + o.look * Math.sin(g), o.ty, o.cz + o.look * Math.cos(g)]};
}
