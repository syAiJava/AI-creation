"""Build the offline skin and, optionally, the editable animation scene.

Python 3.11, bpy 4.5 and Node. See tools/README.md. No Blender runtime,
network access or glTF decoder is needed by the browser.
"""

import argparse
import base64
import collections
import itertools
import json
import struct
import subprocess
from pathlib import Path

import bpy
import motion
from mathutils import Matrix, Vector
from skin import Surface, fabric_weights

ROOT = Path(__file__).resolve().parents[1]
NAMES = ["Carrier", "Runner", "Bulwark", "Corroder", "Siegebreaker", "Huntress", "Patrol", "Scavenger"]
BASIS = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
IMAGES = {}
MATERIALS = {}


def sources(what):
    return json.loads(subprocess.check_output(["node", str(ROOT / "tools/rig-source.cjs"), what]))


def axes(v):
    return (v[0], -v[2], v[1])


def game(v):
    return (v[0], v[2], -v[1])


def atlas(kind, u, v):
    k = {96: 92, 94: 37, 95: 44, 50: 42, 59: 46}.get(kind, kind)
    if 70 <= k <= 93:
        if k >= 90:
            asset, cell, rows = "gear", k - 90, 2
        elif k >= 86 or k < 74:
            asset, cell, rows = "infected", k - 82 if k >= 86 else k - 70, 4
        elif k < 78:
            asset, cell, rows = "strain", k - 74, 2
        else:
            asset, cell, rows = "mutants", k - 78, 4
        margin = 0.017 if rows == 4 else 0.023

        def map_uv(t):
            return margin + (1 - 2 * margin) * min(1, max(0, t))

        return asset, ((cell % 2 + map_uv(u)) / 2, 1 - (cell // 2 + map_uv(v)) / rows)
    return None, (u, 1 - v)


def material(kind, texture):
    if kind in MATERIALS:
        return MATERIALS[kind]
    mat = bpy.data.materials.new(f"{kind:02d} · {texture or 'Detail'}")
    MATERIALS[kind] = mat
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.69 if kind in (83, 90, 92, 96) else 0.43
    shader.inputs["Metallic"].default_value = 0.72 if kind in (20, 21, 43, 76, 84, 91) else 0.09
    tint = nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "Pigment"
    tint.location = (-800, 0)
    color = tint.outputs[0]
    if texture:
        source = nodes.new("ShaderNodeTexImage")
        if texture not in IMAGES:
            img = bpy.data.images.load(str(ROOT / "siege/art" / (texture + ".webp")))
            img.pack()
            img.filepath = "//atlas/" + texture + ".webp"
            IMAGES[texture] = img
        source.image = IMAGES[texture]
        source.location = (-840, 300)
        mix = nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1
        mix.location = (-460, 200)
        link(color, mix.inputs[1])
        link(source.outputs[0], mix.inputs[2])
        color = mix.outputs[0]
    link(color, shader.inputs["Base Color"])
    if kind in (10, 11, 56):
        link(color, shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value = 3.25
    return mat


def build_armature(collection, species, joints, rest):
    arm = bpy.data.armatures.new(species + " · bones")
    rig = bpy.data.objects.new(species + " · rig", arm)
    collection.objects.link(rig)
    rig.show_in_front = True
    arm.display_type = "OCTAHEDRAL"
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for j, (name, pivot) in enumerate(zip(joints, rest)):
        b = arm.edit_bones.new(name)
        # The visible spine has two contiguous bones. The game uses a
        # virtual origin at the pelvis for both rib and lumbar panels.
        b.head = axes((0, 0.218, 0) if j == 2 else pivot)
        if j < 4:
            b.tail = axes(
                [(0, -0.101, 0), (0, 0.218, 0), (0, 0.565, -0.014), (0, pivot[1] + 0.161, pivot[2])][j]
            )
            parent = [None, 0, 1, 2][j]
        else:
            side = (j - 4) % 6
            parent = 0 if side == 0 else 2 if side == 3 else j - 1
            if side in (0, 1, 3, 4):
                b.tail = axes(rest[j + 1])
            elif side == 2:
                b.tail = axes((pivot[0], pivot[1] - 0.066, -0.182))
            else:
                b.tail = axes((pivot[0], pivot[1] - 0.155, pivot[2]))
        if parent is not None:
            b.parent = arm.edit_bones[joints[parent]]
            b.use_connect = j == 2 or (j >= 4 and (j - 4) % 6 in (1, 2, 4, 5))
        b.align_roll((0, -1, 0))
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.select_set(False)
    return rig


def build_mesh(collection, rig, name, joints, verts, faces, lookdev):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([axes(v[0]) for v in verts], [], faces)
    mesh.update()
    mesh.calc_loop_triangles()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.parent = rig
    groups = [obj.vertex_groups.new(name=j) for j in joints]
    assignments = collections.defaultdict(list)
    for i, (_, _, _, _, _, influences) in enumerate(verts):
        for bone, weight in influences:
            assignments[(bone, round(weight * 65535))].append(i)
    for (bone, weight), ids in assignments.items():
        groups[bone].add(ids, weight / 65535, "REPLACE")
    mod = obj.modifiers.new("Muscles", "ARMATURE")
    mod.object = rig
    if lookdev:
        colors = mesh.color_attributes.new("Pigment", "FLOAT_COLOR", "POINT")
        colors.data.foreach_set("color", [v for _, rgb, *_ in verts for v in (*[c**2.2 for c in rgb], 1.0)])
        charts = [atlas(mat, u, v) for _, _, u, v, mat, _ in verts]
        uv_layer = mesh.uv_layers.new(name="UVMap")
        uv_layer.data.foreach_set("uv", [v for loop in mesh.loops for v in charts[loop.vertex_index][1]])
        slots = {}
        for p in mesh.polygons:
            index = p.vertices[0]
            k = verts[index][4]
            if k not in slots:
                slots[k] = len(slots)
                mesh.materials.append(material(k, charts[index][0]))
            p.material_index = slots[k]
            p.use_smooth = True
    return obj


def panel(collection, rig, name, joints, source, weights, lookdev):
    d = source["data"]
    verts = [
        (d[i : i + 3], d[i + 6 : i + 9], d[i + 9], d[i + 10], d[i + 11], weights[i // 12])
        for i in range(0, len(d), 12)
    ]
    faces = list(zip(*[iter(source["indices"])] * 3))
    return build_mesh(collection, rig, name, joints, verts, faces, lookdev)


def joint_pair(vertex):
    groups = sorted((g.group, g.weight) for g in vertex.groups)
    assert 1 <= len(groups) <= 2 and abs(sum(g[1] for g in groups) - 1) < 0.00005
    a = groups[0][0]
    b, w = groups[1] if len(groups) > 1 else (a, 0)
    assert a < 16 and b < 16
    return a * 16 + b, round(w * 255)


def encode(data):
    return base64.b64encode(data).decode("ascii")


def weight_stream(obj):
    runs = itertools.groupby(joint_pair(v) for v in obj.data.vertices)
    return encode(b"".join(struct.pack("<HBB", len(list(run)), *pair) for pair, run in runs))


def pack(obj, surface):
    mesh = obj.data
    raw = bytearray(struct.pack("<H", len(mesh.vertices)))
    normal = [v.normal for v in mesh.vertices]
    for a, b in surface.seams:
        normal[a] = normal[b] = (normal[a] + normal[b]).normalized()
    for i, vert in enumerate(mesh.vertices):
        _, rgb, u, v, kind, _ = surface.vertices[i]
        raw += struct.pack(
            "<3h3b8B",
            *[round(p * 20000) for p in game(vert.co)],
            *[round(n * 127) for n in game(normal[i])],
            *[round(c * 255) for c in (*rgb, u, v)],
            kind,
            *joint_pair(vert),
        )
    for face in mesh.loop_triangles:
        raw += struct.pack("<3H", *face.vertices)
    return encode(raw)


def build(output=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    motion.export()
    scene = bpy.context.scene
    result = sources("scene" if output else "geometry")
    joints = result["joints"]
    rigs, streams, models = [], [], []
    for i, (name, src) in enumerate(zip(NAMES, result["rigs"])):
        kind = i if i < 6 else 0
        collection = bpy.data.collections.new(f"{i + 1:02d} · {name}")
        scene.collection.children.link(collection)
        rig = build_armature(collection, name, joints, src["bind"])
        rigs.append((kind, rig, src["bind"]))
        weights = fabric_weights(src["data"], src["ranges"], src["bind"])
        coat = panel(collection, rig, name + " · Kit", joints, src, weights, output)
        streams.append(weight_stream(coat))
        if kind == i or output:
            surface = Surface(kind, src["bind"]).build()
            body = build_mesh(
                collection, rig, name + " · Anatomy", joints, surface.vertices, surface.polygons, output
            )
            if kind == i:
                models.append(pack(body, surface))
            print(
                f"{name}: {len(surface.vertices)} vertices, {len(body.data.loop_triangles)} triangles, "
                f"{sum(len(v.groups) > 1 for obj in (body, coat) for v in obj.data.vertices)} blended"
            )
        if output:
            for part in src["props"]:
                rigid = [[(part["joint"], 1.0)]] * (len(part["data"]) // 12)
                panel(collection, rig, name + " · " + part["name"], joints, part, rigid, True)
    # Transfer the same envelopes to the cheaper UV panels. Only the
    # per-vertex influence runs ship, the panels themselves remain JS.
    for (kind, rig, bind), src in zip(rigs, result["crowd"]):
        weights = fabric_weights(src["data"], src["ranges"], bind)
        low = panel(scene.collection, rig, "Distance", joints, src, weights, False)
        streams.append(weight_stream(low))
        mesh = low.data
        bpy.data.objects.remove(low, do_unlink=True)
        bpy.data.meshes.remove(mesh)

    def table(key, values):
        lines = [f"const {key} = ["]
        for v in values:
            chunks = [v[i : i + 108] for i in range(0, len(v), 108)]
            lines.append("  " + " +\n  ".join(json.dumps(s) for s in chunks) + ",")
        return "\n".join(lines + ["];", ""])

    (ROOT / "siege/rig-data.js").write_text(
        "// Blender geometry and vertex groups. Generated by tools/bestiary.py.\n"
        + table("bindingRuns", streams)
        + table("infectedSkins", models)
    )
    if output:
        stage(scene, rigs, joints, output)


def target_pose(joints, bind, rig, matrices):
    result = {}
    for name, origin, m in zip(joints, bind, matrices):
        g = Matrix(
            ((m[0], m[3], m[6], m[9]), (m[1], m[4], m[7], m[10]), (m[2], m[5], m[8], m[11]), (0, 0, 0, 1))
        )
        delta = BASIS @ g @ Matrix.Translation(-Vector(origin)) @ BASIS.transposed()
        result[name] = delta @ rig.data.bones[name].matrix_local
    return result


def bake(label, rig, joints, bind, frames):
    """Convert world-space FK/IK samples into editable local quaternions."""
    tracks = collections.defaultdict(list)
    last = {}
    for frame in frames:
        target = target_pose(joints, bind, rig, frame)
        for key in joints:
            bone = rig.data.bones[key]
            parent = bone.parent
            relative = target[key]
            if parent:
                relative = parent.matrix_local @ target[parent.name].inverted() @ relative
            pos, rot, scale = (bone.matrix_local.inverted() @ relative).decompose()
            if key in last and rot.dot(last[key]) < 0:
                rot.negate()
            last[key] = rot
            for channel, vector in (("location", pos), ("rotation_quaternion", rot), ("scale", scale)):
                for i, value in enumerate(vector):
                    tracks[key, channel, i].append(value)
    action = bpy.data.actions.new(label)
    action.use_fake_user = True
    for (bone, channel, i), samples in tracks.items():
        if channel != "rotation_quaternion" and all(
            abs(v - (1 if channel == "scale" else 0)) < 1e-6 for v in samples
        ):
            continue
        prop = rig.pose.bones[bone].path_from_id(channel)
        f = action.fcurves.new(prop, index=i, action_group=bone)
        f.keyframe_points.add(len(samples))
        f.keyframe_points.foreach_set("co", [x for j, v in enumerate(samples, 1) for x in (j, v)])
        for key in f.keyframe_points:
            key.interpolation = "LINEAR"
        f.update()
    return action


def align_channels(library):
    """Restore channels animated by another clip when switching actions."""
    channels = {
        (curve.data_path, curve.array_index): curve.group.name
        for clip in library.values()
        for curve in clip.fcurves
    }
    for clip in library.values():
        active = {(curve.data_path, curve.array_index) for curve in clip.fcurves}
        for (path, axis), bone in channels.items():
            if (path, axis) in active:
                continue
            # Only neutral location and scale tracks are omitted in bake().
            curve = clip.fcurves.new(path, index=axis, action_group=bone)
            curve.keyframe_points.insert(1, 1 if path.endswith(".scale") else 0)


def studio(scene):
    scene.world = bpy.data.worlds.new("Night hangar")
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes.get("Background")
    ambient.inputs["Color"].default_value = (0.045, 0.069, 0.112, 1)
    ambient.inputs["Strength"].default_value = 0.44
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 2200
    scene.render.resolution_y = 790
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -0.003))
    floor = bpy.context.object
    floor.name = "Slate"
    ground = bpy.data.materials.new("Slate · floor")
    ground.use_nodes = True
    shader = ground.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (0.023, 0.035, 0.047, 1)
    shader.inputs["Roughness"].default_value = 0.43
    floor.data.materials.append(ground)

    def aim(o, p):
        o.rotation_euler = (Vector(p) - o.location).to_track_quat("-Z", "Y").to_euler()

    def softbox(label, location, color, energy, size, focus):
        light = bpy.data.lights.new(label, "AREA")
        light.energy, light.color = energy, color
        light.shape = "RECTANGLE"
        light.size, light.size_y = size
        o = bpy.data.objects.new(label, light)
        scene.collection.objects.link(o)
        o.location = location
        aim(o, focus)

    softbox("Key", (2, 4, 5.7), (1, 0.872, 0.776), 1550, (11, 3), (0, 0, 0.8))
    softbox("Sky", (-5, 1, 4.5), (0.436, 0.604, 1), 735, (6, 3), (-2, 0, 1.1))
    softbox("Rim", (3, -3, 3.7), (0.275, 0.623, 1), 1540, (9, 1.15), (1, 0, 1.1))
    softbox("Flare", (-4, -2.5, 3), (1, 0.294, 0.14), 825, (5, 1.2), (-4, 0, 1.8))
    bpy.ops.object.camera_add(location=(0, 17, 3.8))
    camera = bpy.context.object
    camera.name = "Lineup"
    camera.data.lens = 43
    aim(camera, (0, 0, 1.17))
    scene.camera = camera
    for o in bpy.context.selected_objects:
        o.select_set(False)
    # Open directly on the roster. Bones are available via Overlays.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                s = area.spaces.active
                s.region_3d.view_perspective = "CAMERA"
                s.region_3d.view_camera_zoom = 12
                s.overlay.show_overlays = False
                s.shading.type = "SOLID"
                s.shading.color_type = "TEXTURE"
                s.shading.show_cavity = True


def stage(scene, rigs, joints, output):
    clips = sources("moves")
    actions = {}
    for i, (kind, rig, bind) in enumerate(rigs):
        rig.animation_data_create()
        if i < 6:
            library = {
                name: bake(NAMES[i] + " / " + name, rig, joints, bind, frames)
                for name, frames in clips[kind].items()
            }
            align_channels(library)
            actions[kind] = library
        # Blender can leave a second armature unbound when it shares a
        # previously assigned action. Patrol and Scavenger reuse Carrier.
        reel = actions[kind]["Reel"]
        rig.animation_data.action = reel
        rig.animation_data.action_slot = reel.slots[0]
        rig.location = ((5.41, 3.48, 1.5, -0.68, -3.26, -5.82, 1, -1)[i], 0 if i < 6 else -4, 0)
        rig.scale = ((1, 0.94, 1.18, 0.98, 1.78, 1.025)[kind],) * 3
        if i >= 6:
            rig.users_collection[0].hide_viewport = rig.users_collection[0].hide_render = True
    # Rig motion is separate from object placement and world scale.
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1, 197
    for name, f in [
        ("01 · Run", 1),
        ("02 · Turn", 65),
        ("03 · Impact", 112),
        ("04 · Swipe", 128),
        ("05 · Fall", 161),
    ]:
        scene.timeline_markers.new(name, frame=f)
    studio(scene)
    scene.frame_set(16)
    bpy.context.view_layer.objects.active = rigs[0][1]
    rigs[0][1].select_set(True)
    notes = bpy.data.texts.new("READ ME · 动作预览")
    notes.write("""封锁区 07    /    动作与蒙皮
空格播放。时间线 1 奔跑、65 转身、112 受击、128 攻击、161 倒地。
切换材质预览查看打包的贴图，开启视图叠加层即可查看骨骼。
选中相应的 rig，在动画摄影表切换动作编辑器即可单独播放 Run、Pursue、Turn.L、Turn.R、
Impact.head / body / arm / leg、Attack、Fall.Back、Fall.Front。重型的击倒采用跪倒动作。
Reel 是完整演示。Patrol 和 Scavenger 是备用服装集合，可单独开启。
Controls 分组保留原始控制曲线。其余 Action 是游戏足底约束和瞄准姿态的本地空间烘焙。
可在游戏里观察口部、呼吸、变异猎手翼片和战斗特效，Blender 用工作室灯光预览。
""")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--blend", type=Path, help="Optional packed rig and animation scene")
    build(parser.parse_args().blend)
