"""Bind-space sculpture for the six infected archetypes.

Game axes here make it possible to line up the edges of sleeves, wrist wraps
and boots from anatomy.js. These rings are connected across the knee and
elbow, including the compression side of the joint.
"""

from math import copysign, cos, exp, pi, sin


def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def pigment(code, value=1):
    return tuple(min(1, max(0, c / 255 * value)) for c in bytes.fromhex(code))


def blend(a, b, t):
    strength = smooth(t)
    if strength < 0.002:
        return [(a, 1)]
    if strength > 0.998:
        return [(b, 1)]
    return [(a, 1 - strength), (b, strength)]


def limb_weight(origin, joint, pos, arm):
    x, y, z = (a - b for a, b in zip(pos, origin))
    if arm:
        if y > -0.062:
            # Deltoid cap and the seam under the armpit.
            return blend(joint, 2, (0.051 + y) / 0.186 * (1 - 0.46 * min(1, abs(x) / 0.084)))
        if y < -0.498:
            return blend(joint + 1, joint + 2, (-0.504 - y) / 0.115)
        return blend(joint, joint + 1, (-0.226 - y - 0.132 * z) / 0.158)
    if y > -0.122:
        return blend(joint, 0, (0.112 + y) / 0.181)
    if y < -0.721:
        return blend(joint + 1, joint + 2, (-0.748 - y) / 0.161)
    return blend(joint, joint + 1, (-0.31 - y + 0.123 * z) / 0.218)


def fabric_weights(data, ranges, bind):
    weights = []
    for joint, count in ranges:
        for _ in range(count):
            i = len(weights) * 12
            pos, mat = data[i : i + 3], data[i + 11]
            y = pos[1]
            group = [(joint, 1)]
            if joint == 2:
                if y < 0.135:
                    group = blend(0, 1, (y + 0.032) / 0.167)
                else:
                    group = blend(1, 2, (y - 0.135) / 0.204)
            elif joint in (7, 13) and mat in (46, 83):
                group = limb_weight(bind[joint], joint, pos, True)
            elif joint in (8, 14) and mat in (59, 96):
                group = limb_weight(bind[joint - 1], joint - 1, pos, True)
            elif joint in (4, 10) and mat == 46:
                group = limb_weight(bind[joint], joint, pos, False)
            elif joint in (5, 11) and mat == 50:
                group = limb_weight(bind[joint - 1], joint - 1, pos, False)
            weights.append(group)
    assert len(weights) * 12 == len(data)
    return weights


