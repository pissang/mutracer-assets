#!/usr/bin/env python3
"""Step 2 of the dining-room OpenUSD export: author the stage with pxr.

    python build_usd.py --extract work/dining-usd --out assets/dining-room-usd

Reads the files written by extract.mjs (scene.json, geometry.bin, materials,
textures, sky.hdr) and writes dining-room.usda (stage, camera, lights,
materials) plus dining-room.geometry.usdc (meshes) next to the copied assets.
"""
import argparse
import json
import math
import re
import shutil
from pathlib import Path

import numpy as np
from pxr import Gf, Sdf, Usd, UsdGeom, UsdLux, UsdShade, Vt

# OpenPBR field (MuTracer's name) -> MaterialX input name on ND_open_pbr_surface_surfaceshader.
SNAKE = {"opacity": "geometry_opacity", "thinWalled": "geometry_thin_walled", "doubleSided": "double_sided"}


def input_name(field):
    return SNAKE.get(field) or re.sub(r"([A-Z])", lambda m: "_" + m.group(1).lower(), field)


PAINTING_MTLX = """<?xml version="1.0"?>
<!--
  Painting canvas: the procedural abstract painting of the dining-room scene
  (textures/painting.png, drawn by the scene's own software rasterizer) on an
  OpenPBR surface. CC0 1.0, Yi Shen.
-->
<materialx version="1.39" colorspace="lin_rec709">
  <nodegraph name="NG_painting">
    <!-- Mesh UVs run v-up (v = 0 at the painting's bottom edge); MuTracer samples
         images with v = 0 at the top row, so the lookup flips v. -->
    <texcoord name="uv" type="vector2" />
    <multiply name="uv_scaled" type="vector2">
      <input name="in1" type="vector2" nodename="uv" />
      <input name="in2" type="vector2" value="1, -1" />
    </multiply>
    <add name="uv_flipped" type="vector2">
      <input name="in1" type="vector2" nodename="uv_scaled" />
      <input name="in2" type="vector2" value="0, 1" />
    </add>
    <image name="painting_color" type="color3">
      <input name="file" type="filename" value="../textures/painting.png" colorspace="srgb_texture" />
      <input name="texcoord" type="vector2" nodename="uv_flipped" />
      <input name="uaddressmode" type="string" value="clamp" />
      <input name="vaddressmode" type="string" value="clamp" />
    </image>
    <output name="base_color_out" type="color3" nodename="painting_color" />
  </nodegraph>
  <open_pbr_surface name="SR_painting" type="surfaceshader">
    <input name="base_color" type="color3" nodegraph="NG_painting" output="base_color_out" />
    <input name="specular_roughness" type="float" value="0.85" />
  </open_pbr_surface>
  <surfacematerial name="Painting" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="SR_painting" />
  </surfacematerial>
</materialx>
"""

# Materials whose values live in a generated MaterialX document instead of constants.
TEXTURED = {"painting": PAINTING_MTLX}


def pascal(name):
    return "".join(part.capitalize() for part in name.split("_"))


