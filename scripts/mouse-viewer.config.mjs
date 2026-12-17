import { createViewerConfig } from "../../mutracer/viewer/vite.config.ts";
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const config = createViewerConfig();
const variants = ["vertices", "product"];
const runtime = new URL(process.env.SKETCH_RUNTIME_URL).href;
const sources = fileURLToPath(new URL("../sources/", import.meta.url));
const client = fileURLToPath(
  new URL("../../mutracer-sketch-runtime/client/", import.meta.url)
);
config.server.host = "127.0.0.1";
config.server.strictPort = true;
config.define = {
  "import.meta.env.VITE_SKETCH_ASSETS_BASE": JSON.stringify("/local/"),
};
config.plugins.push({
  name: "local-mouse",
  enforce: "pre",
  load(id) {
    if (!id.endsWith("/engine/model-presets.json")) return;
    const presets = JSON.parse(readFileSync(id));
    for (const id of variants)
      presets.push({
        id,
        name: "Mouse · " + id,
        credit: "Local preview",
        license: "Mixed",
        tag: "Worker",
        url: id + ".mjs",
        format: "sketch",
      });
    return JSON.stringify(presets);
  },
  configureServer(server) {
    server.middlewares.use("/local/", (req, res, next) => {
      const path = req.url.split("?")[0].slice(1);
      if (!/^[\w.-]+(\/[\w.-]+)*$/.test(path) || path.includes(".."))
        return next();
      const variant = variants.find((id) => path === id + ".mjs");
      if (variant) {
        res.setHeader("Content-Type", "text/javascript");
        return res.end(`export const output={size:[1200,900],spp:256};export function frame(){}
        export async function setup(ctx){return (await import(location.origin+'/local/mouse/scene.js')).setup(ctx,${JSON.stringify(
          variant
        )},${JSON.stringify(runtime)})}`);
      }
      const file = path.startsWith("client/")
        ? client + path.slice(7)
        : sources + path;
      if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
      if (/\.m?js$/.test(file))
        res.setHeader("Content-Type", "text/javascript");
      res.end(readFileSync(file));
    });
  },
});
export default config;
