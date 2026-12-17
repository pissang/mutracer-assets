export function tune(T, result, mats) {
  mats.base.color.setHex(0x303136);
  mats.base.roughness = 0.63;
  mats.metal.roughness = 0.18;
  mats.metal.metalness = 0.89;
  mats.silver.metalness = 0.93;
  mats.silver.roughness = 0.18;
  mats.rubber.roughness = 0.665;
  mats.key.roughness = 0.68;
  mats.switch.color.setHex(0x282a2e);
  mats.switch.roughness = 0.56;
  mats.rubber.color.setHex(0x3a3e43);
  mats.key.color.setHex(0x35383c);
  mats.led.color.setHex(0xadb2b0);
  const lights = result.scene.children.filter((o) => o.isRectAreaLight);
  for (const light of lights) result.scene.remove(light);
  for (const [x, y, z, w, h, s] of [
    [-186, 19, -137, 127, 124, 4.58],
    [110, 230, -310, 405, 310, 1.65],
    [240, 15, -64, 180, 310, 2.677],
    [0, -170, 0, 340, 320, 0.61],
    [-138, 75, 244, 380, 330, 0.561],
    [48, 24, 235, 285, 210, 0.59],
    [0, 260, 30, 355, 345, 0.88],
    [65, 178, -250, 120, 146, 3.18],
    [-191, -68, 149, 84, 160, 1.26],
    [134, -154, 2, 85, 141, 3.7],
    [137, -133, 131, 98, 135, 3.623],
    [-83, 4, 34, 56, 65, 1.25],
    [-73, 164, -7, 42, 46, 7.9],
    [162, 65, 130, 145, 240, 0.835],
    [-164, -25, -87, 81, 125, 0.658],
    [-124, 58, 177, 24, 88, 25],
    [-96, 150, 60, 54, 41, 5.68],
    [-200, -30, 30, 30, 65, 4.85],
    [-130, -115, 0, 35, 102, 1.6],
  ]) {
    const light = new T.RectAreaLight(0xffffff, s, w, h);
    light.position.set(x, y, z);
    light.lookAt(0, 25, 0);
    result.scene.add(light);
  }
}
