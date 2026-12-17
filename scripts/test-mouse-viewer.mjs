import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const productTriangles = 209262;
const viewer = new URL(process.argv[2]);
const out = process.argv[3] ?? "work/sketch-evidence";
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--headless=new",
    "--enable-gpu",
    "--enable-unsafe-webgpu",
    "--enable-precise-memory-info",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const cdp = await p.context().newCDPSession(p);
  await p.addInitScript(() => {
    window.long = [];
    new PerformanceObserver((list) =>
      long.push(...list.getEntries().map((e) => [e.startTime, e.duration]))
    ).observe({ type: "longtask" });
  });
  await p.goto(new URL("#model=spheres", viewer).href);
  await p.evaluate(async () => {
    const { useViewer } = await import("/src/store.ts");
    const { getEngine } = await import("/src/engine/ViewerEngine.ts");
    window.state = useViewer.getState;
    window.engine = getEngine;
    window.reset = () => {
      performance.clearMarks();
      window.start = performance.now();
      window.long = [];
      window.rows = [];
      window.shown = 0;
      window.finished = 0;
    };
    reset();
    useViewer.subscribe((s, prev) => {
      if (s.sceneInfo !== prev.sceneInfo)
        rows.push([
          performance.now() - start,
          s.sceneInfo,
          s.tree[0]?.children.length,
        ]);
      if (prev.loading && !s.loading) shown = performance.now() - start;
      if (s.stats.phase === "finished" && prev.stats.phase !== "finished")
        finished = performance.now() - start;
    });
  });
  await p.waitForFunction(
    () => engine() && state().model?.presetId === "spheres" && !state().loading
  );
  console.log(await p.evaluate(() => state().backend));
  for (const variant of ["product", "vertices", "product", "vertices"]) {
    const product = variant === "product";
    const selected = await p.evaluate(async (id) => {
      reset();
      await engine().loadPreset(id);
      const mesh = state().tree[0].children.find(
        (o) => o.kind === "mesh" && o.name !== "floor"
      );
      engine().select(mesh.id, null);
      return mesh.id;
    }, variant);
    await p.waitForFunction(() => shown > 0 && !state().loading);
    await p.screenshot({ path: out + "/" + variant + "-first.png" });
    const captured = await p.evaluate(() => performance.now() - start);
    await p.waitForFunction(
      () =>
        finished > 0 &&
        performance.getEntriesByName("mouse-textured").length &&
        state().stats.phase === "finished"
    );
    await p.screenshot({ path: out + "/" + variant + "-done.png" });
    await cdp.send("HeapProfiler.collectGarbage");
    const report = await p.evaluate(() => ({
      rows,
      shown,
      finished,
      marks: performance
        .getEntriesByType("mark")
        .filter((e) => e.name.startsWith("mouse-"))
        .map((e) => [e.name, e.startTime - start, e.detail]),
      long,
      heap: performance.memory.usedJSHeapSize,
      stats: state().stats,
      meshes: state().tree[0].children.filter((o) => o.kind === "mesh").length,
      triangles: state().tree[0].children.reduce((n, o) => n + o.triangles, 0),
      frames: document.querySelectorAll("iframe").length,
    }));
    console.log(variant, JSON.stringify({ ...report, captured }));
    assert.equal(await p.evaluate(() => state().selection.objectId), selected);
    assert.equal(report.frames, 0);
    assert.equal(report.triangles, product ? productTriangles : 87370);
    assert.equal(report.meshes, product ? 84 : 46);
    assert.equal(report.rows.at(-1)[1].triangles, report.triangles);
    assert.equal(report.rows.at(-1)[1].meshes, report.meshes);
    assert.ok(report.rows[0][1].triangles < report.triangles);
    assert.ok(report.stats.samples > 0);
  }
  // Interrupt a pending request, then switch again after the first batch.
  await p.evaluate(async () => {
    const opening = engine().loadPreset("product");
    const deadline = performance.now() + 5000;
    while (!document.querySelector("iframe") && performance.now() < deadline)
      await new Promise((r) => setTimeout(r, 0));
    if (!document.querySelector("iframe")) throw Error("no pending runtime");
    const next = engine().loadPreset("vertices");
    await Promise.all([opening, next]);
    await engine().loadPreset("spheres");
  });
  await p.waitForFunction(
    () => !state().loading && state().model?.presetId === "spheres"
  );
  assert.equal(await p.locator("iframe").count(), 0);
  const failGrip = async (route) => {
    // Exercise a late texture failure even when geometry takes longer on a busy GPU.
    await p.waitForFunction(
      (expected) =>
        performance.getEntriesByName("mouse-geometry").length > 0 &&
        state().model?.presetId === "product" &&
        state().sceneInfo.triangles === expected,
      productTriangles
    );
    await route.fulfill({
      contentType: "text/javascript",
      body: 'throw Error("grip unavailable")',
    });
  };
  await p.route("**/texture-worker.js*", failGrip);
  await p.evaluate(() => engine().loadPreset("product"));
  await p.waitForFunction(() =>
    state().toast?.message?.includes("Incomplete sketch")
  );
  assert.equal(await p.evaluate(() => state().sceneInfo.triangles), productTriangles);
  await p.unroute("**/texture-worker.js*", failGrip);
  await p.evaluate(() => {
    reset();
    return engine().loadPreset("vertices");
  });
  await p.waitForFunction(
    () =>
      performance.getEntriesByName("mouse-textured").length &&
      state().sceneInfo.triangles === 87370
  );
  await p.evaluate(() => engine().loadPreset("night-desk"));
  await p.waitForFunction(
    () =>
      state().model?.presetId === "night-desk" &&
      !state().loading &&
      state().stats.samples > 0,
    null,
    { timeout: 60000 }
  );
  console.log("Night Desk", await p.evaluate(() => state().sceneInfo));
  await p.screenshot({ path: out + "/night-desk.png" });
  assert.equal(await p.locator("iframe").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
