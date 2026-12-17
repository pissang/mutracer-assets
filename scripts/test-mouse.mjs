import assert from "node:assert/strict";
import { chromium } from "playwright";
const viewer = new URL(process.argv[2]),
  url = new URL(process.argv[3]).href;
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
  await p.goto(new URL("/local/client/example.html", viewer).href);
  await p.fill("input", url);
  await p.click("button");
  await p.waitForFunction(() =>
    document.querySelector("pre").innerText.includes("triangles")
  );
  for (const [name, count, triangles] of [
    ["vertices", 45, 87368],
    ["product", 81, 209260],
  ]) {
    const rows = await p.evaluate(
      async ({ name, url }) => {
        const { remote } = await import("/local/client/index.js");
        const { plan } = await import("/local/mouse/" + name + "/model.js");
        const rows = [];
        for (const size of [1, 2, 4, 4, 2, 1, 1, 2, 4]) {
          const { jobs, prepare } = plan();
          const commits = [];
          const { results, traces, elapsed, detached } = await remote(jobs, {
            url,
            size,
            interval: rows.length === 0 ? 5000 : 65,
            onBatch(batch, t, last) {
              commits.push([batch.length, Math.round(t), last]);
            },
          });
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
            detached,
            elapsed,
            commits,
            lanes: new Set(traces.map((t) => t.lane)).size,
            order: traces.map((t) => t.id),
          });
        }
        return rows;
      },
      { name, url }
    );
    console.log(name, JSON.stringify(rows));
    for (const r of rows) {
      assert.equal(r.count, count);
      assert.equal(r.detached, count);
      assert.equal(r.triangles, triangles);
      assert.deepEqual(r.hash, rows[0].hash);
      assert.equal(r.lanes, r.size);
      assert.equal(r.commits.at(-1)[2], true);
      assert.equal(r.commits[0][0], 1);
      assert.equal(r.commits.filter((x) => x[2]).length, 1);
    }
    assert.equal(rows[0].commits.length, 2);
    assert.ok(rows[0].elapsed < 5000);
    assert.ok(rows.some((row) => row.order.some((id, i) => i !== id)));
    // Independent snapshots from the 45-job and wall 81-job prototypes.
    const original = {
      product:
        "29283f93d5d0c8f043edf2ffe8c257ff448ef474782c09c484fcae69ff2583df",
      vertices:
        "24679c5a91b834eae41c6ede3bb5e002029a8fd7c243145f4956c933b16a5744",
    };
    assert.equal(Buffer.from(rows[0].hash).toString("hex"), original[name]);
  }
  const checks = await p.evaluate(async (url) => {
    const { remote } = await import("/local/client/index.js");
    const { plan } = await import("/local/mouse/product/model.js");
    const { jobs } = plan();
    const codes = [];
    const expectFailure = async (tasks, options) => {
      try {
        await remote(tasks, { url, ...options });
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
    await remote(jobs.slice(0, 2), { url });
    return {
      codes,
      calls,
      partial,
      frames: document.querySelectorAll("iframe").length,
    };
  }, url);
  console.log(checks);
  assert.equal(checks.frames, 0);
  assert.equal(checks.calls, 1);
  assert.equal(checks.partial, 1);
  assert.match(checks.codes[0], /AbortError/);
  assert.match(checks.codes[1], /timeout/);
  assert.match(checks.codes[2], /AbortError/);
  assert.match(checks.codes[3], /mesh/);
  // Only an allowed parent may start a job. A same-origin sibling cannot replace it.
  const access = await p.evaluate(async (url) => {
    const target = new URL(url).origin;
    const load = async (src) => {
      const f = document.createElement("iframe");
      await new Promise((resolve) => {
        f.onload = resolve;
        f.src = src;
        document.body.append(f);
      });
      return f;
    };
    const frame = await load(url),
      other = await load("about:blank");
    const request = {
      type: "vertices-v1",
      jobs: [{ id: 0, script: "piece = box(1,2,3)" }],
      size: 1,
      interval: 65,
    };
    const send = async (body, sibling = false) => {
      const { port1, port2 } = new MessageChannel();
      const response = new Promise((resolve) => {
        const timer = setTimeout(() => resolve("ignored"), 300);
        port1.onmessage = (e) => {
          clearTimeout(timer);
          resolve(e.data.error || "accepted");
        };
      });
      const recipient = sibling
        ? other.contentWindow.parent.frames[0]
        : frame.contentWindow;
      if (sibling) {
        const script = other.contentDocument.createElement("script");
        script.textContent =
          "window.send=(receiver,value,origin,port)=>receiver.postMessage(value,origin,[port])";
        other.contentDocument.body.append(script);
        other.contentWindow.send(recipient, body, target, port2);
      } else recipient.postMessage(body, target, [port2]);
      const result = await response;
      port1.close();
      return result;
    };
    const results = [
      await send(request, true),
      await send({ ...request, type: "vertices-v0" }),
      await send({ ...request, size: 99 }),
    ];
    frame.remove();
    other.remove();
    return results;
  }, url);
  assert.deepEqual(access.slice(0, 2), ["ignored", "ignored"]);
  assert.match(access[2], /invalid vertices request/);
  // Exercise the real runtime from a parent absent from the allowlist.
  const denied = await browser.newPage();
  await denied.route("http://127.0.0.1:3979/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({ contentType: "text/html", body: "<body></body>" });
    return route.fulfill({
      response: await p.request.get(new URL(path, viewer).href),
    });
  });
  await denied.goto("http://127.0.0.1:3979/");
  const refusal = await denied.evaluate(async (url) => {
    const { remote } = await import("/local/client/index.js");
    return remote([{ id: 1, script: "piece = box(1,2,3)" }], {
      url,
      timeout: 700,
    }).catch((e) => e.message);
  }, url);
  await denied.close();
  assert.match(refusal, /timeout/);
  const fake = new URL("fixture", url).href;
  for (const [data, expected] of [
    [{ type: "vertices-v2", done: true }, "invalid version"],
    [{ type: "vertices-v1", done: true }, "missing meshes"],
    [
      { type: "vertices-v1", batch: [{ id: 99, parts: [] }] },
      "unexpected mesh",
    ],
  ]) {
    await p.route(fake, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<script>onmessage=e=>e.ports[0].postMessage(${JSON.stringify(
          data
        )})</script>`,
      })
    );
    const message = await p.evaluate(async (url) => {
      const { remote } = await import("/local/client/index.js");
      return remote([{ id: 1, script: "box(1,2,3)" }], {
        url,
        timeout: 1000,
      }).catch((e) => e.message);
    }, fake);
    assert.equal(message, expected);
    await p.unroute(fake);
  }
  console.log(
    "PASS unlisted parent, sibling, version, oversized request and invalid replies"
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
