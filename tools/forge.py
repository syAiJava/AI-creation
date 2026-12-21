"""Build Zone 07's original ceramic guard in an empty Blender scene.

Run with Python and bpy 4.5.4. Pass --blend FILE for a packed editable
project. Only the small indexed mesh in siege/guard-data.js ships in the web
game. Blender coordinates (X, Y, Z) become (X, Z, -Y) in the street.
"""
from argparse import ArgumentParser
from base64 import b64encode
from math import cos, sin, tau
from pathlib import Path
from struct import pack
import textwrap

import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "siege" / "art" / "gear.webp"
DATA = ROOT / "siege" / "guard-data.js"


def finish(name, color, metallic, roughness, texture=None):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    tree = m.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    if texture:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = texture
        tex.location = (-400, 200)
        tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    return m


def build(scene):
    art = bpy.data.images.load(str(ART))
    art.pack()
    art.filepath = "//gear.webp"
    materials = [
        finish("Blue ceramic / painted UV", (.11, .16, .19), .57, .38, art),
        finish("Manganese steel", (.064, .084, .12), .79, .37),
        finish("Burnished edging", (.32, .40, .45), .82, .27),
        finish("Amber enamel", (.97, .28, .034), .25, .33),
        finish("Recess", (.013, .019, .025), .1, .67),
    ]
    panels = []

    def plate(name, outline, lo, hi, bevel, material):
        # Model in millimetres. The layered shell curves around the shin.
        n = len(outline)
        vertices = [(x / 1000, y / 1000, z / 1000) for y in (lo, hi) for x, z in outline]
        faces = [tuple(range(n)), tuple(range(n, n * 2))]
        for j in range(n):
            k = (j + 1) % n
            faces.append((j, k, k + n, j + n))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        obj.data.materials.append(materials[material])
        uv = mesh.uv_layers.new(name="Guard")
        for loop in mesh.loops:
            x, _, z = mesh.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (.75 + x * 1.42, .75 + z * 2.09)
        if bevel:
            edge = obj.modifiers.new("Rolled edge", "BEVEL")
            edge.width = bevel / 1000
            edge.segments = 1
            edge.harden_normals = True
        panels.append((obj, material))

    def paired(edge):
        return edge + [(-x, y) for x, y in reversed(edge)]

    plate("Gasket", paired([(54, 111), (98, 54), (92, -36), (69, -98), (36, -114)]), -22, -4, 5, 4)
    plate("Steel carrier", paired([(50, 113), (96, 51), (86, -49), (58, -107)]), -11, 7, 4, 2)
    plate("Ceramic shell", paired([(47, 108), (89, 48), (78, -44), (55, -102)]), -4, 17, 5, 0)
    for d in (-1, 1):
        def side(shape):
            return [(d * x, z) for x, z in shape]
        plate("Rail", side([(65, 86), (97, 52), (95, -17), (75, -74), (72, -33), (81, 18)]), -16, 12, 3, 1)
        plate("Reflector", side([(82, 48), (92, 39), (90, 12), (84, 18)]), 10, 16, 1, 3)
        plate("Scuff guard", side([(55, -82), (69, -55), (72, -63), (60, -88)]), 11, 18, 1, 2)
    for z, span in ((-67, 26), (-76, 21)):
        plate("Vent", [(-span, z), (span, z), (span-4, z-4), (4-span, z-4)], 16, 18, 0, 4)
    bpy.context.view_layer.update()
    return panels


def export(panels):
    graph = bpy.context.evaluated_depsgraph_get()
    vertices = {}
    indices = []
    for obj, material in panels:
        evaluated = obj.evaluated_get(graph)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            for index in tri.loops:
                x, y, z = mesh.vertices[mesh.loops[index].vertex_index].co
                nx, ny, nz = mesh.corner_normals[index].vector
                u = max(0, min(255, round(255 * (.5 + x * 2.84))))
                v = max(0, min(255, round(255 * (.5 - z * 4.18))))
                # Signed 0.1 mm positions, unit normal, chart UV and finish.
                record = pack("<hhhbbbBBB", round(x*10000), round(z*10000), round(-y*10000),
                              round(nx*127), round(nz*127), round(-ny*127), u, v, material)
                indices.append(vertices.setdefault(record, len(vertices)))
        evaluated.to_mesh_clear()
    data = pack("<H", len(vertices)) + b"".join(vertices) + pack(f"<{len(indices)}H", *indices)
    print(len(vertices), "vertices,", len(indices)//3, "triangles,", len(data), "bytes")
    encoded = b64encode(data).decode("ascii")
    DATA.write_text("// Generated by tools/forge.py with Blender 4.5.4. See appendGuard in anatomy.js.\n"
                    "const guardData =\n  " + " +\n  ".join('"' + line + '"' for line in textwrap.wrap(encoded, 104))
                    + ";\n", encoding="utf-8")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--blend", type=Path)
    args = parser.parse_args()
    if not bpy.app.background:
        raise SystemExit("Build the guard in a separate, headless Blender instance.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.length_unit = "MILLIMETERS"
    panels = build(scene)
    export(panels)
    if args.blend:
        for obj, _ in panels:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = panels[2][0]
        for area in bpy.context.screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_distance = .48
                area.spaces.active.shading.color_type = "MATERIAL"
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()), compress=True)
