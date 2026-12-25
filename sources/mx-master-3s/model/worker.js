import { ledge } from "./wing-rail.js";
import { noseRail, frontDeck } from "./nose-rail.js";
import { wall, linkReturn } from "./sidewall.js";
import { shoes } from "./shoes.js";
import { bow } from "./bow.js";
import { s, c } from "./frame.js";
import { cradle } from "./hull.js";
import { borders } from "./lip.js";
import { floorFrame } from "./underbody.js";
import { loft } from "./return.js";
import { aperture } from "./bezel.js";
import { rightRail } from "./joint.js";
import { bridgeRail } from "./console.js";
import { sampleEdge, flange } from "./fair.js";
import { keyColumns, leftSections } from "./primary.js";
import { relieve, tip, scallop, shelfSeam } from "./relief.js";
import {
  bridge,
  inset,
  bridgeBoundary,
  bridgeClearance,
  wellBoundaries,
} from "./console.js";
import { datum, rockerOpenings } from "./buttons.js";
import { pocket } from "./bezel.js";
import { split, reveal, draft } from "./split.js";
import { chassis } from "./flank.js";
import { panels } from "./panels.js";
import { finish } from "./finish.js";
import { kernel } from "./kernel.js";
import { design } from "./shell.js";
import { port } from "./socket.js";
import { seat } from "./seating.js";
import { controls } from "./controls.js";
import { refine } from "./refine.js";
import { fit } from "./field.js";
export async function build(data, observe, edges = []) {
  const { surface, parts } = await kernel(observe, data.inspection);
  data.progress?.(0.1, "Shaping the shell");
  const t = performance.now(),
    { main, skirt } = design(data);
  const U = 240,
    V = 192;
  const guide = (net, u, v) => {
    surface("", net, u, v);
    return parts.pop();
  };
  const shell = refine(fit(main), "main");
  const bands = skirt.map((net, i) => {
    const adapt = (net, kind) => (i === 0 ? refine(fit(net), kind) : fit(net));
    return {
      rim: adapt(
        net.map((r) => r.slice(0, 9)),
        "rim"
      ),
      base: adapt(
        net.map((r) => r.slice(8)),
        "base"
      ),
    };
  });
  const edge = sampleEdge(surface, parts, leftSections());
  const keys = chassis(shell, bands);
  split(shell, bands[0], keys);
  relieve(shell, bands);
  noseRail(shell, bands);
  wall(fit(main), shell, bands[2]);
  frontDeck(shell);
  ledge(shell, bands[0]);
  const gap = reveal(shell, bands[0]);
  draft(bands[0]);
  const line = datum(seat(guide(shell, U, V).p, U, V));
  const rails = [];
  let right;
  const grid = guide(keys, U, V);
  const keyFace = (mat, net, u, v, sign, step, form, _, back) =>
    surface(
      mat,
      net,
      form === "crown" ? 192 : u,
      form === "crown" ? keyColumns : v,
      sign,
      0,
      form,
      [bridgeBoundary],
      back
        ? { edge: (p) => edges.push(p) }
        : form === "crown" && mat === "key"
        ? {
            outer: sign > 0,
            crown(at, outer) {
              rails.push(bridgeRail(sign, at));
              if (sign > 0) right = rightRail(at, outer);
            },
          }
        : null
    );
  data.progress?.(0.24, "Fitting mouse buttons");
  const faces = data.bare ? null : panels(keyFace, grid, V);

  const lift = faces ? bridge(seat(grid.p, U, V), rails) : null;
  const form = pocket(shell, line, lift);
  const current = faces ? seat(guideWithForm(), U, V) : null;
  function guideWithForm() {
    surface("", shell, U, V, 1, 0, form);
    return parts.pop().p;
  }
  const edgesOfGrip = borders();
  form.border = edgesOfGrip.shell;
  data.progress?.(0.38, "Meshing the palm rest");
  const body = data.bare
    ? surface("rubber", shell, U, V, 1, data.step, form)
    : surface("rubber", shell, 480, 384, 1, 0, form, [
        ...wellBoundaries,
        bridgeClearance,
        aperture,
        [4, c, s, 3.9, 39.55, -30.5, -16.14, -5.21],
        ...rockerOpenings,
      ]);
  function lower(...args) {
    const part = surface(...args);
    part.group = "chassis";
    if (part.m === "chassis") {
      const a = part.p,
        uv = (part.u = new Float32Array((a.length / 3) * 2));
      for (let i = 0; i < a.length / 3; i++) {
        const x = a[3 * i],
          y = a[3 * i + 1],
          z = a[3 * i + 2];
        uv[2 * i] = (z + 0.38 * x + 100) / 37;
        uv[2 * i + 1] = (y - 0.75 * x + 0.14 * z + 100) / 37;
      }
    }
    return part;
  }

  let front;
  const tangent = [];
  loft(bands[0]);
  cradle(bands[0]);
  const bed = floorFrame(bands);
  linkReturn(bands[2], bands[3]);
  const nose = bands[3].rim;
  for (let i = 1; i < nose.length; i++) {
    const row = nose[i];
    for (let j = 1; j < 8; j++)
      row[j] = row[0].map((v, k) => v + ((row[8][k] - v) * j) / 8);
  }
  bands[0].rim[0] = nose.at(-1);
  const skirtForm = scallop(
    bands[0].rim,
    edge,
    false,
    tangent,
    edgesOfGrip.guide
  );
  surface("", bands[0].rim, 3, 3, -1, 0, {
    ...skirtForm,
    border: edgesOfGrip.base,
  });
  parts.pop();
  lower(
    "seal",
    gap,
    832,
    7,
    -1,
    0,
    edgesOfGrip.close(shelfSeam(gap)),
    data.bare ? null : [tip]
  );
  data.progress?.(0.62, "Building the chassis");
  bands.forEach(({ rim, base: bottom }, i) => {
    const k = i % 2 ? V : U;
    lower(
      "chassis",
      rim,
      i % 2 === 0 ? 512 : k,
      i === 0 ? 66 : 30,
      -1,
      0,
      bow(i, rim, false, i === 0 ? skirtForm : null, data.guideProbe)
    );
    const base = lower(
      "chassis",
      bottom,
      i % 2 === 0 ? 512 : k,
      60,
      -1,
      0,
      bow(
        i,
        bottom,
        true,
        i === 0 ? scallop(bottom, edge, true, tangent) : null,
        data.guideProbe
      )
    );
    if (i === 3 && !data.bare) front = port;
  });
  if (!data.bare) {
    data.progress?.(0.78, "Fitting the scroll wheel");
    inset(surface, { edges, right }, current, data.empty);
    flange(surface, edge);
    controls(
      surface,
      seat(grid.p, U, V),
      front,
      lower,
      data.open,
      line,
      data.empty
    );
  }
  finish(surface("rubber", edgesOfGrip.net(), 448, 16, -1));
  if (!data.bare)
    shoes((...args) => {
      const part = lower(...args);
      part.shoe = true;
      return part;
    });
  lower("chassis", bed, 512, 192, -1);
  finish(body);
  const stats = {
    time: performance.now() - t,
    tris: parts.reduce((count, mesh) => count + mesh.i.length / 3, 0),
  };
  return { parts, stats };
}

