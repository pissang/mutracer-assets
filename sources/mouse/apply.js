export function applyGrip(T, mesh, { n, pixels, colors }) {
  const mat = mesh.material;
  mat.normalMap = new T.DataTexture(pixels, n, n);
  mat.map = new T.DataTexture(colors, n, n);
  for (const t of [mat.normalMap, mat.map]) {
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
  }
  mat.normalScale.setScalar(1);
  mat.needsUpdate = true;
}
