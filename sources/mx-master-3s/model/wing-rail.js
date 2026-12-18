// Edge of the thumb rest in the chassis frame. Both halves of the
// moulding use the same cubic rail. The tangent swings around the toe.
const edge = [
  [-40.53, 5.1, -13.23],
  [-43.44, 4.57, -11.28],
  [-45.64, 4.27, -8.94],
  [-47.24, 4.17, -5.93],
  [-48.39, 4.22, -2.22],
  [-49.24, 4.37, 1.92],
  [-49.95, 4.55, 6.24],
  [-50.62, 4.68, 10.54],
];
export function ledge(shell, { rim }) {
  for (const [index, pt] of edge.entries()) {
    const i = index + 23;
    shell[i][0] = pt;
    rim[i][0] = pt;
    const [x, y, z] = pt;
    const [dx, dy, dz] = [
      [1.62, 1.04, 1.06],
      [0.57, 1.08, 0.66],
      [-0.05, 1.13, 0.49],
      [-0.34, 1.17, 0.37],
      [-0.45, 1.2, 0.29],
      [-0.49, 1.2, 0.22],
      [-0.5, 1.2, 0.15],
      [-0.49, 1.2, 0.08],
    ][index];
    shell[i][1] = [x + dx, y + dy, z + dz];
  }
}
