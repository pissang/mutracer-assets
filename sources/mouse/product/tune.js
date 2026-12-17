export function tune(T, result, mats) {
  mats.base.color.setHex(0x66696d);
  mats.base.roughness = 0.9;
  mats.metal.roughness = 0.21;
  mats.metal.metalness = 0.89;
  mats.silver.metalness = 0.93;
  mats.silver.roughness = 0.22;
  mats.rubber.roughness = 0.576;
  mats.key.roughness = 0.68;
  mats.switch.color.setHex(0x282a2e);
  mats.switch.roughness = 0.56;
  mats.rubber.color.setHex(0x383c41);
  mats.key.color.setHex(0x404248);
  mats.led.color.setHex(0xadb2b0);
  const lights = result.scene.children.filter((o) => o.isRectAreaLight);
  for (const light of lights) result.scene.remove(light);
  for (const [x, y, z, w, h, s] of [
    [-186, 19, -137, 127, 124, 5.9],
    [-218, -17, -40, 115, 210, 0.03],
    [110, 230, -310, 405, 310, 1.877],
    [240, 15, -64, 180, 310, 3.12],
    [0, -170, 0, 340, 320, 3.675],
    [-138, 75, 244, 380, 330, 0.33],
    [48, 24, 235, 285, 210, 0.656],
    [0, 260, 30, 355, 345, 0.801],
    [-225, 0, 180, 355, 410, 0.065],
    [-72, 165, -160, 55, 70, 0.374],
    [65, 178, -250, 120, 146, 1.194],
    [-25, -106, 115, 112, 89, 5.112],
    [-191, -68, 149, 84, 160, 0.34],
    [134, -154, 2, 85, 141, 1.55],
    [137, -133, 131, 98, 135, 4.64],
    [-66, 14, 42, 29, 14, 5.75],
    [162, 65, 130, 145, 240, 0.313],
    [100, -176, -55, 66, 100, 3.527],
    [-164, -25, -87, 81, 125, 0.68],
    [-230, -84, -15, 95, 104, 0.09],
    [-200, 58, -32, 66, 71, 0.43],
  ]) {
    const light = new T.RectAreaLight(0xffffff, s, w, h);
    light.position.set(x, y, z);
    light.lookAt(0, 25, 0);
    result.scene.add(light);
  }
}
