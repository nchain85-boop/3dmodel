"""Carves the armoire in Blender and bakes its shading.

    node scripts/armoire/export-pieces.ts pieces.bin
    python scripts/armoire/build.py pieces.bin out/        # needs: pip install bpy
"""
import json, sys, time
from pathlib import Path

import bpy
import bmesh  # comes with bpy, so it must follow it
import numpy as np

SOURCE, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
VOXEL = 0.0018
CARVING_TRIANGLES = 190_000
START = time.time()


def say(*words):
    print(f"[{time.time() - START:5.0f} s]", *words, flush=True)


def select(*objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def modify(o, kind, **settings):
    m = o.modifiers.new(kind, kind)
    for k, v in settings.items():
        setattr(m, k, v)
    select(o)
    bpy.ops.object.modifier_apply(modifier=m.name)


def triangles(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def read_pieces():
    raw = SOURCE.read_bytes()
    end = raw.index(b"\n")
    at = end + 1
    for piece in json.loads(raw[:end]):
        n, t = piece["vertices"], piece["triangles"]
        points = np.frombuffer(raw, "<f4", n * 3, at).reshape(-1, 3)
        at += n * 12
        faces = np.frombuffer(raw, "<u4", t * 3, at).reshape(-1, 3)
        at += t * 12
        # The page has y up and faces +z. Blender has z up and faces -y.
        yield piece, np.stack([points[:, 0], -points[:, 2], points[:, 1]], 1), faces


def join(name, pieces):
    """One object from many pieces, each welded to itself but not to its neighbours."""
    points, faces, n = [], [], 0
    for p, f in pieces:
        keys, first, back = np.unique(np.round(p, 5), axis=0, return_index=True, return_inverse=True)
        f = back.reshape(-1)[f]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        points.append(p[first])
        faces.append(f + n)
        n += len(first)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.concatenate(points), [], np.concatenate(faces))
    mesh.validate()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    return o


def tidy(o, longest=None):
    """Closes the ends of bars, so that they have an inside. Cuts long faces, so that they can hold shading."""
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0)
    bmesh.ops.triangulate(b, faces=b.faces)
    if longest:
        for _ in range(6):
            long = [e for e in b.edges if e.calc_length() > longest]
            if not long:
                break
            bmesh.ops.subdivide_edges(b, edges=long, cuts=1)
            bmesh.ops.triangulate(b, faces=b.faces)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()


def solid(name, pieces, thickness):
    sheets = [(p, f) for piece, p, f in pieces if piece["sheet"]]
    bodies = [(p, f) for piece, p, f in pieces if not piece["sheet"]]
    parts = [join(name, bodies)]
    tidy(parts[0])
    if sheets:
        s = join(name + "-sheets", sheets)
        modify(s, "SOLIDIFY", thickness=thickness, offset=-1)
        parts.append(s)
    select(*parts)
    bpy.ops.object.join()
    return bpy.context.object


def smooth_by_angle(o, degrees):
    select(o)
    bpy.ops.object.shade_smooth_by_angle(angle=np.radians(degrees))


def grain_map(o, seed):
    """Runs the grain along the longest side of each loose piece."""
    mesh = o.data
    count = len(mesh.vertices)
    points = np.empty(count * 3)
    mesh.vertices.foreach_get("co", points)
    points = points.reshape(-1, 3)
    edges = np.empty(len(mesh.edges) * 2, int)
    mesh.edges.foreach_get("vertices", edges)
    edges = edges.reshape(-1, 2)
    label = np.arange(count)
    while True:
        low = np.minimum(label[edges[:, 0]], label[edges[:, 1]])
        new = label.copy()
        np.minimum.at(new, edges[:, 0], low)
        np.minimum.at(new, edges[:, 1], low)
        new = new[new]
        if (new == label).all():
            break
        label = new
    _, piece = np.unique(label, return_inverse=True)
    most, least = np.full((piece.max() + 1, 3), -np.inf), np.full((piece.max() + 1, 3), np.inf)
    np.maximum.at(most, piece, points)
    np.minimum.at(least, piece, points)
    along = (most - least).argmax(1)
    shift = np.random.default_rng(seed).random((len(along), 2))
    uv = mesh.uv_layers.new(name="grain")
    values = np.empty((len(mesh.loops), 2))
    for poly in mesh.polygons:
        k = piece[poly.vertices[0]]
        through = int(np.abs(np.array(poly.normal)).argmax())
        length = along[k] if along[k] != through else (through + 1) % 3
        across = 3 - through - length
        for i in poly.loop_indices:
            p = points[mesh.loops[i].vertex_index]
            values[i] = p[across] * 2 + shift[k, 0], p[length] + shift[k, 1]
    uv.data.foreach_set("uv", values.ravel())


