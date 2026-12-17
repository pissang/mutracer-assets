export function studio(T) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-73.5, 73.5, 55.125, -55.125, 0.1, 2000);
  camera.position.set(-307, 168, -138);
  camera.lookAt(-7, 27, 0);
  camera.zoom = 0.67;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const floor = new T.Mesh(
    new T.PlaneGeometry(3000, 3000),
    new T.MeshStandardMaterial({ color: 0xe3e4e6 })
  );
  floor.name = "floor";
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.02;
  scene.add(floor);
  for (const [x, y, z, w, h, i, c] of [
    [0, -155, -30, 245, 225, 2.3, 0xffffff],
    [-240, 55, -60, 190, 145, 3.3, 0xffffff],
    [-110, 210, -130, 260, 100, 6, 0xfff9f4],
    [160, 140, 115, 150, 250, 6, 0xe0edff],
    [-150, 125, 170, 140, 110, 4, 0xffffff],
    [0, 200, 0, 50, 300, 2, 0xffffff],
  ]) {
    const l = new T.RectAreaLight(c, i, w, h);
    l.position.set(x, y, z);
    l.lookAt(0, 20, 0);
    scene.add(l);
  }
  return { scene, camera };
}
export function materials(T) {
  const out = {};
  let s = 12;
  const data = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < data.length; i += 4) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    data.set(
      [128 + ((s >>> 16) & 31) - 16, 128 + ((s >>> 24) & 31) - 16, 254, 255],
      i
    );
  }
  const tex = new T.DataTexture(data, 512, 512);
  tex.needsUpdate = true;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(5, 4);
  for (const [m, color, roughness, metalness = 0] of [
    ["rubber", 0x393c42, 0.59],
    ["key", 0x36383d, 0.64],
    ["rim", 0x505258, 0.58],
    ["base", 0x424449, 0.65],
    ["alloy", 0x999b9f, 0.38, 0.87],
    ["seal", 0x010102, 0.93, 1],
    ["black", 0x070809, 0.74, 0.45],
    ["switch", 0x24262a, 0.51],
    ["metal", 0xf5f6f8, 0.25, 1],
    ["silver", 0xf5f6fa, 0.18, 1],
    ["led", 0x84df32, 0.36],
  ]) {
    out[m] = new T.MeshStandardMaterial({
      name: m,
      color,
      roughness,
      metalness,
      side: T.DoubleSide,
    });
    if (m === "rubber" || m === "key") {
      out[m].normalMap = tex;
      out[m].normalScale.setScalar(0.5);
    }
  }
  return out;
}
export function append(T, scene, mats, parts, jobId) {
  for (const { m, p, n, i, u } of parts) {
    const g = new T.BufferGeometry();
    for (const [key, a, size] of [
      ["position", p, 3],
      ["normal", n, 3],
      ["uv", u, 2],
    ])
      if (a) g.setAttribute(key, new T.BufferAttribute(a, size));
    if (i) g.setIndex(new T.BufferAttribute(i, 1));
    const mesh = new T.Mesh(g, mats[m]);
    mesh.userData.jobId = jobId;
    mesh.name = m;
    scene.add(mesh);
  }
}
