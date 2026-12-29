import { studio, materials, append } from "./studio.js";
import { applyGrip } from "./apply.js";
import { tune } from "./product/tune.js";
import { plan as productPlan } from "./product/model.js";
import { plan as verticesPlan } from "./vertices/model.js";

function textureWorker(variant) {
  const src = new URL("./texture-worker.js", import.meta.url);
  src.searchParams.set("variant", variant);
  return new Worker(src, { type: "module" });
}

function grip(worker, signal) {
  const { promise, resolve, reject } = Promise.withResolvers();
  const cancel = () => reject(signal.reason);
  signal.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(() => reject(Error("Grip texture timeout")), 30000);
  worker.onmessage = ({ data }) => resolve(data);
  worker.onmessageerror = () => reject(Error("Invalid texture"));
  worker.onerror = (e) => reject(Error(e.message));
  return promise.finally(() => {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    worker.terminate();
  });
}

// createWorker starts the grip texture worker; bundles pass an inline worker.
export async function setup(
  { THREE: T, load, signal, changed, fail, progress },
  variant,
  createWorker = textureWorker
) {
  if (!load?.sculta) throw Error("Open this sketch in a MuTracer web viewer with Sculta support.");
  const plan = variant === "product" ? productPlan : verticesPlan;
  for (const name of ["mouse-batch", "mouse-geometry", "mouse-textured"])
    performance.clearMarks(name);
  await progress?.(0, "Planning mouse parts");
  const { jobs, prepare } = plan();
  const first = Promise.withResolvers();
  let result, mats, body;
  const image = grip(createWorker(variant), signal);
  progress?.(0.2, "Waiting for the first mouse parts");
  const model = load.sculta(jobs, {
    onBatch(batch, t, last) {
      if (signal.aborted) return;
      const initial = !result;
      if (initial) {
        result = studio(T);
        mats = materials(T);
        if (variant === "product") tune(T, result, mats);
      }
      for (const item of batch) {
        append(T, result.scene, mats, prepare(item), item.id);
        if (item.id === 0) {
          body = result.scene.children.at(-1);
          // Keep selection on the same material when the texture arrives.
          body.material = body.material.clone();
        }
      }
      // Keep the final tree independent of worker completion order.
      result.scene.children.sort(
        (a, b) => (a.userData.jobId ?? -1) - (b.userData.jobId ?? -1)
      );
      if (initial) {
        progress?.(1, "First parts ready");
        first.resolve(result);
      }
      else changed();
      performance.mark(last ? "mouse-geometry" : "mouse-batch", {
        detail: batch.length,
      });
    },
  });
  Promise.all([image, model])
    .then(([pixels]) => {
      if (signal.aborted) return;
      applyGrip(T, body, pixels);
      changed();
      performance.mark("mouse-textured");
    })
    .catch((error) => {
      first.reject(error);
      if (!signal.aborted) fail(error);
    });
  return first.promise;
}
