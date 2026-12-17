// Rounded cutting tool for a flared opening on a sloped panel. Offset
// successive sections along the slope to keep the throat vertical.
export function well(loft, z, y, angle, width, length, radius, flare, depth) {
  const sin = Math.sin((angle * Math.PI) / 180),
    cos = Math.cos((angle * Math.PI) / 180);
  function section(level, grow) {
    const pts = [];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i <= 7; i++) {
        const a = ((j + i / 7) * Math.PI) / 2;
        const r = radius + grow;
        pts.push([
          (j === 0 || j === 3 ? 1 : -1) * (width * 0.5 - radius) +
            r * Math.cos(a),
          ((j < 2 ? 1 : -1) * (length * 0.5 - radius) + r * Math.sin(a)) / cos -
            (level * sin) / cos,
        ]);
      }
    return [level, pts];
  }
  const tool = loft([
    section(-8, 0),
    section(-depth, 0),
    section(-depth * 0.83, 0.055 * flare),
    section(1, flare * (1 + 1 / depth)),
    section(6, flare * (1 + 1 / depth)),
  ]);
  return (
    " | cut(" +
    tool +
    " | rotate(" +
    (-90 - angle) +
    ",0,0) | translate(0," +
    y +
    "," +
    z +
    "))"
  );
}
