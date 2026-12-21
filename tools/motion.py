"""Author the infected performance in Blender 4.5. Run with bpy installed.

The master keys are metre/radian offsets on control bones whose axes are
aligned to the game. Curves are evaluated by Blender, not a JS approximation
of its Beziers. The playback rigs in bestiary.py also bake the terrain solver.
"""

import json
from math import radians
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
CHANNELS = {}


def keys(name, times, *tracks, frames=32, loop=False):
    """Track units are degrees for rotations and millimetres for offsets."""
    result = []
    for bone, string, values in tracks:
        assert len(times) == len(values), (name, bone, string)
        prop, multiplier = ("location", 0.001) if string[0] == "d" else ("rotation_euler", radians(1))
        axis = "xyz".index(string[-1])
        vals = [v * multiplier for v in values]
        if loop:
            assert vals[0] == vals[-1]
        result.append((bone, prop, axis, vals))
    CHANNELS[name] = (times, result, frames, loop)


def travel(
    name,
    lateral,
    vertical,
    pitch,
    twist,
    roll,
    brace,
    swing,
    bend,
    palm,
    abduction,
    lift,
    reach,
    tilt,
    bounce,
    toes,
):
    # Touch down, compression, support, toe-off, pass and opposite contact.
    # The free wrist and elbow neither reverse nor peak at shoulder contact.
    def symmetry(x, sign):
        assert len(x) == 4
        return x + [sign * v for v in x] + x[:1]

    def odd(x):
        return symmetry(x, -1)

    def even(x):
        return symmetry(x, 1)

    def cycle(x):
        return x + x[:1]

    keys(
        name,
        [0, 11, 25, 38, 50, 61, 75, 88, 100],
        ("Hips", "dx", odd(lateral)),
        ("Hips", "dy", even(vertical)),
        ("Hips", "y", odd(pitch)),
        ("Hips", "z", odd(roll)),
        ("Spine", "x", even(tilt)),
        ("Chest", "y", odd(twist)),
        ("Chest", "z", odd(brace)),
        ("Head", "x", even(bounce)),
        ("UpperArm.L", "x", cycle(swing)),
        ("Forearm.L", "x", cycle(bend)),
        ("Hand.L", "x", cycle(palm)),
        ("UpperArm.L", "z", cycle(abduction)),
        ("Shoulder.L", "dy", cycle(lift)),
        ("Shoulder.L", "dz", cycle(reach)),
        ("Foot.L", "x", cycle(toes)),
        frames=32,
        loop=True,
    )


travel(
    "pursuit",
    [1, 22, 38, 21],
    [-7, -38, -4, 17],
    [9, 10, 2, -4],
    [-17, -18, -6, 5],
    [3, -2, -4, -2],
    [2, 4, 2, -1],
    [1, -5, 3, 20, 41, 48, 40, 19],
    [26, 20, 27, 36, 49, 48, 44, 37],
    [-10, -3, -9, -23, -27, -14, -5, -4],
    [16, 17, 21, 19, 15, 13, 11, 12],
    [4, -9, -12, -4, 9, 15, 14, 11],
    [34, 38, 22, 0, -37, -45, -38, 3],
    [1, 0, -3, -1],
    [1, 4, 2, -2],
    [0, 0, 0, 0, 0, -2, -11, -6],
)
travel(
    "sprint",
    [-4, 21, 29, 11],
    [-8, -64, -11, 30],
    [13, 9, 0, -11],
    [-25, -22, -5, 14],
    [4, -4, -6, -1],
    [5, 6, 2, -3],
    [-42, -52, -24, 26, 64, 71, 41, -7],
    [59, 36, 42, 64, 74, 71, 81, 78],
    [-21, -11, 5, -5, -22, -31, -19, -12],
    [19, 23, 21, 13, 10, 11, 12, 15],
    [2, -16, -17, -4, 13, 20, 21, 9],
    [46, 41, 24, -10, -47, -56, -35, 4],
    [-3, -5, -7, -3],
    [0, 6, 2, -3],
    [0, 0, 0, 0, -16, -29, -18, 3],
)
travel(
    "stomp",
    [-6, 24, 53, 39],
    [9, -46, -19, 11],
    [8, 8, 4, -4],
    [-14, -17, -6, 4],
    [3, -3, -5, -2],
    [3, 7, 5, -1],
    [2, -4, -1, 14, 28, 37, 36, 23],
    [23, 22, 23, 30, 44, 51, 53, 38],
    [-15, -6, -3, -8, -19, -25, -17, -9],
    [24, 21, 24, 22, 18, 16, 19, 20],
    [10, -6, -19, -9, 1, 11, 20, 17],
    [27, 28, 19, 0, -22, -27, -21, -4],
    [3, 0, -4, -2],
    [-1, 4, 5, 2],
    [0, 0, 0, 0, 0, 0, -8, -6],
)
travel(
    "stalk",
    [-4, 9, 24, 15],
    [2, -53, -17, 32],
    [12, 10, 2, -10],
    [-21, -21, -7, 11],
    [4, -4, -5, -1],
    [3, 6, 1, -2],
    [-38, -46, -23, 22, 52, 57, 37, -6],
    [39, 25, 33, 46, 62, 65, 64, 54],
    [-22, -16, -8, -2, -21, -33, -28, -19],
    [25, 33, 24, 16, 10, 13, 14, 18],
    [6, -10, -14, -6, 12, 18, 13, 10],
    [44, 42, 21, -16, -40, -50, -33, -3],
    [-1, -3, -6, -4],
    [1, 3, 2, -1],
    [0, 0, 0, 0, -11, -25, -11, 2],
)

