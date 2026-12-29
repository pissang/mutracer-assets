// Start the viewer as in sources/mouse/README.md, then run
// node scripts/test-mouse.mjs http://127.0.0.1:3966/
import assert from "node:assert/strict";
import { chromium } from "playwright";
const viewer = new URL(process.argv[2]);
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--headless=new",
    "--enable-gpu",
    "--enable-unsafe-webgpu",
    "--enable-precise-memory-info",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const requests = [], modules = [];
  let workers = 0;
  p.on("worker", () => workers++);
  p.on("response", response => {
    if (response.headers()["content-type"]?.startsWith("application/wasm"))
      modules.push(response.url());
  });
  p.on("request", request => requests.push(request.url()));
  await p.goto(new URL("/local/test.html", viewer).href);
  await p.evaluate(async () => {
    const { loaders } = await import("/src/engine/sketchModule.ts");
    window.load = loaders(location.href, new AbortController().signal);
  });
  for (const [name, count, triangles] of [
    ["vertices", 45, 88264],
    ["product", 81, 209426],
  ]) {
    const before = workers;
    const rows = await p.evaluate(
      async name => {
        const { plan } = await import("/local/mouse/" + name + "/model.js");
        const rows = [];
        for (const size of [1, 2, 4, 4, 2, 1, 1, 2, 4]) {
          const { jobs, prepare } = plan();
          const commits = [];
          const start = performance.now();
          const results = await load.sculta(jobs, {
            size,
            interval: rows.length === 0 ? 5000 : 65,
            onBatch(batch, t, last) {
              commits.push([batch.length, Math.round(t), last]);
            },
          });
          const elapsed = performance.now() - start;
          let triangles = 0;
          const hashes = [];
          for (const job of jobs)
            for (const { p, n, u, i, m } of prepare(results.get(job.id))) {
              if (!m) throw Error("missing material");
              triangles += i.length / 3;
              for (const a of [i, p, n, u].filter(Boolean))
                hashes.push(
                  ...new Uint8Array(await crypto.subtle.digest("SHA-256", a))
                );
            }
          const hash = Array.from(
            new Uint8Array(
              await crypto.subtle.digest("SHA-256", new Uint8Array(hashes))
            )
          );
          rows.push({
            size,
            count: results.size,
            triangles,
            hash,
            elapsed,
            commits,
            order: [...results.keys()],
          });
        }
        return rows;
      },
      name
    );
    console.log(name, JSON.stringify(rows));
    assert.equal(workers - before, rows.reduce((sum, row) => sum + row.size, 0));
    for (const r of rows) {
      assert.equal(r.count, count);
      assert.equal(r.triangles, triangles);
      assert.deepEqual(r.hash, rows[0].hash);
      assert.equal(r.commits.at(-1)[2], true);
      assert.equal(r.commits[0][0], 1);
      assert.equal(r.commits.filter((x) => x[2]).length, 1);
    }
    assert.equal(rows[0].commits.length, 2);
    assert.ok(rows[0].elapsed < 5000);
    assert.ok(rows.some((row) => row.order.some((id, i) => i !== id)));
    // Sculta 0.6.0 snapshots including the grip, rim and other finishing steps.
    const original = {
      product:
        "7699fd3a3247a1db49bb67b8c7f33b7f89cf85534855ce8335478a832d6522d7",
      vertices:
        "e46838f653083050ac44db4bbb754152a880c14d81bc7da774760a14a485c26b",
    };
    assert.equal(Buffer.from(rows[0].hash).toString("hex"), original[name]);
  }
  const checks = await p.evaluate(async () => {
    const { plan } = await import("/local/mouse/product/model.js");
    const { jobs } = plan();
    const codes = [];
    const expectFailure = async (tasks, options) => {
      try {
        await load.sculta(tasks, options);
      } catch (e) {
        codes.push(e.name + ": " + e.message.slice(0, 64));
        return;
      }
      throw Error("expected failure");
    };
    await expectFailure(jobs, { signal: AbortSignal.abort() });
    await expectFailure(jobs, { timeout: 1 });
    const ctrl = new AbortController();
    let calls = 0;
    await expectFailure(jobs, {
      signal: ctrl.signal,
      onBatch() {
        calls++;
        ctrl.abort();
      },
    });
    let partial = 0;
    await expectFailure([jobs[1], { ...jobs[2], script: "broken(" }], {
      size: 1,
      onBatch() {
        partial++;
      },
    });
    await expectFailure([{ id: 0, script: "globalThis.invalid = true;" }], {});
    await expectFailure(jobs, { onBatch() { throw Error("batch callback failed"); } });
    await load.sculta(jobs.slice(0, 2));
    return {
      codes,
      calls,
      partial,
      frames: document.querySelectorAll("iframe").length,
    };
  });
  console.log(checks);
  assert.equal(checks.frames, 0);
  assert.equal(checks.calls, 1);
  assert.equal(checks.partial, 1);
  assert.match(checks.codes[0], /AbortError/);
  assert.match(checks.codes[1], /timeout/);
  assert.match(checks.codes[2], /AbortError/);
  assert.match(checks.codes[3], /mesh/);
  assert.match(checks.codes[4], /mesh/);
  assert.match(checks.codes[5], /batch callback failed/);
  assert.ok(requests.every(url => new URL(url).origin === viewer.origin));
  assert.equal(modules.length, 1, modules.join(", "));
  await p.goto(new URL("/#model=mouse", viewer).href);
  await p.waitForFunction(() => performance.getEntriesByName("mouse-textured").length);
  assert.equal(await p.locator("iframe").count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
