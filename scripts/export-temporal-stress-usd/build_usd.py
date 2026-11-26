#!/usr/bin/env python3
"""Step 2 of the temporal-stress OpenUSD export: author the stage with pxr.

    python build_usd.py --extract work/temporal-stress-usd --out assets/temporal-stress-usd

Reads scene.json, geometry.bin and textures/ written by extract.mjs and writes
temporal-stress.usda (stage, cameras, lights, materials, animation),
temporal-stress.geometry.usdc (meshes), materials/*.mtlx for the four textured
materials, sky.hdr, and temporal-stress.usdz packing all of them.
"""
import argparse
import json
import math
import re
import shutil
import struct
from pathlib import Path

import numpy as np
from pxr import Gf, Sdf, Usd, UsdGeom, UsdLux, UsdShade, Vt

NAME = "temporal-stress"
SNAKE = {"opacity": "geometry_opacity", "thinWalled": "geometry_thin_walled", "doubleSided": "double_sided"}
LICENSE = "CC0 1.0, Yi Shen"


def input_name(field):
    return SNAKE.get(field) or re.sub(r"([A-Z])", lambda m: "_" + m.group(1).lower(), field)


def pascal(name):
    return "".join(part.capitalize() for part in name.split("_"))


def mtlx_value(value):
    return ", ".join(f"{v:g}" for v in value) if isinstance(value, list) else f"{value:g}"


def textured_mtlx(name, entry):
    """OpenPBR surface whose base colour is a repeating sRGB texture times the constant base colour."""
    tex, values = entry["texture"], dict(entry["values"])
    tint = values.pop("baseColor", [1, 1, 1])
    lines = [
        '<?xml version="1.0"?>',
        f"<!-- {name}: procedural texture from the temporal stress room ({tex['width']} x {tex['height']}, repeated"
        f" {tex['uvScale'][0]:g} times per UV unit; UVs are in metres). {LICENSE}. -->",
        '<materialx version="1.39" colorspace="lin_rec709">',
        f'  <nodegraph name="NG_{name}">',
        '    <texcoord name="uv" type="vector2" />',
        '    <multiply name="uv_scaled" type="vector2">',
        '      <input name="in1" type="vector2" nodename="uv" />',
        f'      <input name="in2" type="vector2" value="{mtlx_value(tex["uvScale"])}" />',
        "    </multiply>",
        '    <image name="texture" type="color3">',
        f'      <input name="file" type="filename" value="../{tex["file"]}" colorspace="srgb_texture" />',
        '      <input name="texcoord" type="vector2" nodename="uv_scaled" />',
        '      <input name="uaddressmode" type="string" value="periodic" />',
        '      <input name="vaddressmode" type="string" value="periodic" />',
        "    </image>",
        '    <multiply name="tinted" type="color3">',
        '      <input name="in1" type="color3" nodename="texture" />',
        f'      <input name="in2" type="color3" value="{mtlx_value(tint)}" />',
        "    </multiply>",
        '    <output name="base_color_out" type="color3" nodename="tinted" />',
        "  </nodegraph>",
        f'  <open_pbr_surface name="SR_{name}" type="surfaceshader">',
        f'    <input name="base_color" type="color3" nodegraph="NG_{name}" output="base_color_out" />',
    ]
    for field, value in values.items():
        kind = "color3" if isinstance(value, list) else "boolean" if isinstance(value, bool) else "float"
        text = str(value).lower() if isinstance(value, bool) else mtlx_value(value)
        lines.append(f'    <input name="{input_name(field)}" type="{kind}" value="{text}" />')
    lines += [
        "  </open_pbr_surface>",
        f'  <surfacematerial name="{pascal(name)}" type="material">',
        f'    <input name="surfaceshader" type="surfaceshader" nodename="SR_{name}" />',
        "  </surfacematerial>",
        "</materialx>",
        "",
    ]
    return "\n".join(lines)


def constant_hdr(path, color, width=16, height=8):
    """Uniform Radiance RGBE environment: the shot's AmbientLight as a dome texture."""
    peak = max(color)
    exponent = math.ceil(math.log2(peak) + 1e-9)
    scale = 256 / 2 ** exponent
    pixel = bytes([min(255, round(c * scale)) for c in color] + [exponent + 128])
    header = f"#?RADIANCE\n# Uniform sky, {LICENSE}\nFORMAT=32-bit_rle_rgbe\n\n-Y {height} +X {width}\n".encode()
    path.write_bytes(header + pixel * (width * height))


def camera_prim(stage, path, near, far):
    camera = UsdGeom.Camera.Define(stage, path)
    camera.CreateProjectionAttr(UsdGeom.Tokens.perspective)
    camera.CreateClippingRangeAttr(Gf.Vec2f(near, far))
    return camera


def lens(camera, sensor_mm, fov, time=None):
    """Sensor height in millimetres maps to aperture in tenths of a metre."""
    aperture = sensor_mm / 100.0
    focal = aperture / (2 * math.tan(math.radians(fov) / 2))
    args = () if time is None else (time,)
    camera.GetVerticalApertureAttr().Set(aperture, *args)
    camera.GetHorizontalApertureAttr().Set(aperture * 16 / 9, *args)
    camera.GetFocalLengthAttr().Set(focal, *args)


