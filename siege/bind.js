// Bind space is in metres, hip centre at (0,0,0). These origins are also
// used to assemble the Blender scene. Only the heavy breastplate is scaled
// at its mounting point. The two sides have the same six-bone order.
const infectedJoints = [
  "Hips",
  "Spine",
  "Chest",
  "Head",
  "Thigh.R",
  "Shin.R",
  "Foot.R",
  "UpperArm.R",
  "Forearm.R",
  "Hand.R",
  "Thigh.L",
  "Shin.L",
  "Foot.L",
  "UpperArm.L",
  "Forearm.L",
  "Hand.L",
];
function rigOrigins(id) {
  const hunter = id === 5;
  const bind = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, hunter ? 0.706 : 0.719, hunter ? -0.034 : -0.093],
  ];
  for (const s of [-1, 1]) {
    const hip = s * (hunter ? 0.091 : 0.109),
      x = s * (hunter ? 0.177 : id === 2 || id === 4 ? 0.2808 : 0.24);
    const y = hunter ? 0.462 : 0.48,
      z = hunter ? 0.001 : 0.01;
    bind.push(
      [hip, 0, 0],
      [hip, -0.416, 0],
      [hip, -0.825, 0],
      [x, y, z],
      [x, y - 0.306, z],
      [x, y - 0.567, z],
    );
  }
  return bind;
}
function jointList(pose) {
  const joints = [pose.hips, pose.spine, pose.torso, pose.head];
  for (let i = 0; i < 2; i++) {
    const a = pose.arms[i],
      b = pose.legs[i];
    joints.push(b.hip, b.knee, b.foot, a.shoulder, a.elbow, a.hand);
  }
  return joints;
}