# Positive yaw turns towards anatomical right. Each layer is driven from a
# different filtered angle. The trail foot peels up as the other accepts load.
keys(
    "pivot",
    [0, 18, 45, 74, 100],
    ("Head", "y", [0, 9, 16, 22, 27]),
    ("Chest", "y", [0, 4, 12, 17, 20]),
    ("Hips", "y", [0, -2, -5, -9, -13]),
    ("Spine", "z", [0, 3, 7, 10, 13]),
    ("Hips", "dy", [0, -5, -19, -41, -65]),
    ("Hips", "dx", [0, -2, -9, -21, -32]),
    ("UpperArm.L", "z", [0, 1, 6, 13, 20]),
    ("Foot.L", "dy", [0, 4, 13, 35, 59]),
    ("Foot.L", "y", [0, 5, 13, 21, 32]),
    frames=16,
)


# Inside boot leads and accepts the body before the outside foot follows.
# One radian on a yaw control represents complete transfer to the new facing.
keys(
    "stepTurn",
    [0, 10, 22, 34, 44, 53, 67, 81, 93, 100],
    ("Foot.R", "y", [0, 7, 30, 49, 57.29578, 57.29578, 57.29578, 57.29578, 57.29578, 57.29578]),
    ("Foot.R", "dy", [0, 39, 91, 53, 0, 0, 0, 0, 0, 0]),
    ("Foot.L", "y", [0, 0, 0, 0, 0, 6, 31, 51, 57.29578, 57.29578]),
    ("Foot.L", "dy", [0, 0, 0, 0, 0, 38, 94, 42, 0, 0]),
    frames=24,
)


def impact(name, recoil, core, twist, sink, knee, arm, forearm):
    # A sharp first contact, delay through ribs and pelvis, then overshoot.
    keys(
        name,
        [0, 6, 13, 22, 34, 50, 71, 87, 100],
        ("Head", "x", recoil),
        ("Chest", "x", core),
        ("Spine", "y", twist),
        ("Hips", "dy", sink),
        ("Foot.L", "dz", knee),
        ("UpperArm.L", "x", arm),
        ("Forearm.L", "x", forearm),
        frames=28,
    )


