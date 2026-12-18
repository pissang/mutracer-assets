// Run with the viewer checkout beside this repository. No tracing or remote requests.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";

const viewer = resolve(
  process.env.MUTRACER_REPO ??
    fileURLToPath(new URL("../../mutracer", import.meta.url))
);
const sketch = fileURLToPath(
  new URL("../sources/mx-master-3s/mx-master-3s.mjs", import.meta.url)
);
const files = {
  "/model.mjs": sketch,
  "/native.mjs": resolve(viewer, "viewer/usd-brep/native.mjs"),
  "/native.wasm": resolve(viewer, "viewer/usd-brep/native.wasm"),
  "/three.module.js": resolve(
    viewer,
    "node_modules/three/build/three.module.js"
  ),
  "/three.core.js": resolve(viewer, "node_modules/three/build/three.core.js"),
};
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--headless=new"],
});
try {
  const page = await browser.newPage();
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html>",
      });
    return files[path] ? route.fulfill({ path: files[path] }) : route.abort();
  });
  await page.goto("http://localhost/");
  const report = await page.evaluate(async () => {
    const T = await import("/three.module.js");
    const { product, generate, frame, controls, turntable } = await import(
      "/model.mjs"
    );
    const runtime = {
      glue: location.origin + "/native.mjs",
      wasm: location.origin + "/native.wasm",
    };
    const { meshes, stats } = await generate(runtime, null, true);
    const { scene, camera } = product(T, meshes);
    scene.updateMatrixWorld(true);
    const model = scene.getObjectByName("MX Master 3S");
    const panels = scene.children
      .filter((node) => node.isRectAreaLight)
      .map((light) => ({
        name: light.name,
        corners: [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, -1],
        ].map(([x, y]) =>
          new T.Vector3(
            (x * light.width) / 2,
            (y * light.height) / 2,
            0
          ).applyMatrix4(light.matrixWorld)
        ),
      }));
    function checkView() {
      const frustum = new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse
        )
      );
      for (const { name, corners } of panels) {
        if (
          !frustum.planes.some((p) =>
            corners.every((c) => p.distanceToPoint(c) < 0)
          )
        )
          throw Error("Light in frame: " + name);
      }
    }
    for (const view of controls.view.options.keys())
      for (const finish of controls.finish.options.keys()) {
        frame({ scene, camera, state: { view, finish } });
        checkView();
        if (model.children[0].material.name !== (finish ? "Porcelain" : "key"))
          throw Error("Finish mismatch");
      }
    for (let i = 0; i < 480; i++) {
      turntable(camera, i / 240);
      checkView();
    }
    const point = (mesh, j) => new T.Vector3().fromArray(mesh.p, j * 3);
    const normal = (mesh, j) => new T.Vector3().fromArray(mesh.n, j * 3);
    let gap = 0,
      normalAngle = 0,
      cornerAngle = 0;
    for (const side of ["Left", "Right"]) {
      const find = (label) =>
        meshes[model.children.findIndex((o) => o.name === side + " " + label)];
      const cap = find("button"),
        lip = find("lip");
      if (cap.source.columns !== lip.source.columns)
        throw Error("Unmatched edge samples");
      const columns = cap.source.columns;
      for (let j = 0; j < columns; j++) {
        gap = Math.max(gap, point(cap, j).distanceTo(point(lip, j)));
        normalAngle = Math.max(
          normalAngle,
          T.MathUtils.radToDeg(normal(cap, j).angleTo(normal(lip, j)))
        );
      }
      if (side === "Left") {
        // The untrimmed lip ends at the junction of the two lower rails.
        // A vertical step here is visible even if all face normals agree.
        const end = lip.p.length / 3 - 1;
        const corner = point(lip, end);
        cornerAngle = T.MathUtils.radToDeg(
          point(lip, end - columns)
            .sub(corner)
            .angleTo(point(lip, end - 1).sub(corner))
        );
      }
      for (const mesh of [cap, lip, find("return")]) {
        const { i, n } = mesh;
        for (let f = 0; f < i.length; f += 3) {
          const a = point(mesh, i[f]),
            b = point(mesh, i[f + 1]),
            c = point(mesh, i[f + 2]);
          const normal = new T.Vector3();
          for (let j = 0; j < 3; j++)
            normal.add(new T.Vector3().fromArray(n, i[f + j] * 3));
          if (!(b.sub(a).cross(c.sub(a)).dot(normal) > 0))
            throw Error(side + " invalid face " + f / 3);
        }
      }
    }
    return {
      parts: meshes.length,
      panels: panels.length,
      triangles: stats.tris,
      gap,
      normalAngle,
      cornerAngle,
    };
  });
  assert.ok(report.panels > 0);
  assert.ok(report.gap < 1e-5);
  assert.ok(report.normalAngle < 0.01, "Discontinuous front lip normal");
  assert.ok(report.cornerAngle > 175, "Abrupt turn at left lip");
  console.log(report);
} finally {
  await browser.close();
}
