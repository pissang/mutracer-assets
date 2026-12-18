# Model a sketch with USD BRep

Use the [MX Master 3S](../sources/mx-master-3s/) as a starting point for editable curved parts. The web viewer supplies the CAD runtime through `await load.usdBrep()`. Pass its absolute module and WASM URLs to a module Worker, then return indexed positions, normals and UVs. Build once in `setup`. Camera changes and material swaps belong in `frame`.

## Shape the large surfaces first

1. Choose units, an up axis and one origin. Compare the top, front and side silhouettes at matched scale before matching a perspective photograph. Trace the panel gaps separately. A groove in a rubber finish rarely belongs in the shell control net.
2. Define each broad face with a few long sections. Use a regular control net for a smooth crown. Use a skin through sections when a mating profile must be interpolated. Check between the sections for overshoot.
3. Give adjoining parts one shared rail. Match its direction, parameter range, knot basis and sample stations. Derive both sides of a gap from that rail. Check the width across the surface as well as its projection.
4. Cut openings after the parent face is fair. Reuse the same cutting curves for a recess and its insert. Add edge returns and thickness separately so a tiny radius does not pull in the broad surface.
5. For a rounded opening, wrap a transition strip around the end. A quintic section can match position, tangent and curvature at both ends. Compare derivatives in the same physical coordinates. A circular fillet or three independently rounded edges do not guarantee a G2 corner.

## Inspect before adding materials

- Compare the untrimmed face, the trimmed tessellation and a reflective MatCap from the same cameras. Use grazing views and moving zebra bands to reveal dents. If a highlight reverses on the parent face, simplify the rails or redistribute the poles there.
- Distinguish control polygons, surface isolines and actual mesh edges. Hide only known triangulation diagonals. Leave clipped triangles unpaired. Avoid collapsing an entire bottom ring into one vertex.
- Sample distance, normal angle and normal curvature across each smooth join, including between stations. Check triangle winding and area separately. Matching samples do not prove continuity everywhere.
- Keep tessellation independent of shape. Change the input curves or trim domain, then evaluate the surface again. Moving sampled vertices or smoothing their normals can hide a faulty join.

## Costs and limits

Transfer typed arrays to the viewer and release the Worker after use or cancellation. Request inspection grids only when needed. Measure module loading, surface construction, tessellation and first display separately. A short build can still produce a mesh that is expensive to trace.

This workflow requires the web viewer. The CAD runtime is loaded on demand. The CLI and native viewer do not supply it. Use the resulting meshes for visualization, without assuming they are closed solids.