def look_at(position, target):
    eye, aim = Gf.Vec3d(*position), Gf.Vec3d(*target)
    # Gf's LookAt builds the world-to-camera matrix; invert it for the camera transform.
    return Gf.Matrix4d().SetLookAt(eye, aim, Gf.Vec3d(0, 1, 0)).GetInverse()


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
    root_path, geo_path, usdz_path = out / f"{NAME}.usda", out / f"{NAME}.geometry.usdc", out / f"{NAME}.usdz"
    for path in (root_path, geo_path, usdz_path):
        path.unlink(missing_ok=True)

    lights = scene["lights"]
    constant_hdr(out / "sky.hdr", [c * 1.0 for c in lights["sky"]["color"]])
    for name, entry in scene["materials"].items():
        if "texture" in entry:
            shutil.copy(src / entry["texture"]["file"], out / entry["texture"]["file"])
            (out / "materials" / f"{name}.mtlx").write_text(textured_mtlx(name, entry))

    fps, frames = scene["fps"], scene["frames"]
    geo_layer = Sdf.Layer.CreateNew(str(geo_path))
    stage = Usd.Stage.CreateNew(str(root_path))
    stage.GetRootLayer().subLayerPaths.append(f"./{NAME}.geometry.usdc")
    UsdGeom.SetStageUpAxis(stage, UsdGeom.Tokens.y)
    UsdGeom.SetStageMetersPerUnit(stage, 1.0)
    stage.SetStartTimeCode(0)
    stage.SetEndTimeCode(frames - 1)
    stage.SetTimeCodesPerSecond(fps)
    stage.SetFramesPerSecond(fps)
    stage.GetRootLayer().documentation = (
        "Temporal denoising stress room: mirror, chrome sphere, clear-coated table, striped wallpaper, blinds, "
        "candle, emissive screen and LED strip, moving props. Exported from the MuTracer temporal stress shot module. "
        f"Y up, metres, {fps} fps, {frames} frames. {LICENSE}."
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
        if "texture" in entry:
            if entry["animated"]:
                raise ValueError(f"Textured material {name} cannot animate in its MaterialX document.")
            shader = UsdShade.Shader.Define(stage, path.AppendChild("MaterialX"))
            shader.SetSourceAsset(Sdf.AssetPath(f"./materials/{name}.mtlx"), "mtlx")
            material.CreateSurfaceOutput("mtlx").ConnectToSource(shader.CreateOutput("surface", Sdf.ValueTypeNames.Token))
            continue
        shader = UsdShade.Shader.Define(stage, path.AppendChild("OpenPBR"))
        shader.CreateIdAttr("ND_open_pbr_surface_surfaceshader")

        def create(field, sample):
            if isinstance(sample, bool):
                return shader.CreateInput(input_name(field), Sdf.ValueTypeNames.Bool), lambda v: v
            if isinstance(sample, list):
                return shader.CreateInput(input_name(field), Sdf.ValueTypeNames.Color3f), lambda v: Gf.Vec3f(*v)
            return shader.CreateInput(input_name(field), Sdf.ValueTypeNames.Float), float

        for field, value in entry["values"].items():
            port, convert = create(field, value)
            port.Set(convert(value))
        for field, series in entry["animated"].items():
            port, convert = create(field, series[0])
            previous = None
            for t, value in enumerate(series):
                # Key only where the value changes, plus the frame before a change so steps stay steps.
                if value != previous or t == len(series) - 1 or series[t + 1] != value:
                    port.Set(convert(value), t)
                previous = value
        material.CreateSurfaceOutput().ConnectToSource(shader.CreateOutput("surface", Sdf.ValueTypeNames.Token))

    # --- Cameras -----------------------------------------------------------
    stress = scene["cameras"]["stress"]
    camera = camera_prim(stage, "/World/Camera", stress["near"], stress["far"])
    camera.GetPrim().SetDocumentation("Stress timeline: mirror view, slow pan, whip pan, dolly, cut at frame "
                                      f"{scene['cutFrame']}, orbit, focus pull. Holds its last pose after 10 s.")
    xf, fstop, focus = camera.AddTransformOp(), camera.CreateFStopAttr(), camera.CreateFocusDistanceAttr()
    for t, frame in enumerate(stress["frames"]):
        xf.Set(Gf.Matrix4d(*frame["matrix"]), t)
        lens(camera, frame["sensorHeight"], frame["fov"], t)
        fstop.Set(frame["fStop"], t)
        focus.Set(frame["focusDistance"], t)
    promo = scene["cameras"]["promo"]
    camera = camera_prim(stage, "/World/PromoCamera", promo["near"], promo["far"])
    camera.GetPrim().SetDocumentation("Smooth orbit around the table with a push-in, as in the denoising promo.")
    lens(camera, promo["sensorHeight"], promo["fov"])
    camera.CreateFStopAttr(0.0)
    xf = camera.AddTransformOp()
    for t, pose in enumerate(promo["frames"]):
        xf.Set(look_at(pose["position"], pose["target"]), t)

    # --- Lights ------------------------------------------------------------
    UsdGeom.Scope.Define(stage, "/World/Lights")
    sun = UsdLux.DistantLight.Define(stage, "/World/Lights/Sun")
    sun.CreateIntensityAttr(lights["sun"]["intensity"])
    sun.CreateColorAttr(Gf.Vec3f(*lights["sun"]["color"]))
    sun.CreateAngleAttr(0.0)
    sun.CreateNormalizeAttr(True)
    UsdGeom.Xformable(sun).AddTransformOp().Set(Gf.Matrix4d(*lights["sun"]["matrix"]))
    dome = UsdLux.DomeLight.Define(stage, "/World/Lights/Sky")
    dome.CreateTextureFileAttr(Sdf.AssetPath("./sky.hdr"))
    dome.CreateTextureFormatAttr(UsdLux.Tokens.latlong)
    dome.CreateIntensityAttr(lights["sky"]["intensity"])
    lamp = UsdLux.SphereLight.Define(stage, "/World/Lights/FloorLamp")
    lamp.CreateRadiusAttr(lights["lamp"]["radius"])
    lamp.CreateColorAttr(Gf.Vec3f(*lights["lamp"]["color"]))
    lamp.CreateNormalizeAttr(False)
    intensity = lamp.CreateIntensityAttr()
    series = [frame["intensity"] for frame in lights["lamp"]["frames"]]
    for t, value in enumerate(series):
        if t == 0 or t == len(series) - 1 or value != series[t - 1] or value != series[t + 1]:
            intensity.Set(value, t)
    UsdGeom.Xformable(lamp).AddTranslateOp().Set(Gf.Vec3d(*lights["lamp"]["frames"][0]["position"]))

    # --- Meshes (authored into the geometry layer) -------------------------
    stage.SetEditTarget(Usd.EditTarget(geo_layer))
    UsdGeom.Scope.Define(stage, "/World/Geometry")
    f32 = lambda off, n: blob[off:off + n * 4].view(np.float32)
    for mesh in scene["meshes"]:
        usd = UsdGeom.Mesh.Define(stage, f"/World/Geometry/{pascal(mesh['name'])}")
        n_vertices, n_indices = mesh["vertices"], mesh["indices"]
        points = f32(mesh["positions"], n_vertices * 3).reshape(-1, 3)
        usd.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(points))
        usd.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(n_indices // 3, 3, dtype=np.int32)))
        indices = blob[mesh["triangleIndices"]:mesh["triangleIndices"] + n_indices * 4].view(np.uint32).astype(np.int32)
        usd.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(indices))
        usd.CreateExtentAttr(Vt.Vec3fArray([Gf.Vec3f(*map(float, points.min(axis=0))), Gf.Vec3f(*map(float, points.max(axis=0)))]))
        usd.CreateSubdivisionSchemeAttr(UsdGeom.Tokens.none)
        usd.CreateOrientationAttr(UsdGeom.Tokens.rightHanded)
        usd.CreateDoubleSidedAttr(False)
        usd.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(f32(mesh["normals"], n_vertices * 3).reshape(-1, 3)))
        usd.SetNormalsInterpolation(UsdGeom.Tokens.vertex)
        if mesh["uvs"] is not None:
            st = UsdGeom.PrimvarsAPI(usd).CreatePrimvar("st", Sdf.ValueTypeNames.TexCoord2fArray, UsdGeom.Tokens.vertex)
            st.Set(Vt.Vec2fArray.FromNumpy(f32(mesh["uvs"], n_vertices * 2).reshape(-1, 2)))
        op = usd.AddTransformOp()
        if len(mesh["transforms"]) == 1:
            op.Set(Gf.Matrix4d(*mesh["transforms"][0]))
        else:
            for t, matrix in enumerate(mesh["transforms"]):
                op.Set(Gf.Matrix4d(*matrix), t)
        UsdShade.MaterialBindingAPI.Apply(usd.GetPrim()).Bind(UsdShade.Material(stage.GetPrimAtPath(material_paths[mesh["material"]])))
    geo_layer.Save()
    stage.SetEditTarget(stage.GetRootLayer())
    stage.GetRootLayer().Save()

    # --- USDZ: the same files at the same relative paths, root layer first. ----
    writer = Sdf.ZipFileWriter.CreateNew(str(usdz_path))
    members = [root_path, geo_path, out / "sky.hdr", *sorted((out / "materials").iterdir()), *sorted((out / "textures").iterdir())]
    for path in members:
        writer.AddFile(str(path), path.relative_to(out).as_posix())
    writer.Save()

    print(json.dumps({"meshes": len(scene["meshes"]), "materials": len(scene["materials"]), "frames": frames,
                      "usda": root_path.stat().st_size, "usdc": geo_path.stat().st_size, "usdz": usdz_path.stat().st_size}))


if __name__ == "__main__":
    main()
