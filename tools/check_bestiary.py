"""Check a freshly exported Blender project against all in-game motion samples."""

import argparse
import math
from pathlib import Path

import bpy
from bestiary import NAMES, sources, target_pose


def check(path):
    bpy.ops.wm.open_mainfile(
        filepath=str(path.resolve()), load_ui=False, use_scripts=False
    )
    scene = bpy.context.scene
    assert scene.render.fps == 30 and scene.frame_end == 197
    assert len([im for im in bpy.data.images if im.packed_file]) == 4
    data, clips = sources("geometry"), sources("moves")
    joints = data["joints"]
    rigs = [bpy.data.objects[name + " · rig"] for name in NAMES]
    assert len(joints) == 16 and len(rigs) == 8

    vertices = 0
    for obj in bpy.data.objects:
        if obj.type != "MESH" or not any(m.type == "ARMATURE" for m in obj.modifiers):
            continue
        for v in obj.data.vertices:
            weights = [g for g in v.groups if g.weight > 0]
            assert all(math.isfinite(x) for x in v.co)
            assert (
                1 <= len(weights) <= 2
                and abs(sum(g.weight for g in weights) - 1) < 1e-5
            )
            assert all(obj.vertex_groups[g.group].name in joints for g in weights)
            vertices += 1
    assert vertices > 0

    # Test saved bindings before assigning another clip. The two alternative
    # outfits are hidden in the gallery, but must play when made visible.
    actors = []
    for i, rig in enumerate(rigs):
        kind = i if i < 6 else 0
        anim = rig.animation_data
        assert (
            anim.action.name == NAMES[kind] + " / Reel" and anim.action_slot is not None
        ), rig.name
        assert set(rig.pose.bones.keys()) == set(joints)
        collection = rig.users_collection[0]
        collection.hide_viewport = collection.hide_render = False
        rig.hide_set(False)
        actors.append((rig, kind, data["rigs"][i]["bind"]))
    bpy.context.view_layer.update()

    checked = 0
    # Deliberately keep each prior pose when changing clips. A missing reset
    # key, for example from Pursue to Turn.L, will leak through here.
    for label in clips[0]:
        for rig, kind, _ in actors:
            anim = rig.animation_data
            anim.action = bpy.data.actions[NAMES[kind] + " / " + label]
            assert anim.action_slot is not None, (rig.name, label)
        for index in range(max(len(library[label]) for library in clips)):
            scene.frame_set(index + 1)
            for rig, kind, bind in actors:
                frames = clips[kind][label]
                if index >= len(frames):
                    continue
                expected = target_pose(joints, bind, rig, frames[index])
                for joint in joints:
                    matrix = rig.pose.bones[joint].matrix
                    if not all(
                        abs(x - y) < 1e-4
                        for row, target in zip(matrix, expected[joint])
                        for x, y in zip(row, target)
                    ):
                        raise AssertionError((rig.name, label, index + 1, joint))
                    checked += 1
    print(
        f"PASS {len(rigs)} rigs, {len(clips[0])} clips each, {checked} joint transforms, {vertices} vertices"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    check(parser.parse_args().project)