// Keep the original atlas panels, cloth hems and hard props in source form.
// Blender supplies weights for these vertices and new continuous anatomy.
// No per-frame CPU mesh assembly or per-enemy copies.
function uniformMesh(id, variant, hunt, distant = false) {
  const body = new Shape(),
    bind = rigOrigins(id),
    ranges = [];
  body.bind = bind;
  const add = (joint, part, color = "ffffff", sx = 1, sy = 1, sz = 1) => {
    if (!part) return;
    if (typeof part === "function") {
      const s = new Shape();
      part(s);
      part = s;
    }
    const start = body.data.length / 12,
      [x, y, z] = bind[joint],
      c = rgb(color),
      d = part.data;
    for (let j = 0; j < d.length; j += 12) {
      body.data.push(
        x + sx * d[j],
        y + sy * d[j + 1],
        z + sz * d[j + 2],
        d[j + 3] / sx,
        d[j + 4] / sy,
        d[j + 5] / sz,
        c[0] * d[j + 6],
        c[1] * d[j + 7],
        c[2] * d[j + 8],
        d[j + 9],
        d[j + 10],
        d[j + 11],
      );
    }
    for (const j of part.indices) body.indices.push(start + j);
    ranges.push([joint, d.length / 12]);
  };
  if (id === 5) {
    add(2, hunt.torso);
    add(0, hunt.hips);
    for (const n of [4, 10]) {
      add(n, hunt.thigh);
      add(n + 1, hunt.stocking);
      add(n + 1, hunt.calf);
      add(n + 2, hunt.foot);
      add(n + 3, hunt.upper);
      add(n + 4, hunt.forearm);
      add(n + 4, hunt.lower);
      add(n + 5, hunt.hand, "ffffff", n === 4 ? 1 : -1);
    }
    return { body, ranges };
  }
  const pants = ["98a1ac", "ad7053", "9ca8c0", "518e8c", "906b72"][id];
  const glove = ["dbc3bb", "ca7761", "897c73", "59988b", "835660"][id];
  const sleeve = ["ffffff", "7185a8", "a1a283"][variant];
  const wrist = ["ffffff", "acbfdc", "b3a59f"][variant];
  const family = id < 2 ? 0 : id === 2 ? 1 : 2;
  const width = [1, 1, 1.09, 1.04, 1.26][id],
    grip = [1, 1.06, 1.18, 1.16, 1.81][id];
  add(2, (s) => infectedTrunk(s, id, distant, variant), "ffffff", id === 2 || id === 4 ? 1.17 : 1);
  if (distant) {
    const model = variant ? 4 + variant : id;
    const cloth = ["eee6dd", "ff8433", "858c9c", "459e9d", "814552", "7793c4", "a09b7f"][model];
    const hand = ["f1e4d8", "dc866e", "838590", "63958f", "8e5963", "acbfdc", "b3a59f"][model];
    add(0, (s) => crowdJoint(s, 0, family), pants, width, 1, width);
    for (const n of [4, 10]) {
      for (let k = 1; k <= 3; k++) add(n + k - 1, (s) => crowdJoint(s, k, family), pants, width, 1, width);
      add(n + 3, (s) => crowdJoint(s, 4, family), cloth);
      add(n + 4, (s) => crowdJoint(s, 5, family), hand);
      add(n + 5, (s) => crowdJoint(s, 6, 0), glove, n === 4 ? grip : -grip, grip, grip);
      if (id === 1 || id === 3) {
        const side = n === 4 ? -1 : 1;
        add(n + 3, (s) =>
          prong(
            s,
            [
              [side * 0.052, -0.125, 0, 0.3],
              [side * 0.101, -0.023, 0, 1],
              [side * 0.151, 0.134, 0.106, 0.04],
            ],
            0.053,
            id === 1 ? "c78352" : "80b889",
            mat.horn,
            0.7,
            5,
            4,
          ),
        );
      }
    }
    return { body, ranges };
  }
  add(0, (s) => infectedLeg(s, 0, family), pants, width, 1, width);
  for (const n of [4, 10]) {
    for (let k = 1; k <= 3; k++) add(n + k - 1, (s) => infectedLeg(s, k, family), pants, width, 1, width);
    add(n + 3, (s) => infectedArm(s, id), sleeve);
    add(n + 4, (s) => infectedElbow(s, id), wrist);
    if (id < 2) add(n + 4, elbowBinding, wrist);
    add(n + 5, (s) => infectedFingers(s, id !== 0 && id !== 2), glove, n === 4 ? grip : -grip, grip, grip);
  }
  return { body, ranges };
}
function decodeRig(text) {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new DataView(bytes.buffer);
}
function skinnedBody(id, variant, hunt, distant = false) {
  const { body } = uniformMesh(id, variant, hunt, distant);
  const w = decodeRig(bindingRuns[(distant ? 8 : 0) + (variant ? 5 + variant : id)]);
  const skin = (body.skin = []);
  for (let i = 0; i < w.byteLength; i += 4) {
    const count = w.getUint16(i, true),
      pair = w.getUint8(i + 2),
      weight = w.getUint8(i + 3);
    for (let j = 0; j < count; j++) skin.push(1 + (pair >> 4), pair & 15, weight);
  }
  if (skin.length !== body.data.length / 4) throw Error("Stale Blender skin. Rebuild with tools/bestiary.py");
  if (distant) return body;
  const mesh = decodeRig(infectedSkins[id]);
  const start = body.data.length / 12,
    n = mesh.getUint16(0, true);
  for (let i = 2; i < 2 + 17 * n; i += 17) {
    for (let j = 0; j < 6; j += 2) body.data.push(mesh.getInt16(i + j, true) / 20000);
    for (let j = 6; j < 9; j++) body.data.push(mesh.getInt8(i + j) / 127);
    for (let j = 9; j < 14; j++) body.data.push(mesh.getUint8(i + j) / 255);
    const pair = mesh.getUint8(i + 15);
    body.data.push(mesh.getUint8(i + 14));
    skin.push(1 + (pair >> 4), pair & 15, mesh.getUint8(i + 16));
  }
  for (let i = 2 + 17 * n; i < mesh.byteLength; i += 2) body.indices.push(start + mesh.getUint16(i, true));
  return body;
}
