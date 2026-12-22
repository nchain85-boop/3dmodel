"""Turns shapes into a finished model: materials, baked shading, a preview and a GLB file."""
import sys
import time

import bpy
import bmesh  # comes with bpy, so it must follow it
import numpy as np

START = time.time()


def say(*words):
    print(f"[{time.time() - START:5.0f} s]", *words, flush=True)


def begin():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.view_settings.view_transform = "Standard"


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


def lettering(words, height, depth, spacing=1.0):
    """Raised letters that face +z, centred on the origin."""
    from shapes import Shape

    curve = bpy.data.curves.new("words", "FONT")
    curve.body, curve.size, curve.extrude, curve.bevel_depth = words, height * 1.4, depth / 2, depth * 0.15
    curve.align_x, curve.align_y, curve.space_character, curve.resolution_u = "CENTER", "CENTER", spacing, 3
    o = bpy.data.objects.new("words", curve)
    bpy.context.collection.objects.link(o)
    select(o)
    bpy.ops.object.convert(target="MESH")
    mesh = bpy.context.object.data
    mesh.calc_loop_triangles()
    shape = Shape([v.co[:] for v in mesh.vertices], [t.vertices[:] for t in mesh.loop_triangles])
    bpy.data.objects.remove(bpy.context.object)
    return shape