impact(
    "headHit",
    [0, 24, 32, 22, 6, -9, -4, 2, 0],
    [0, 3, 9, 17, 15, 6, -4, -1, 0],
    [0, 3, 10, 15, 9, 3, -3, -1, 0],
    [0, 0, -6, -21, -45, -52, -27, -8, 0],
    [0, 0, 6, 17, 63, 134, 75, 15, 0],
    [0, -3, -12, -24, -18, 14, 17, 3, 0],
    [0, 1, 4, 19, 35, 27, 4, -4, 0],
)
impact(
    "chestHit",
    [0, -5, -10, 3, 11, 6, -3, -1, 0],
    [0, 10, 20, 17, 8, -3, -4, 0, 0],
    [0, 4, 12, 17, 12, 3, -3, -2, 0],
    [0, -3, -19, -47, -62, -41, -18, -4, 0],
    [0, 0, 11, 32, 98, 157, 93, 14, 0],
    [0, -5, -19, -24, -6, 17, 11, -2, 0],
    [0, -2, 2, 12, 19, 16, 2, -2, 0],
)
impact(
    "armHit",
    [0, 0, -2, 6, 9, 3, -3, 0, 0],
    [0, 3, 6, 8, 5, -2, -2, 0, 0],
    [0, 13, 24, 28, 13, 2, -6, -2, 0],
    [0, 0, -7, -23, -31, -29, -12, -4, 0],
    [0, 0, 1, 8, 35, 76, 53, 18, 0],
    [0, -22, -51, -58, -31, 6, 21, 4, 0],
    [0, -11, -19, 1, 32, 36, 11, -8, 0],
)
impact(
    "legHit",
    [0, 0, 2, 6, 14, 10, -6, -2, 0],
    [0, 0, -3, -9, -21, -13, 2, 3, 0],
    [0, 0, 1, 3, 10, 11, 2, -1, 0],
    [0, -4, -20, -58, -154, -194, -111, -26, 0],
    [0, 13, 64, 143, 198, 176, 89, 14, 0],
    [0, 0, 4, 16, 28, 19, -12, -3, 0],
    [0, 0, 6, 9, 13, -9, -14, 0, 0],
)


def collapse(name, times, height, travel, pelvis, chest, head, thigh, shin, ankle, arm, bend, spread, twist):
    # The thighs, shins and soles are unparented FK targets here, so the
    # kneeling contact can lead the chest. Bake the final parented pose later.
    keys(
        name,
        times,
        ("Hips", "dy", height),
        ("Hips", "dz", travel),
        ("Hips", "x", pelvis),
        ("Chest", "x", chest),
        ("Head", "x", head),
        ("Thigh.L", "x", thigh),
        ("Shin.L", "x", shin),
        ("Foot.L", "x", ankle),
        ("UpperArm.L", "x", arm),
        ("Forearm.L", "x", bend),
        ("UpperArm.L", "z", spread),
        ("Chest", "y", twist),
        frames=48,
    )


collapse(
    "fallBack",
    [0, 9, 19, 30, 44, 53, 61, 67, 72, 78, 88, 100],
    [880, 876, 812, 700, 489, 280, 146, 179, 161, 144, 151, 149],
    [0, 13, 60, 122, 234, 355, 457, 494, 510, 522, 528, 530],
    [0, 0, 5, 17, 31, 49, 66, 78, 80, 79, 80, 81],
    [0, 6, 18, 30, 43, 54, 69, 85, 95, 89, 94, 94],
    [0, 15, 16, 6, -9, -17, -21, -11, 4, -6, -2, -4],
    [21, 24, 36, 49, 72, 94, 108, 112, 109, 103, 96, 95],
    [-18, -19, -24, -23, -18, 34, 71, 97, 103, 89, 76, 80],
    [0, 0, 5, 11, 25, 54, 80, 107, 103, 84, 65, 73],
    [15, 9, -14, -21, -15, 2, 11, 4, -14, -23, -10, -8],
    [31, 39, 51, 57, 43, 36, 18, 11, 8, 15, 7, 5],
    [14, 19, 30, 46, 64, 75, 82, 79, 67, 61, 56, 54],
    [0, 2, 8, 14, 19, 21, 18, 9, 5, 6, 4, 4],
)
collapse(
    "fallFront",
    [0, 8, 16, 31, 43, 50, 60, 67, 73, 79, 88, 100],
    [880, 874, 793, 637, 518, 499, 405, 264, 158, 183, 152, 152],
    [0, -8, -38, -99, -202, -319, -497, -608, -666, -700, -712, -718],
    [0, 0, -3, -14, -23, -28, -41, -60, -75, -72, -75, -76],
    [0, -5, -13, -27, -39, -46, -54, -72, -83, -78, -83, -83],
    [0, -11, -9, 5, 16, 17, 9, 4, -11, 4, -2, 1],
    [16, 21, 36, 41, 13, -17, -43, -67, -80, -79, -82, -82],
    [-16, -19, -33, -58, -87, -106, -122, -131, -128, -115, -99, -102],
    [0, -4, -12, -35, -69, -87, -101, -130, -138, -126, -99, -101],
    [19, 23, 39, 53, 78, 81, 61, 36, 8, 9, 2, 2],
    [39, 41, 49, 46, 31, 16, 37, 68, 51, 39, 21, 14],
    [14, 17, 23, 33, 41, 52, 72, 85, 91, 85, 77, 76],
    [0, 2, 7, 12, 18, 15, 13, 10, 6, 9, 5, 4],
)
collapse(
    "buckle",
    [0, 11, 20, 33, 39, 47, 57, 66, 76, 83, 87, 94, 100],
    [880, 846, 744, 495, 557, 510, 516, 471, 338, 195, 221, 187, 187],
    [0, 24, 58, 36, 19, -21, -100, -232, -441, -569, -581, -594, -596],
    [0, 3, 8, -5, -8, -11, -14, -22, -48, -74, -70, -75, -76],
    [0, 11, 8, -8, -23, -15, -27, -44, -66, -84, -77, -84, -84],
    [0, 8, 4, -8, -17, -10, -17, -11, 4, -5, 6, 1, 1],
    [16, 28, 43, 19, 7, 9, -12, -28, -59, -82, -79, -82, -83],
    [-16, -26, -48, -96, -106, -102, -108, -117, -121, -132, -115, -99, -102],
    [0, -5, -23, -63, -88, -89, -93, -110, -117, -126, -110, -99, -98],
    [17, -6, -14, 4, 19, 12, 16, 25, 34, 16, 12, 7, 5],
    [29, 42, 47, 25, 12, 8, 11, 12, 10, 9, 16, 11, 10],
    [19, 31, 47, 55, 37, 29, 34, 42, 60, 83, 84, 81, 79],
    [0, 6, 12, 11, 9, 8, 8, 7, 6, 4, 5, 4, 4],
)