def vec(values):
    return Gf.Vec3f(*values)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--extract", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    src, out = args.extract, args.out
    scene = json.loads((src / "scene.json").read_text())
    blob = np.fromfile(src / "geometry.bin", dtype=np.uint8)
    out.mkdir(parents=True, exist_ok=True)
    for sub in ("materials", "textures"):
        shutil.rmtree(out / sub, ignore_errors=True)
        (out / sub).mkdir()
    root_path, geo_path = out / "dining-room.usda", out / "dining-room.geometry.usdc"
    for path in (root_path, geo_path):
        path.unlink(missing_ok=True)

    # Copy the documents and images the stage references.
    shutil.copy(src / scene["environment"]["file"], out / "sky.hdr")
    for name, entry in scene["materials"].items():
        if entry["kind"] == "materialx":
            shutil.copy(src / entry["file"], out / "materials" / f"{name}.mtlx")
        elif name in TEXTURED:
            (out / "materials" / f"{name}.mtlx").write_text(TEXTURED[name])
            shutil.copy(src / entry["texture"]["file"], out / entry["texture"]["file"])

    fps = scene["fps"]
    geo_layer = Sdf.Layer.CreateNew(str(geo_path))
    stage = Usd.Stage.CreateNew(str(root_path))
    stage.GetRootLayer().subLayerPaths.append("./dining-room.geometry.usdc")
    UsdGeom.SetStageUpAxis(stage, UsdGeom.Tokens.y)
    UsdGeom.SetStageMetersPerUnit(stage, 1.0)
    stage.SetStartTimeCode(0)
    stage.SetEndTimeCode(scene["frames"] - 1)
    stage.SetTimeCodesPerSecond(fps)
    stage.SetFramesPerSecond(fps)
    stage.GetRootLayer().documentation = (
        "Dining room with a flower vase, place settings and sunlit window, exported from the MuTracer "
        "dining-table shot module. Y up, metres, 24 fps, 120 frames. CC0 1.0 (Yi Shen)."
    )
    world = UsdGeom.Xform.Define(stage, "/World")
    stage.SetDefaultPrim(world.GetPrim())
    Usd.ModelAPI(world.GetPrim()).SetKind("assembly")

    # --- Materials ---------------------------------------------------------
    UsdGeom.Scope.Define(stage, "/World/Looks")
    material_paths = {}
    for name, entry in scene["materials"].items():
        path = Sdf.Path(f"/World/Looks/{pascal(name)}")
        material = UsdShade.Material.Define(stage, path)
        material_paths[name] = path
        if entry["kind"] == "materialx" or name in TEXTURED:
            shader = UsdShade.Shader.Define(stage, path.AppendChild("MaterialX"))
            shader.SetSourceAsset(Sdf.AssetPath(f"./materials/{name}.mtlx"), "mtlx")
            surface = shader.CreateOutput("surface", Sdf.ValueTypeNames.Token)
            material.CreateSurfaceOutput("mtlx").ConnectToSource(surface)
            continue
        shader = UsdShade.Shader.Define(stage, path.AppendChild("OpenPBR"))
        shader.CreateIdAttr("ND_open_pbr_surface_surfaceshader")
        for field, value in entry["values"].items():
            if isinstance(value, bool):
                kind = Sdf.ValueTypeNames.Bool
            elif isinstance(value, list):
                kind, value = Sdf.ValueTypeNames.Color3f, vec(value)
            else:
                kind = Sdf.ValueTypeNames.Float
            shader.CreateInput(input_name(field), kind).Set(value)
        material.CreateSurfaceOutput().ConnectToSource(shader.CreateOutput("surface", Sdf.ValueTypeNames.Token))

    # --- Camera ------------------------------------------------------------
    cam = scene["camera"]
    sensor_h = cam["frames"][0]["sensorHeight"]  # millimetres
    aperture_v = sensor_h / 100.0  # tenths of a scene unit; one unit is a metre
    aperture_h = aperture_v * cam["aspect"]
    focal = aperture_v / (2 * math.tan(math.radians(cam["fovY"]) / 2))
    camera = UsdGeom.Camera.Define(stage, "/World/Camera")
    camera.CreateProjectionAttr(UsdGeom.Tokens.perspective)
    camera.CreateVerticalApertureAttr(aperture_v)
    camera.CreateHorizontalApertureAttr(aperture_h)
    camera.CreateFocalLengthAttr(focal)
    camera.CreateClippingRangeAttr(Gf.Vec2f(cam["near"], cam["far"]))
    xf = camera.AddTransformOp()
    fstop, focus = camera.CreateFStopAttr(), camera.CreateFocusDistanceAttr()
    for frame in cam["frames"]:
        t = frame["frame"]
        xf.Set(Gf.Matrix4d(*frame["matrix"]), t)
        fstop.Set(frame["fStop"], t)
        focus.Set(frame["focusDistance"], t)

    # --- Lights ------------------------------------------------------------
    UsdGeom.Scope.Define(stage, "/World/Lights")
    for light in scene["lights"]:
        sun = UsdLux.DistantLight.Define(stage, f"/World/Lights/{pascal(light['name'])}")
        sun.CreateIntensityAttr(light["intensity"])
        sun.CreateColorAttr(vec(light["color"]))
        sun.CreateAngleAttr(0.0)
        sun.CreateNormalizeAttr(True)
        UsdGeom.Xformable(sun).AddTransformOp().Set(Gf.Matrix4d(*light["matrix"]))
    dome = UsdLux.DomeLight.Define(stage, "/World/Lights/Sky")
    dome.CreateTextureFileAttr(Sdf.AssetPath("./sky.hdr"))
    dome.CreateTextureFormatAttr(UsdLux.Tokens.latlong)
    dome.CreateIntensityAttr(scene["environment"]["intensity"])

    # --- Meshes (authored into the geometry layer) -------------------------
    stage.SetEditTarget(Usd.EditTarget(geo_layer))
    UsdGeom.Scope.Define(stage, "/World/Geometry")
    counts = {}
    for mesh in scene["meshes"]:
        counts[mesh["material"]] = counts.get(mesh["material"], 0) + 1
    f32 = lambda off, n: blob[off:off + n * 4].view(np.float32)
    for mesh in scene["meshes"]:
        name = mesh["material"]
        prim_name = pascal(name) + (f"_{mesh['ordinal']:03d}" if counts[name] > 1 else "")
        usd = UsdGeom.Mesh.Define(stage, f"/World/Geometry/{prim_name}")
        n_vertices, n_indices = mesh["vertices"], mesh["indices"]
        points = f32(mesh["positions"], n_vertices * 3).reshape(-1, 3)
        usd.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(points))
        usd.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(n_indices // 3, 3, dtype=np.int32)))
        indices = blob[mesh["triangleIndices"]:mesh["triangleIndices"] + n_indices * 4].view(np.uint32).astype(np.int32)
        usd.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(indices))
        usd.CreateExtentAttr(Vt.Vec3fArray([Gf.Vec3f(*map(float, points.min(axis=0))), Gf.Vec3f(*map(float, points.max(axis=0)))]))
        usd.CreateSubdivisionSchemeAttr(UsdGeom.Tokens.none)
        usd.CreateOrientationAttr(UsdGeom.Tokens.rightHanded)
        usd.CreateDoubleSidedAttr(bool(scene["materials"][name]["doubleSided"]))
        if mesh["normals"] is not None:
            usd.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(f32(mesh["normals"], n_vertices * 3).reshape(-1, 3)))
            usd.SetNormalsInterpolation(UsdGeom.Tokens.vertex)
        if mesh["uvs"] is not None:
            st = UsdGeom.PrimvarsAPI(usd).CreatePrimvar("st", Sdf.ValueTypeNames.TexCoord2fArray, UsdGeom.Tokens.vertex)
            st.Set(Vt.Vec2fArray.FromNumpy(f32(mesh["uvs"], n_vertices * 2).reshape(-1, 2)))
        usd.AddTransformOp().Set(Gf.Matrix4d(*mesh["matrix"]))
        UsdShade.MaterialBindingAPI.Apply(usd.GetPrim()).Bind(UsdShade.Material(stage.GetPrimAtPath(material_paths[name])))
    geo_layer.Save()
    stage.SetEditTarget(stage.GetRootLayer())
    stage.GetRootLayer().Save()
    print(json.dumps({"meshes": len(scene["meshes"]), "materials": len(scene["materials"]),
                      "usda": root_path.stat().st_size, "usdc": geo_path.stat().st_size}))


if __name__ == "__main__":
    main()