def material(name, color, metal=0.0, rough=0.5, picture=None, relief=None, alpha=1.0, folder=None, surface=None):
    """Plain glTF settings only, so that the page shows what is set here. The colour is linear."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    main = nodes["Principled BSDF"]
    main.inputs["Base Color"].default_value = (*color, 1)
    main.inputs["Metallic"].default_value = metal
    main.inputs["Roughness"].default_value = rough
    main.inputs["Alpha"].default_value = alpha
    for image, socket in ((picture, "Base Color"), (relief, "Normal")):
        if image is None:
            continue
        path = f"{folder}/{name}-{socket.split()[-1].lower()}.png"
        image.save(path)
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(path)
        if socket == "Normal":
            node.image.colorspace_settings.name = "Non-Color"
            bump = nodes.new("ShaderNodeNormalMap")
            links.new(node.outputs["Color"], bump.inputs["Color"])
            links.new(bump.outputs["Normal"], main.inputs[socket])
        else:
            tint = nodes.new("ShaderNodeMix")
            tint.data_type, tint.blend_type, tint.inputs[0].default_value = "RGBA", "MULTIPLY", 1
            tint.inputs[7].default_value = (*color, 1)
            links.new(node.outputs["Color"], tint.inputs[6])
            links.new(tint.outputs[2], main.inputs[socket])
    if surface is not None:  # one picture for roughness (green) and metal (blue)
        path = f"{folder}/{name}-surface.png"
        surface.save(path)
        node, split = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeSeparateColor")
        node.image = bpy.data.images.load(path)
        node.image.colorspace_settings.name = "Non-Color"
        links.new(node.outputs["Color"], split.inputs[0])
        links.new(split.outputs["Green"], main.inputs["Roughness"])
        links.new(split.outputs["Blue"], main.inputs["Metallic"])
    return m


def build(name, shape, surface, angle=35, longest=None, weld=1e-4, limit=None):
    """One Blender object. Faces that meet at less than `angle` degrees look smooth. `limit` caps the triangles."""
    mesh = bpy.data.meshes.new(name)
    p = shape.points
    mesh.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1), [], shape.faces)
    if np.any(shape.uv):
        mesh.uv_layers.new(name="picture").data.foreach_set("uv", shape.uv.ravel())
    mesh.materials.append(surface)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    b = bmesh.new()
    b.from_mesh(mesh)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=weld)
    bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=weld)
    bmesh.ops.triangulate(b, faces=b.faces)
    for _ in range(5 if longest else 0):
        long = [e for e in b.edges if e.calc_length() > longest]
        if not long:
            break
        bmesh.ops.subdivide_edges(b, edges=long, cuts=1)
        bmesh.ops.triangulate(b, faces=b.faces)
    b.to_mesh(mesh)
    b.free()
    if limit and triangles(o) > limit:
        modify(o, "DECIMATE", ratio=limit / triangles(o))
    select(o)
    bpy.ops.object.shade_smooth_by_angle(angle=np.radians(angle))
    say(name, triangles(o))
    return o


def bake(objects, reach, dirt=1.2, wear=0.0, samples=12):
    """Darkens hollows, and lightens edges by `wear`. The result is kept at each corner of the mesh."""
    bpy.context.scene.cycles.samples = samples
    shade = bpy.data.materials.new("shade")
    shade.use_nodes = True
    nodes, links = shade.node_tree.nodes, shade.node_tree.links
    nodes.clear()
    hollow, power = nodes.new("ShaderNodeAmbientOcclusion"), nodes.new("ShaderNodeMath")
    hollow.samples = 16
    hollow.inputs["Distance"].default_value = reach
    power.operation, power.inputs[1].default_value = "POWER", dirt
    links.new(hollow.outputs["AO"], power.inputs[0])
    edge, ramp, both = nodes.new("ShaderNodeNewGeometry"), nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMath")
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.44, 0.58
    ramp.inputs["To Min"].default_value, ramp.inputs["To Max"].default_value = 1 - wear, 1
    links.new(edge.outputs["Pointiness"], ramp.inputs["Value"])
    both.operation = "MULTIPLY"
    links.new(power.outputs[0], both.inputs[0])
    links.new(ramp.outputs["Result"], both.inputs[1])
    light, out = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
    links.new(both.outputs[0], light.inputs["Color"])
    links.new(light.outputs[0], out.inputs["Surface"])
    kept = [o.data.materials[0] for o in objects]
    for o in objects:
        o.data.materials[0] = shade
        o.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    for o in objects:
        select(o)
        bpy.ops.object.bake(type="EMIT", target="VERTEX_COLORS")
    for o, m in zip(objects, kept):
        o.data.materials[0] = m
    say("baked")


def export(objects, path, scale=1.0):
    for o in objects:
        o.scale = (scale,) * 3
    select(*objects)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_image_format="WEBP", export_image_quality=82,
                              export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True)
    say("saved", path)


def export_far(objects, path, budget=7000, keep={}):
    """The same model for the far side of the hall: few faces and plain colours. Call it after export.
    `keep` names the objects that keep their picture, and how many dots wide it may be."""
    total = sum(triangles(o) for o in objects)
    copies = []
    for o in objects:
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.collection.objects.link(c)
        old = o.data.materials[0].node_tree.nodes["Principled BSDF"].inputs
        color = tuple(old["Base Color"].default_value)[:3]
        if old["Base Color"].links:
            image = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and n.image.colorspace_settings.name != "Non-Color")
            color = np.array(image.pixels[:], np.float32).reshape(-1, 4)[:, :3].mean(0) ** 2.2 * color
        c.data.materials[0] = material(o.name + "-far", color, 0 if old["Metallic"].links else old["Metallic"].default_value, old["Roughness"].default_value, alpha=old["Alpha"].default_value)
        if o.name in keep:
            for n in o.data.materials[0].node_tree.nodes:
                if n.type == "TEX_IMAGE":
                    n.image.scale(keep[o.name], round(keep[o.name] * n.image.size[1] / n.image.size[0]))
            c.data.materials[0] = o.data.materials[0]
        while o.name not in keep and c.data.uv_layers:
            c.data.uv_layers.remove(c.data.uv_layers[0])
        share = max(120, budget * triangles(o) / total)
        if triangles(c) > share:
            modify(c, "DECIMATE", ratio=share / triangles(c))
        copies.append(c)
    say("far", sum(triangles(c) for c in copies))
    export(copies, path)


def preview(path, eye, target, size=(900, 700), lens=60, samples=24, sky=0.9):
    """A quick look, lit from all sides like the hall. It is only for checking the work."""
    from mathutils import Vector

    scene = bpy.context.scene
    place = lambda p: Vector((p[0], -p[2], p[1]))
    if not scene.world:
        scene.world = bpy.data.worlds.new("sky")
        scene.world.use_nodes = True
        nodes, links = scene.world.node_tree.nodes, scene.world.node_tree.links
        ramp, where = nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeTexCoord")
        split = nodes.new("ShaderNodeSeparateXYZ")
        links.new(where.outputs["Generated"], split.inputs[0])
        links.new(split.outputs["Z"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], nodes["Background"].inputs["Color"])
        stops = ramp.color_ramp.elements
        stops[0].color, stops[1].color = (0.12, 0.09, 0.06, 1), (1, 0.98, 0.92, 1)
        nodes["Background"].inputs["Strength"].default_value = sky
        lamp = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        lamp.data.energy, lamp.rotation_euler = 2.2, (0.7, 0.35, 0.3)
        scene.collection.objects.link(lamp)
        for m in bpy.data.materials:  # the baked shading, as the page applies it
            main = m.node_tree and m.node_tree.nodes.get("Principled BSDF")
            if not main:
                continue
            shade, mix = m.node_tree.nodes.new("ShaderNodeVertexColor"), m.node_tree.nodes.new("ShaderNodeMix")
            shade.layer_name = "Color"
            mix.data_type, mix.blend_type, mix.inputs[0].default_value = "RGBA", "MULTIPLY", 1
            socket = main.inputs["Base Color"]
            if socket.links:
                m.node_tree.links.new(socket.links[0].from_socket, mix.inputs[6])
            else:
                mix.inputs[6].default_value = socket.default_value
            m.node_tree.links.new(shade.outputs["Color"], mix.inputs[7])
            m.node_tree.links.new(mix.outputs[2], socket)
    camera = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    scene.collection.objects.link(camera)
    camera.data.lens, camera.data.clip_end = lens, 1e4
    camera.location = place(eye)
    camera.rotation_euler = (place(target) - place(eye)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.cycles.samples, scene.cycles.use_denoising = samples, True
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    say("drew", path)


FAST = "--fast" in sys.argv