def worn(o, reach, dirt, wear, image=None):
    """Bakes hollows dark and edges light: to each corner, or to an image where the faces are large."""
    material = bpy.data.materials.new(o.name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    hollow = nodes.new("ShaderNodeAmbientOcclusion")
    hollow.samples = 16
    hollow.inputs["Distance"].default_value = reach
    power = nodes.new("ShaderNodeMath")
    power.operation = "POWER"
    power.inputs[1].default_value = dirt
    links.new(hollow.outputs["AO"], power.inputs[0])
    shade = power.outputs[0]
    if wear:
        edge = nodes.new("ShaderNodeNewGeometry")
        ramp = nodes.new("ShaderNodeMapRange")
        ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.44, 0.58
        ramp.inputs["To Min"].default_value, ramp.inputs["To Max"].default_value = 1 - wear, 1 + wear * 0.6
        links.new(edge.outputs["Pointiness"], ramp.inputs["Value"])
        both = nodes.new("ShaderNodeMath")
        both.operation = "MULTIPLY"
        links.new(shade, both.inputs[0])
        links.new(ramp.outputs["Result"], both.inputs[1])
        shade = both.outputs[0]
    light, out = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
    links.new(shade, light.inputs["Color"])
    links.new(light.outputs[0], out.inputs["Surface"])
    o.data.materials.clear()
    o.data.materials.append(material)
    if image:
        target = nodes.new("ShaderNodeTexImage")
        target.image = image
        nodes.active = target
    return material


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.view_settings.view_transform = "Standard"

    by_part = {}
    for piece, p, f in read_pieces():
        by_part.setdefault(piece["part"], []).append((piece, p, f))

    oak = join("oak", [(p, f) for _, p, f in by_part["oak"]])
    modify(oak, "DECIMATE", decimate_type="DISSOLVE", angle_limit=np.radians(1))
    modify(oak, "BEVEL", width=0.0028, segments=2, limit_method="ANGLE", angle_limit=np.radians(35), use_clamp_overlap=True)
    modify(oak, "TRIANGULATE")
    smooth_by_angle(oak, 32)
    say("oak", triangles(oak))

    carving = solid("carving", by_part["carving"], 0.0055)
    say("carving, as sheets and bodies", triangles(carving))
    modify(carving, "REMESH", mode="VOXEL", voxel_size=VOXEL)
    say("carving, as one body", triangles(carving))
    modify(carving, "SMOOTH", factor=0.5, iterations=2)
    # The back is never seen: it lies inside the case.
    fine = carving.copy()
    fine.data = carving.data.copy()
    bpy.context.collection.objects.link(fine)
    modify(carving, "DECIMATE", ratio=min(1, CARVING_TRIANGLES / triangles(carving)))
    for o in (carving, fine):
        select(o)
        bpy.ops.object.shade_smooth()
    modify(carving, "DATA_TRANSFER", object=fine, use_loop_data=True, data_types_loops={"CUSTOM_NORMAL"}, loop_mapping="POLYINTERP_NEAREST")
    bpy.data.objects.remove(fine)
    say("carving, for the page", triangles(carving))

    brass = solid("brass", by_part["brass"], 0.004)
    modify(brass, "DECIMATE", ratio=min(1, 90_000 / triangles(brass)))
    tidy(brass, longest=0.02)
    smooth_by_angle(brass, 40)
    say("brass", triangles(brass))
    lining = join("lining", [(p, f) for _, p, f in by_part["lining"]])

    grain_map(oak, 1851)
    for o in (oak, lining):
        o.data.uv_layers.new(name="shade")
        o.data.uv_layers.active_index = len(o.data.uv_layers) - 1
    select(oak, lining)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.0015, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    image = bpy.data.images.new("shade", 2048, 2048)
    for o in (oak, lining):
        worn(o, 0.05, 1.5, 0.0, image)
    select(oak, lining)
    bpy.ops.object.bake(type="EMIT", margin=6, use_clear=True)
    image.filepath_raw = str(OUT / "armoire-shade.png")
    image.file_format = "PNG"
    image.save()
    say("baked the oak")
    for o, reach, dirt, wear in ((carving, 0.035, 1.5, 0.4), (brass, 0.03, 0.9, 0.12)):
        worn(o, reach, dirt, wear)
        o.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        select(o)
        bpy.ops.object.bake(type="EMIT", target="VERTEX_COLORS")
        say("baked the", o.name)
    for o in (oak, carving, brass, lining):
        o.data.materials.clear()
    select(oak, carving, brass, lining)
    bpy.ops.export_scene.gltf(filepath=str(OUT / "armoire.glb"), use_selection=True, export_materials="NONE", export_vertex_color="ACTIVE",
                              export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_yup=True)
    say("done")


main()