// The host supplies version-matched Emscripten glue and WASM URLs.
globalThis.onmessage = async ({ data: { runtime, inspect } }) => {
  try {
    const { default: create } = await import(runtime.glue);
    const module = await create({ locateFile: () => runtime.wasm });
    const inspection = { module, edges: inspect };
    const report = (progress, label) => postMessage({ progress, label });
    const { parts, stats } = await build({ step: 1, inspection, progress: report });
    report(0.92, "Checking surfaces");
    const buffers = new Set();
    const meshes = parts.map(
      ({ m, p, n, i, u, diag, addr, shoe, source, contact, sweep }, index) => {
        if (
          !n.every(Number.isFinite) ||
          !p.every(Number.isFinite) ||
          i.some((k) => k >= p.length / 3)
        )
          throw Error("Invalid surface " + index);
        for (const a of [
          p,
          n,
          i,
          u,
          diag,
          addr,
          source?.data,
          source?.p,
          contact,
          sweep?.poles.p,
          sweep?.iso.p,
        ])
          if (a) buffers.add(a.buffer);
        return { m, p, n, i, u, diag, addr, shoe, source, contact, sweep };
      }
    );
    postMessage({ meshes, stats }, [...buffers]);
  } catch (error) {
    postMessage({ error: String(error.stack || error) });
  }
};