def masters():
    arm = bpy.data.armatures.new("Motion space")
    ctrl = bpy.data.objects.new("Motion controls", arm)
    bpy.context.collection.objects.link(ctrl)
    bpy.context.view_layer.objects.active = ctrl
    ctrl.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    names = sorted({c[0] for _, tracks, _, _ in CHANNELS.values() for c in tracks})
    for i, name in enumerate(names):
        bone = arm.edit_bones.new(name)
        bone.head = ((i % 4) * 0.4, 0, (i // 4) * 0.55)
        bone.tail = bone.head + Vector((0, 0, 0.32))
        bone.align_roll((0, -1, 0))
        bone.use_deform = False
    bpy.ops.object.mode_set(mode="OBJECT")
    ctrl.animation_data_create()
    library = {}
    for name, (times, tracks, frames, loop) in CHANNELS.items():
        action = bpy.data.actions.new("Controls / " + name)
        action.use_fake_user = True
        ctrl.animation_data.action = action
        for joint, prop, dim, values in tracks:
            b = ctrl.pose.bones[joint]
            b.rotation_mode = "ZXY"
            for t, value in zip(times, values):
                getattr(b, prop)[dim] = value
                b.keyframe_insert(prop, index=dim, frame=1 + frames * t / 100, group=joint)
        # Blender groups curves by bone in the Action Editor. Preserve the
        # declared channel order for the runtime, independent of UI sorting.
        curves = [
            action.fcurves.find(ctrl.pose.bones[joint].path_from_id(prop), index=dim)
            for joint, prop, dim, _ in tracks
        ]
        assert all(curves) and len(action.fcurves) == len(tracks)
        for c, (_, _, _, values) in zip(curves, tracks):
            assert all(abs(c.evaluate(1 + frames * t / 100) - v) < 0.00001 for t, v in zip(times, values))
        for curve in curves:
            if loop:
                curve.modifiers.new("CYCLES")
            for p in curve.keyframe_points:
                p.interpolation = "BEZIER"
                p.handle_left_type = p.handle_right_type = "AUTO_CLAMPED"
            curve.update()
        table = [[round(c.evaluate(i + 1) * 10000) for c in curves] for i in range(frames + 1)]
        assert not loop or table[0] == table[-1]
        library[name] = table
    ctrl.animation_data_clear()
    ctrl.select_set(False)
    ctrl.hide_set(True)
    ctrl.hide_render = True
    return library


def export():
    output = [
        "// Blender master curves. Regenerate with tools/motion.py. Units: 1e-4 m or rad.",
        "const motionLibrary = {",
    ]
    for name, rows in masters().items():
        output.append(f"  {name}: [")
        for row in rows:
            output.append("    " + json.dumps(row, separators=(",", ":")) + ",")
        output.append("  ],")
    output.extend(["};", ""])
    (ROOT / "siege/motion-data.js").write_text("\n".join(output))


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    export()
