// Original UV panels and accessories stay shared between Blender and WebGL.
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
for (const file of [
  "geometry",
  "level",
  "motion-data",
  "motion",
  "skeleton",
  "operators",
  "guard-data",
  "anatomy",
  "bind",
  "guns",
  "surge",
  "combat",
  "wire",
]) {
  const name = path.join(__dirname, "../siege/", file + ".js");
  vm.runInThisContext(fs.readFileSync(name, "utf8"), { filename: name });
}
function surfaces(distant = false) {
  const hunt = operatorParts({ mesh: (s) => s }, 2, true, distant);
  return Array.from({ length: 8 }, (_, model) => {
    const id = model > 5 ? 0 : model,
      variant = model > 5 ? model - 5 : 0;
    const { body, ranges } = uniformMesh(id, variant, hunt, distant);
    return { data: body.data, indices: body.indices, ranges, bind: body.bind };
  });
}
function props(id, model) {
  const pieces = [];
  const add = (name, joint, fn, m = base) => {
    const mesh = new Shape();
    if (typeof fn === "function") fn(mesh);
    const { data, indices } = typeof fn === "function" ? mesh : fn;
    const offset = rigOrigins(id)[joint];
    for (let i = 0; i < data.length; i += 12) {
      const p = point(m, data[i], data[i + 1], data[i + 2]);
      for (let k = 0; k < 3; k++) data[i + k] = p[k] + offset[k];
    }
    pieces.push({ name, joint, data, indices });
  };
  if (id === 5) {
    const h = operatorParts({ mesh: (s) => s }, 2, true);
    add("Hunter", 3, h.head);
    if (h.tail) add("Locks", 3, h.tail, at(base, 0, 0.108, 0.098, -0.24));
    for (const s of [-1, 1]) add("Wing", 2, hunterWing, at(base, 0, 0, 0, 0, 0, 0, s, 1, 1));
    return pieces;
  }
  add("Head", 3, (s) => infectedHead(s, id, false, id === 2, model > 5 ? model - 5 : 0));
  if (id === 3 || id === 4)
    add("Crest", 2, (s) => infectedCrest(s, id), at(base, 0, 0, 0, 0, 0, 0, id === 4 ? 1.17 : 1, 1, 1));
  if (id === 4) add("Crown", 3, tyrantCrown);
  if (id === 2 || model === 6) {
    for (const n of [4, 10]) {
      const s = n === 4 ? -1 : 1;
      if (id === 2)
        add(
          "Pauldron",
          n + 3,
          appendGuard,
          at(base, s * 0.086, -0.029, -0.111, -0.113, -s * 0.68, s * 0.18, 1.14, 1.09, 1.25),
        );
      if (id === 2 || s > 0)
        add(
          "Vambrace",
          n + 4,
          appendGuard,
          at(base, 0, -0.094, id === 2 ? -0.116 : -0.073, -0.073, -s * 0.178, 0, id === 2 ? 0.83 : 0.653),
        );
      if (id === 2 || s < 0)
        add(
          "Knee guard",
          n + 1,
          appendGuard,
          at(base, 0, -0.057, -0.115, -0.19, 0, 0, id === 2 ? 1.09 : 1, 1.16, 1.08),
        );
    }
  }
  return pieces;
}
// Bake solved deform-bone clips for the Action Editor. Include held frames
// before a shot, and leave the landing visible after the last contact.
function performanceClips() {
  const g = new Outbreak(() => {}, 277);
  g.start(1, false, true);
  const fps = 30;
  return types.map((kind, type) => {
    const e = g.spawn(type, 0, -5),
      seed = {
        ...e,
        id: 12 + type,
        size: 1,
        x: 0,
        z: 0,
        yaw: 0,
        step: 0,
        gait: 0,
        look: 0,
        bank: 0,
        hitForce: 0,
        hitZone: "",
        hitFront: 0,
        hitSide: 0,
        carry: null,
        lift: 0,
        strike: 0,
      };
    const fresh = () => Object.assign(e, seed);
    const clips = {};
    function clip(name, count, sample) {
      const frames = [];
      fresh();
      for (let i = 0; i <= count; i++) {
        sample(i / fps, i / count, i);
        frames.push(jointList(poseOf(e)).map((m) => m.map((k) => +k.toFixed(7))));
      }
      clips[name] = frames;
    }
    const period = Math.round((fps * strides[type].length * kind.scale) / kind.speed);
    clip("Run", period, (_, t) => {
      e.step = t * TAU;
      e.gait = 1;
    });
    clip("Pursue", period, (_, t) => {
      e.step = t * TAU;
      e.gait = 1;
      e.z = -t * strides[type].length;
    });
    for (const s of [-1, 1]) {
      clip("Turn." + (s < 0 ? "L" : "R"), 26, (_, t, i) => {
        if (i < 3) return;
        for (let j = 0; j < 4; j++) steerInfected(e, s * PI * 0.667, 13, 1 / 120);
        e.step = t * 3.41;
      });
    }
    for (const zone of ["head", "body", "arm", "leg"]) {
      clip("Impact." + zone, 21, (time, t, i) => {
        if (i === 3) g.impact(e, zone, [0.11, 0.69, -0.12], [0.38, 0, 0.925], 8, 1, false);
        if (i > 3) e.flinch = Math.max(0, e.flinch - 1 / fps);
      });
    }
    for (const back of [true, false]) {
      clip(back ? "Fall.Back" : "Fall.Front", 35, (time, t, i) => {
        if (i === 2)
          g.impact(e, back ? "head" : "body", [0.069, 1.5, 0], [0.218, 0, back ? 0.976 : -0.976], 9, 1, true);
        if (i >= 2) {
          e.dead = 0.001 + (i - 2) / fps;
          e.flinch = Math.max(0, reactionLength - (i - 2) / fps);
        }
      });
    }
    clip("Attack", Math.ceil(fps * (kind.wind + 0.39)), (time) => {
      e.wind = Math.max(0, kind.wind - time);
      e.swipe = e.wind ? 0 : Math.max(0, 0.319 - time + kind.wind);
    });
    // In-place reel. Advance to a chase, load the feet and turn, take a
    // hit, recover into a swipe and fall. No cross-fade through rest pose.
    clip("Reel", 196, (time, t, i) => {
      e.gait = smoothMotion(i / 9) * smoothMotion((63 - i) / 12);
      e.step = (TAU * Math.min(i, 58)) / period;
      let target = i < 64 ? 0 : i < 88 ? (type % 2 ? 1 : -1) * 1.86 : 0;
      for (let j = 0; j < 4; j++) steerInfected(e, target, 13, 1 / 120);
      if (i === 111) g.impact(e, type % 2 ? "arm" : "body", [0.2, 1.2, 0], [0.4, 0, 0.916], 9, 1, false);
      if (i > 111) e.flinch = Math.max(0, e.flinch - 1 / fps);
      if (i >= 127 && i < 158) {
        const attack = ((i - 127) / 30) * (kind.wind + 0.319);
        e.wind = Math.max(0, kind.wind - attack);
        e.swipe = e.wind ? 0 : Math.max(0, 0.319 - attack + kind.wind);
      }
      if (i === 160)
        g.impact(
          e,
          "head",
          [0.11, 1.5, 0],
          [0.16, 0, type === 1 || type === 3 ? -0.987 : 0.987],
          11,
          -1,
          true,
        );
      if (i >= 160) e.dead = 0.001 + (i - 160) / fps;
    });
    return clips;
  });
}

function main() {
  if (process.argv[2] === "moves") return performanceClips();
  const rigs = surfaces();
  if (process.argv[2] === "scene")
    for (let i = 0; i < rigs.length; i++) rigs[i].props = props(i > 5 ? 0 : i, i);
  return { joints: infectedJoints, rigs, crowd: surfaces(true) };
}

process.stdout.write(JSON.stringify(main()));