class Surface:
    def __init__(self, species, bind):
        self.species, self.bind = species, bind
        self.vertices, self.polygons, self.seams = [], [], []

    def loft(self, rows, n, material, color, assign, sculpt=None, power=1):
        """Paint and weight each row in a closed sheet, seam at the back."""
        start = len(self.vertices)
        for j, (x, y, z, w, d) in enumerate(rows):
            v = j / (len(rows) - 1)
            for k in range(n + 1):
                u = k / n
                angle = 2 * pi * (u - 0.5)
                s, c = sin(angle), cos(angle)
                rx = w * copysign(abs(s) ** power, s)
                rz = -d * copysign(abs(c) ** power, c)
                px, py, pz, shade = x + rx, y, z + rz, 1.0
                if sculpt:
                    px, py, pz, shade = sculpt(px, py, pz, angle, v)
                p = (px, py, pz)
                weights = assign(p) if callable(assign) else [(assign, 1.0)]
                self.vertices.append((p, pigment(color, shade), u, 1 - v, material, weights))
                if j and k:
                    i = len(self.vertices) - 1
                    self.polygons.append((i - n - 2, i - 1, i, i - n - 1))
            self.seams.append((start + j * (n + 1), start + j * (n + 1) + n))

    def blade(self, origin, path, joint, material, color, flat=0.63, sides=7):
        """Taper a rib or spur along a bent centre line with a raised keel."""

        def bevel(x, y, z, a, t):
            facet = 0.72 + 0.26 * t + 0.09 * cos(a * 2)
            return x, y, z, facet

        rows = [(origin[0] + x, origin[1] + y, origin[2] + z, r, r * flat) for x, y, z, r in path]
        self.loft(rows, sides, material, color, joint, bevel, 0.83)

    def bead(self, center, radii, material, color, joint, sides=9):
        x, y, z = center
        a, b, c = radii
        self.loft(
            [
                (x, y + t * b, z, a * r, c * r)
                for t, r in [(-1, 0.11), (-0.7, 0.71), (-0.18, 0.99), (0.34, 0.94), (0.8, 0.63), (1, 0.073)]
            ],
            sides,
            material,
            color,
            joint,
        )

    def shell(self, joint, center, dimensions, material, color, sides=12):
        x, y, z = center
        a, b, c = dimensions
        self.loft(
            [
                (x, y + t * b, z, a * r, c * r)
                for t, r in [(-1, 0.38), (-0.91, 0.89), (-0.74, 1), (0.74, 1), (0.91, 0.89), (1, 0.38)]
            ],
            sides,
            material,
            color,
            joint,
            power=0.39,
        )

    def leg(self, joint, s):
        species = self.species
        x = self.bind[joint][0]
        heavy, bony = species == 2, species >= 3
        size = (1, 0.94, 1.145, 1.04, 1.26)[species]
        color = ("a5adbc", "b47958", "a0abc1", "629991", "a0666f")[species]
        mat = 93 if bony else 84 if heavy else 90
        # Calf heads are offset towards the medial side, the patella sits
        # above the joint centre and the tibia tapers towards the ankle.
        profile = [
            (-0.851, 0.035, 0.038, 0.000),
            (-0.807, 0.062, 0.059, 0.005),
            (-0.759, 0.059, 0.064, 0.007),
            (-0.696, 0.062, 0.068, 0.009),
            (-0.637, 0.078, 0.079, 0.019),
            (-0.591, 0.083, 0.092, 0.024),
            (-0.548, 0.085, 0.093, 0.024),
            (-0.502, 0.077, 0.086, 0.016),
            (-0.471, 0.073, 0.082, 0.004),
            (-0.446, 0.078, 0.089, -0.003),
            (-0.423, 0.083, 0.096, -0.006),
            (-0.400, 0.085, 0.093, -0.006),
            (-0.377, 0.083, 0.089, -0.001),
            (-0.353, 0.087, 0.09, 0.004),
            (-0.316, 0.095, 0.096, 0.006),
            (-0.263, 0.106, 0.103, 0.002),
            (-0.213, 0.112, 0.108, -0.002),
            (-0.161, 0.120, 0.117, -0.006),
            (-0.110, 0.123, 0.123, 0.002),
            (-0.067, 0.118, 0.117, 0.007),
            (-0.008, 0.099, 0.101, 0.009),
            (0.032, 0.079, 0.078, 0.005),
            (0.059, 0.029, 0.032, 0.002),
        ]

        def contour(px, py, pz, a, v):
            sn, c = sin(a), cos(a)
            tuck = exp(-(((py + 0.408) / 0.064) ** 2))
            thigh = exp(-(((py + 0.24) / 0.141) ** 2))
            lower = exp(-(((py + 0.585) / 0.119) ** 2))
            tendon = 0.0055 * lower * cos(3 * a - 0.96 * s)
            fold = (0.0021 if bony else 0.0052) * (
                sin(65 * py + 1.91 * sin(2 * a + s)) + 0.5 * cos(114 * py - 3 * a)
            )
            fold *= 0.72 + 0.57 * tuck
            edge = 0.009 * thigh * max(0, sn * s) + 0.008 * lower * max(0, -sn * s)
            front = 0.011 * tuck * max(0, c) ** 3 + 0.005 * thigh * cos(2 * a)
            shade = 0.93 + 6 * fold + 4 * edge - 0.16 * tuck * max(0, -c)
            return (
                px + sn * (fold + edge + tendon),
                py + 0.005 * sn * tuck,
                pz - c * (front + fold + tendon),
                shade,
            )

        self.loft(
            [(x, y, z, w * size, d * size) for y, w, d, z in profile],
            16,
            mat,
            color,
            lambda p: limb_weight(self.bind[joint], joint, p, False),
            contour,
        )
        if not bony:
            # Seam and pocket on opposite sides break up identical limbs.
            seam = [
                (s * 0.086, -0.349, -0.026, 0.003),
                (s * 0.101, -0.262, -0.027, 0.005),
                (s * 0.116, -0.145, -0.038, 0.005),
                (s * 0.102, -0.068, -0.041, 0.003),
            ]
            self.blade((x, 0, 0), seam, joint, 83, "e8cc9b", 1, 5)
            if s < 0 or heavy:
                cx = x + s * 0.099 * size
                self.shell(
                    joint,
                    (cx, -0.168, -0.053),
                    (0.048, 0.086, 0.074),
                    90,
                    "797671" if not heavy else "677286",
                )
                self.shell(joint, (cx + s * 0.006, -0.131, -0.058), (0.05, 0.03, 0.078), 83, "a8997f")
                self.shell(joint, (cx + s * 0.014, -0.153, -0.132), (0.022, 0.022, 0.007), 21, "383439", 8)
                self.shell(joint, (cx + s * 0.014, -0.152, -0.137), (0.013, 0.009, 0.004), 20, "ddb781", 8)
            if s > 0 or heavy:
                self.shell(joint + 1, (x, -0.442, -0.097 * size), (0.073 * size, 0.081, 0.037), 84, "8a8990")
                self.shell(joint + 1, (x, -0.44, -0.126 * size), (0.059 * size, 0.045, 0.013), 91, "b9a996")
        else:
            for i in range(2):
                h = -0.349 + i * 0.11
                self.blade(
                    (x, 0, 0),
                    [
                        (s * 0.065, h, 0.026, 0.012),
                        (s * 0.10, h + 0.04, 0.009, 0.034),
                        (s * 0.128, h + 0.12, 0.048, 0.022),
                        (s * 0.148, h + 0.161, 0.124, 0.002),
                    ],
                    joint,
                    85,
                    "6c9784" if species == 3 else "c18b74",
                )

    def arm(self, joint, s):
        species, origin = self.species, self.bind[joint]
        color = ("d0b7ad", "ea7664", "868598", "578782", "774d58")[species]
        material = (82, 82, 90, 93, 93)[species]
        size = (0.985, 0.928, 1.155, 1.075, 1.56)[species]
        # Wrist, brachioradialis, olecranon, biceps and deltoid.
        profile = [
            (-0.59, 0.029, 0.031, 0),
            (-0.553, 0.044, 0.041, 0),
            (-0.498, 0.051, 0.05, -0.002),
            (-0.453, 0.058, 0.063, -0.004),
            (-0.413, 0.069, 0.067, -0.003),
            (-0.369, 0.074, 0.069, 0.003),
            (-0.341, 0.067, 0.069, 0.008),
            (-0.32, 0.063, 0.065, 0.011),
            (-0.306, 0.061, 0.068, 0.008),
            (-0.289, 0.062, 0.065, 0.003),
            (-0.268, 0.065, 0.065, -0.004),
            (-0.24, 0.069, 0.074, -0.005),
            (-0.202, 0.077, 0.08, -0.005),
            (-0.158, 0.084, 0.089, 0.002),
            (-0.111, 0.078, 0.083, 0.007),
            (-0.08, 0.083, 0.089, 0.004),
            (-0.027, 0.098, 0.101, 0.001),
            (0.02, 0.092, 0.092, 0),
            (0.06, 0.063, 0.069, 0),
            (0.078, 0.028, 0.03, 0),
        ]

        def muscles(x, y, z, a, v):
            t = y - origin[1]
            arm = exp(-(((t + 0.176) / 0.081) ** 2))
            fore = exp(-(((t + 0.413) / 0.078) ** 2))
            inside = max(0, cos(a))
            tendon = 0.0047 * fore * cos(4 * a - s * (t + 0.377) * 18)
            tendon += 0.0043 * arm * cos(3 * a + 0.94 * s)
            fold = exp(-(((t + 0.302) / 0.014) ** 2)) * inside
            return (
                x + tendon * sin(a),
                y,
                z - (0.011 * arm * inside + tendon - 0.007 * fold) * cos(a),
                0.938 + 9 * tendon - 0.203 * fold,
            )

        self.loft(
            [(origin[0], origin[1] + y, origin[2] + z, w * size, d * size) for y, w, d, z in profile],
            14,
            material,
            color,
            lambda p: limb_weight(origin, joint, p, True),
            muscles,
        )

    def mutation(self, joint, s):
        species, origin = self.species, self.bind[joint]
        if species == 0:
            # Narrow survival tag under the torn cuff, not painted on the arm.
            if s < 0:
                x, y, z = origin
                self.shell(joint, (x - 0.066, y - 0.124, z - 0.074), (0.043, 0.052, 0.013), 90, "4f554f", 10)
                self.shell(joint, (x - 0.066, y - 0.118, z - 0.089), (0.031, 0.012, 0.004), 20, "d6bc84", 8)
            return
        if species == 2:
            # Two fasteners on the segmented upper pauldron, wrapped cable.
            for i in [-1, 1]:
                self.bead(
                    (origin[0] + s * 0.111, 0.413 + i * 0.045, -0.091),
                    (0.019, 0.018, 0.022),
                    20,
                    "c4a06b",
                    joint,
                )
            self.blade(
                origin,
                [
                    (s * 0.08, -0.26, 0.029, 0.006),
                    (s * 0.107, -0.182, 0.016, 0.017),
                    (s * 0.135, -0.103, 0.03, 0.018),
                    (s * 0.10, -0.041, 0.049, 0.009),
                ],
                joint,
                84,
                "ebb155",
                0.76,
            )
            return
        light = ("ffffff", "ff471c", "ffffff", "b6ff32", "ff5b19", "ff4bce")[species]
        bone = ("ffffff", "ce8161", "ffffff", "92b78a", "be846f", "dc93fc")[species]
        scale = (0.0, 0.76, 0.0, 0.87, 1.22, 0.61)[species]
        for j in range(3 if species != 5 else 2):
            # The outermost spurs grow from the scapula. Shorter ones share
            # the humerus motion; the strips of exposed marrow taper to a tip.
            radius = (0.096 + 0.022 * j) * scale
            top = (0.222 - 0.068 * j) * scale * (1.13 if s > 0 else 0.84)
            root = -0.057 - 0.076 * j
            inner = origin[0] + s * radius
            anchor = (inner, origin[1] + root, origin[2])
            path = [
                (-s * 0.047, -0.059, -0.007, 0.01),
                (-s * 0.018, -0.016, -0.021, 0.043),
                (s * 0.011, 0.023, -0.015, 0.052),
                (s * 0.045, 0.046, 0.021, 0.037),
                (s * 0.076, top * 0.69 + 0.043, 0.082, 0.019),
                (s * 0.069, top + 0.069, 0.138, 0.002),
            ]
            self.blade(anchor, path, joint, 81 if species == 5 else 85, bone, 0.79, 9)
            self.blade(
                anchor,
                [(x, y, z - r * 0.795, r * 0.139) for x, y, z, r in path[1:-1]],
                joint,
                10,
                light,
                0.57,
                5,
            )
            if species == 3:
                self.bead((inner, anchor[1] + 0.013, -0.035), (0.028, 0.035, 0.032), 85, "e9eb65", joint)
                self.bead((inner, anchor[1] + 0.019, -0.057), (0.019, 0.022, 0.014), 10, light, joint, 7)
        if species in (1, 3, 4):
            # Offset blade on the outside of the ulna.
            for j in range(2 if species == 4 else 1):
                base = (origin[0], origin[1] - 0.433 + j * 0.069, origin[2])
                profile = [
                    (s * 0.03, -0.08, 0.003, 0.005),
                    (s * 0.065, -0.026, 0.01, 0.021),
                    (s * 0.08, 0.014, 0.012, 0.038),
                    (s * 0.11, 0.051, 0.037, 0.027),
                    (s * 0.14, 0.14, 0.106, 0.002),
                ]
                self.blade(base, profile, joint + 1, 85, bone)
                self.blade(
                    base,
                    [(x, y, z - r * 0.65, r * 0.14) for x, y, z, r in profile],
                    joint + 1,
                    10,
                    light,
                    0.61,
                    5,
                )

    def build(self):
        for joint, sign in ((4, -1), (10, 1)):
            if self.species != 5:
                self.leg(joint, sign)
                self.arm(joint + 3, sign)
            self.mutation(joint + 3, sign)
        if self.species in (0, 1, 2):
            # Contoured padded belt, brass clasp and secondary keeper.
            w = [1, 0.941, 1.12][self.species]
            self.loft(
                [
                    (0, y, 0, w * r * 0.191, w * r * 0.132)
                    for y, r in [(-0.058, 1.017), (-0.05, 1.07), (-0.013, 1.068), (-0.006, 1)]
                ],
                20,
                83,
                "7a716c",
                0,
            )
            self.shell(0, (0.021, -0.03, -0.144 * w), (0.049, 0.034, 0.016), 20, "c89c69")
            self.shell(0, (0.021, -0.03, -0.159 * w), (0.035, 0.018, 0.005), 21, "51413a")
            self.shell(0, (-0.093, -0.033, -0.131 * w), (0.014, 0.041, 0.011), 90, "888688", 8)
        return self
