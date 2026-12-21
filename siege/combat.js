"use strict";
const waveTotals = [18, 27, 36, 46, 54];
// Shared with the authoritative simulation. Round each wave per seat so the
// number advertised in a room is the sum the server will actually spawn.
const difficulties = {
  normal: { name: "普通", scale: 1, bosses: 1, tempo: 1, speed: 1, armor: 1, pressure: 0 },
  hard: { name: "困难", scale: 1.2, bosses: 2, tempo: 0.91, speed: 1.06, armor: 1.09, pressure: 1 },
  hell: { name: "地狱", scale: 1.5, bosses: 3, tempo: 0.81, speed: 1.12, armor: 1.18, pressure: 2 },
};
// Slot order is fixed across server snapshots, the health bars and the radar.
const bossProfiles = [
  { name: "破城者", vitality: 0.84, speed: 1, armor: 1, glow: "ff3c0c" },
  { name: "裂爪", vitality: 0.55, speed: 1.34, armor: 0.46, glow: "ff48dd" },
  { name: "铁壁", vitality: 0.76, speed: 0.86, armor: 1.16, glow: "53d9ff" },
];
function scaledWave(count, difficulty = "normal") {
  return Math.round(count * difficulties[difficulty].scale);
}
function missionQuota(surge, size = 1, completed = 0, difficulty = "normal") {
  const waves = surge ? surgeTotals : waveTotals;
  return size * waves.slice(completed).reduce((total, count) => total + scaledWave(count, difficulty), 0);
}
const upgrades = [
  { id: "ap", name: "穿甲弹芯", desc: "伤害提高 25%，多穿透一个目标。", icon: "pierce" },
  { id: "quick", name: "轻量枪机", desc: "射速提高 20%，换弹时间缩短 20%。", icon: "bolt" },
  { id: "repair", name: "急救注射", desc: "立即回满生命，上限增加 35 点。", icon: "plus" },
  { id: "shards", name: "碎裂弹头", desc: "爆头击杀引发震爆，波及周围目标。", icon: "skull" },
  { id: "leech", name: "战地回收", desc: "每击杀一名感染者，回复 3 点生命。", icon: "heart" },
  { id: "cap", name: "双排弹匣", desc: "弹匣容量提升 55%，击杀时补充 1 发。", icon: "ammo" },
  { id: "pulse", name: "超频脉冲", desc: "脉冲伤害翻倍，冷却缩短到 6 秒。", icon: "pulse" },
  { id: "death", name: "肾上腺素", desc: "狂热充能加快 60%，持续时间延长 2 秒。", icon: "fire" },
];
function freshPlayer(gun) {
  return {
    x: 0,
    z: -12,
    yaw: 0,
    pitch: -0.014,
    hp: 100,
    maxHp: 100,
    gun,
    ammo: guns.map((w) => w.mag),
    cd: 0,
    reload: 0,
    loadTime: 0,
    equip: 0,
    kick: 0,
    kickX: 0,
    spread: 0,
    sway: 0,
    bob: 0,
    walk: 0,
    slide: 0,
    aim: 0,
    flash: 0,
    inspect: 0,
    blastAngle: 0,
    tilt: 0,
    lastShot: -10,
    spool: 0,
    rotor: 0,
    burst: 0,
    dash: 0,
    dx: 0,
    dz: 0,
    dodgeCd: 0,
    pulseCd: 0,
    charge: 0,
    frenzy: 0,
    hurt: 0,
    hurtAngle: 0,
    invul: 0,
    shock: 0,
  };
}
function freshInput() {
  return { fire: false, ads: false, x: 0, z: 0, sprint: false, pull: false };
}
// A single flood fill is shared by the entire crowd. The grid only supplies
// steering at obstacles. The capsule footprints are resolved every fixed step.
class Routes {
  constructor() {
    this.cols = 39;
    this.rows = 47;
    this.pass = new Uint8Array(this.cols * this.rows);
    this.d = new Uint16Array(this.pass.length);
    this.q = new Uint16Array(this.pass.length);
    for (let i = 0; i < this.pass.length; i++) {
      const x = (i % 39) - 19,
        z = Math.floor(i / 39) - 23;
      if (Math.abs(x) > 18 || Math.abs(z) > 22) continue;
      this.pass[i] = +!objects.some(
        (o) => x > o.l - 0.45 && x < o.r + 0.45 && z > o.b - 0.45 && z < o.t + 0.45,
      );
    }
    this.next = [1, -1, 39, -39];
  }
  cell(x, z) {
    return Math.round(x) + 19 + (Math.round(z) + 23) * 39;
  }
  fill(x, z) {
    const start = this.cell(clamp(x, -18, 18), clamp(z, -22, 22));
    let end = 0;
    this.d.fill(65535);
    if (this.pass[start]) {
      this.q[end++] = start;
      this.d[start] = 0;
    } else
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const n = start + i + 39 * j;
          if (this.pass[n]) {
            this.q[end++] = n;
            this.d[n] = 1;
          }
        }
    for (let i = 0; i < end; i++) {
      const k = this.q[i];
      for (const s of this.next)
        if (this.pass[k + s] && this.d[k + s] === 65535) {
          this.d[k + s] = this.d[k] + 1;
          this.q[end++] = k + s;
        }
    }
  }
  toward(e, p) {
    const dx = p.x - e.x,
      dz = p.z - e.z;
    const i = this.cell(e.x, e.z);
    if (dx * dx + dz * dz < 2) return [dx, dz];
    const v = [dx, 0, dz],
      a = [e.x, 0.5, e.z];
    if (!objects.some((o) => blockDistance(a, v, o, e.radius * 0.98) < 1)) return [dx, dz];
    let best = 1e5,
      q = -1;
    for (let z = -2; z <= 2; z++)
      for (let x = -2; x <= 2; x++) {
        const j = i + x + z * 39;
        if (this.d[j] >= 65535 || !this.pass[j]) continue;
        const t = [(j % 39) - 19 - e.x, 0, Math.floor(j / 39) - 23 - e.z];
        const bias = this.d[j] + Math.hypot(t[0], t[2]) * 0.7;
        if (bias >= best || Math.abs(t[0]) > 3) continue;
        if (objects.some((o) => blockDistance(a, t, o, e.radius * 0.8) < 1)) continue;
        q = j;
        best = bias;
      }
    return q < 0 ? [dx, dz] : [(q % 39) - 19 - e.x, Math.floor(q / 39) - 23 - e.z];
  }
}
function barrelEntry(a, ray, b) {
  // Intersect a capped cylinder. Three stacked spheres used to extend
  // above the lid, intercepting shots that visibly cleared the drum.
  const x = a[0] - b.x,
    z = a[2] - b.z;
  const d = ray[0] ** 2 + ray[2] ** 2,
    f = x * ray[0] + z * ray[2];
  const q = x * x + z * z - 0.414 ** 2;
  let near = 0,
    far = Infinity;
  if (d < 1e-10) {
    if (q > 0) return Infinity;
  } else {
    const disc = f * f - d * q;
    if (disc < 0) return Infinity;
    const h = Math.sqrt(disc);
    near = Math.max(near, (-f - h) / d);
    far = (-f + h) / d;
  }
  if (Math.abs(ray[1]) < 1e-8) {
    if (a[1] < 0.018 || a[1] > 1.22) return Infinity;
  } else {
    const start = (0.018 - a[1]) / ray[1],
      end = (1.22 - a[1]) / ray[1];
    near = Math.max(near, Math.min(start, end));
    far = Math.min(far, Math.max(start, end));
  }
  return near <= far ? near : Infinity;
}
class Outbreak {
  constructor(event = () => {}, seed = 8391) {
    this.event = event;
    this.seed = seed;
    this.routes = new Routes();
    this.mode = "title";
    this.player = freshPlayer(0);
    this.input = freshInput();
    this.shake = 1;
    this.shakeAmount = 0;
    this.assist = false;
    this.shoulder = false;
    this.setLock("off");
    this.clock = 0;
    this.time = 0;
    this.barrels = [];
    this.enemies = [];
    this.particles = [];
    this.shells = [];
    this.rings = [];
    this.arcs = [];
    this.tracers = [];
    this.marks = [];
    this.impacts = [];
    this.shots = [];
    this.pools = [];
    this.numbers = [];
    this.pickups = [];
    this.perks = new Set();
  }
  start(gun = 0, endless = false, surge = false) {
    this.surge = surge;
    this.ionHits = 0;
    this.lastArc = -1;
    this.waveLimit = surge ? surgeTotals.length : waveTotals.length;
    this.arcs.length = this.rings.length = 0;
    this.danger = this.beacon = null;
    this.crates = this.evades = this.shatters = this.breakTime = this.frameTick = 0;
    this.rng = seeded(this.seed);
    this.cosmetic = seeded(97);
    this.player = freshPlayer(gun);
    this.input = freshInput();
    this.perks.clear();
    this.assisted = this.lockMode !== "off";
    this.endless = endless;
    this.wave = 0;
    this.clock = 0;
    this.time = 0;
    this.score = 0;
    this.kills = 0;
    this.heads = 0;
    this.combo = 0;
    this.chain = 0;
    this.bestChain = 0;
    this.marks.length = this.impacts.length = 0;
    this.lastBurst = this.multiTimer = this.hitPulse = 0;
    this.bullets = 0;
    this.hits = 0;
    this.freeze = 0;
    this.kickTime = 0;
    this.streakTime = 0;
    this.hitTime = 0;
    this.marker = "";
    this.critical = 0;
    this.shakeAmount = 0;
    this.shockwave = 0;
    this.serial = 0;
    this.popup = 0;
    this.rewardTimer = 0;
    this.focus = 0;
    this.barrels = drums.map(([x, z]) => ({ x, z, hp: 35 }));
    for (const k of ["enemies", "particles", "shells", "tracers", "shots", "pools", "numbers", "pickups"])
      this[k].length = 0;
    this.nextWave();
  }
  capacity(gun = this.player.gun) {
    return Math.ceil(guns[gun].mag * (this.perks.has("cap") ? 1.55 : 1));
  }
  waveSize() {
    return this.surge
      ? (surgeTotals[this.wave - 1] ?? Math.min(400, 282 + 12 * (this.wave - 6)))
      : (waveTotals[this.wave - 1] ?? Math.min(108, 50 + 5 * (this.wave - 4)));
  }
  deployBoss(entry = this.pickEntry(true)) {
    const chief = (this.boss = this.spawn(4, ...entry));
    if (!this.surge) return;
    chief.hp = chief.max = Math.round(chief.max * (this.wave % 6 === 0 ? 1.65 : 0.78));
    chief.plate = chief.plateMax = this.wave % 6 === 0 ? 520 : 260;
    chief.fury = false;
  }
  nextWave() {
    this.wave++;
    this.mode = "play";
    this.clearTime = -1;
    this.goal = this.endless
      ? null
      : this.kills + missionQuota(this.surge, this.teamSize || 1, this.wave - 1, this.difficulty);
    this.waveTotal = this.waveSize();
    this.remaining = this.waveTotal;
    this.queued = this.remaining;
    this.spawnIn = 1.64;
    this.pathTimer = 0;
    this.intro = 2.13;
    this.boss = null;
    this.target = null;
    this.shots.length = 0;
    this.lastBurst = this.multiTimer = 0;
    this.rewardTimer = 0;
    this.input = freshInput();
    this.preparePlayers();
    if (this.surge) surgeWave(this);
    else if (this.wave === 1) {
      for (const [x, z] of [
        [0, -4.8],
        [-1.59, -3],
        [2.16, -1.32],
        [-3.23, 0.58],
        [0.25, 0.33],
        [3, 2.33],
        [-1, 4],
        [-5.16, 1.68],
        [1.5, 6.31],
        [-2.1, 9],
      ])
        this.spawn(x === 2.16 || x === -3.23 ? 5 : 0, x, z);
    } else {
      if (this.wave % 5 === 0) this.deployBoss();
      for (let i = 0; i < Math.min(17, 6 + 2 * this.wave); i++) this.spawnNext(true);
    }
    this.event("wave");
  }
  preparePlayers() {
    this.preparePlayer(this.player);
  }
  preparePlayer(p) {
    p.hp = Math.min(p.maxHp, p.hp + (this.surge ? 12 : 18));
    p.invul = 1;
    p.ammo = guns.map((_, i) => this.capacity(i));
    p.reload = 0;
    p.cd = 0;
    p.aim = 0;
    p.inspect = 0;
    p.equip = 0.2;
    p.spool = p.burst = p.kick = p.kickX = p.spread = 0;
    p.lastShot = -10;
    p.pulseCd = 0;
    p.dodgeCd = 0;
    p.dash = 0;
  }
  choose(i) {
    if (this.mode !== "upgrade" || !this.options[i]) return;
    const pick = this.options[i];
    this.perks.add(pick.id);
    if (pick.id === "repair") {
      this.player.maxHp += 35;
      this.player.hp = this.player.maxHp;
    }
    this.nextWave();
  }
  pickEntry(front) {
    const p = this.player;
    let best = -Infinity,
      chosen;
    for (let i = 0; i < entryPoints.length; i++) {
      const [x, z] = entryPoints[i],
        dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      const face = (Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) / d;
      const score =
        this.rng() * 3.8 + face * (front ? 3.4 : 1.25) - Math.abs(18 - d) * 0.138 - (d < 9 ? 9 : 0);
      if (score > best) {
        best = score;
        chosen = [x, z];
      }
    }
    return chosen;
  }
  spawnNext(front = false) {
    const [x, z] = this.pickEntry(front || this.wave === 1);
    const t = this.rng();
    const id =
      this.wave >= 3 && t < 0.1
        ? 3
        : this.wave >= 2 && t < (this.surge && this.assisted ? 0.34 : 0.22)
          ? 2
          : this.wave >= 2 && t < 0.45
            ? 1
            : 0;
    this.spawn(t > 0.46 && t < 0.621 ? 5 : id, x + (this.rng() - 0.5) * 3, z + (this.rng() - 0.5) * 3);
  }
  spawn(type, x, z) {
    const base = types[type],
      v = this.rng(),
      size = base.scale * (type === 4 ? 1 : 0.951 + 0.089 * v);
    // Grunts stay vulnerable to a single headshot through all six surge waves.
    const growth = this.surge && (type === 0 || type === 1 || type === 5) ? 0 : 0.074;
    const hp = Math.round(base.hp * (1 + growth * (this.wave - 1) + Math.max(0, this.wave - 6) * 0.083));
    const e = {
      id: ++this.serial,
      type,
      x,
      z,
      hp,
      max: hp,
      size,
      radius: 0.309 * size,
      yaw: Math.atan2(x - this.player.x, z - this.player.z),
      step: v * TAU,
      gait: 0.95,
      bank: 0,
      air: 0,
      dive: 0,
      unwind: 0,
      speed: base.speed * (0.892 + 0.208 * this.rng()) * (1 + Math.min(0.72, (this.wave - 1) * 0.048)),
      dead: 0,
      flinch: 0,
      reel: 0,
      brace: 0,
      lift: 0,
      strike: 0,
      glow: 0,
      frozen: 0,
      swipe: 0,
      wind: 0,
      wait: 0.14,
      run: 0,
      vx: 0,
      vz: 0,
      route: 0,
      px: 0,
      pz: 0,
      voice: 2 + v * 3,
      slowed: 0,
      heavy: type === 2 || type === 4,
      prime: 0,
      lunge: 0,
      leapCd: 1.14 + v * 0.44,
      leapX: 0,
      leapZ: 0,
    };
    if (this.surge && type === 2)
      e.plate = e.plateMax = this.assisted ? Math.min(390, 101 + this.wave * 31) : 96;
    if (this.surge && type === 4) e.speed *= 1.21;
    if (this.surge && type === 2 && this.assisted) e.hp = e.max = Math.round(e.max * 0.88);
    resolveWalls(e, e.radius);
    e.pose = poseOf(e);
    this.queued--;
    this.enemies.push(e);
    return e;
  }
  look(dx, dy) {
    if (this.mode !== "play") return;
    const p = this.player,
      scale = 1 / (1 + p.aim * (guns[p.gun].zoom - 1));
    p.yaw += dx * scale;
    p.pitch = clamp(p.pitch + dy * scale, -1.22, 1.17);
    p.sway = clamp(p.sway - dx * 0.048, -0.028, 0.028);
  }
  frame() {
    const p = this.player,
      t = this.time;
    const jitter = this.shake * this.shakeAmount;
    const yaw = p.yaw + p.kickX + jitter * Math.sin(t * 287) * 0.46;
    const pitch = p.pitch + p.kick + jitter * Math.sin(t * 183);
    const z = forward(yaw, pitch),
      rx = rightOf(yaw),
      ry = cross(z, rx);
    const roll = p.tilt * 0.016 + jitter * 0.68 * Math.cos(137 * t);
    const x = unit(offset(rx, ry, roll)),
      y = cross(z, x);
    const eye = [
      p.x,
      1.59 - p.walk * 0.016 * Math.cos(2 * (p.bob - PI * fieldStride.stance)) - 0.09 * Math.sin(clamp(p.dash / 0.168) * PI),
      p.z,
    ];
    const fov =
      1.156 / mix(1, guns[p.gun].zoom, p.aim) +
      0.044 * (p.frenzy > 0) +
      this.shake * (p.slide * 0.039 - (this.hitPulse || 0) * 0.078) +
      0.064 * Math.sin(clamp(p.dash / 0.168) * PI);
    return {
      eye,
      x,
      y,
      z,
      fov,
      optic: 1 + p.aim * (p.gun === 2 ? 0.62 : 0.11),
      flash: clamp(p.flash / 0.053),
      time: t,
      pitch,
      yaw,
    };
  }
  setLock(mode, auto = false) {
    this.lockMode = mode === "head" || mode === "body" ? mode : "off";
    this.autoFire = !!auto && this.lockMode !== "off";
    if (this.mode === "play" && this.lockMode !== "off") this.assisted = true;
    this.target = null;
  }
  // A lock uses the same animated joints, walls and explosive drums as a
  // normal shot. It may turn the view, never move the player or an enemy.
  visibleLock(e, source) {
    if (!e || e.dead || this.lockMode === "off") return null;
    const head = this.lockMode === "head";
    const joint = head ? point(e.pose.head, 0, 0.027, -0.014) : point(e.pose.torso, 0, 0.446, -0.017);
    const delta = sub(joint, source);
    const distance = Math.hypot(...delta);
    if (distance < 0.05) return null;
    const direction = unit(delta);
    if (levelDistance(source, direction) < distance - 0.008) return null;
    for (const b of this.barrels)
      if (b.hp > 0 && Math.abs(b.x - source[0]) + Math.abs(b.z - source[2]) < 1.42 * distance + 1) {
        if (barrelEntry(source, direction, b) < distance) return null;
      }
    return { e, joint, direction, distance, zone: this.lockMode };
  }
  track(dt) {
    const u = this.input,
      p = this.player;
    if (this.lockMode === "off" || !(u.fire || u.pull || u.ads || this.autoFire)) {
      this.target = null;
      return false;
    }
    const f = this.frame();
    let aim = this.visibleLock(this.target?.e, f.eye);
    const turning = aim && dot(aim.direction, f.z) < 0.44 && !this.autoFire;
    const closeRange = p.gun === 3;
    const urgent =
      this.autoFire &&
      aim &&
      aim.distance > 5 &&
      this.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 3.34);
    if (!aim || turning || urgent) {
      aim = null;
      let best = -Infinity;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const candidate = this.visibleLock(e, f.eye);
        if (!candidate) continue;
        const alignment = dot(f.z, candidate.direction);
        if (!this.autoFire && alignment < 0.53) continue;
        const danger = Math.max(0, 1 - candidate.distance / 8);
        const priority =
          alignment * (closeRange ? 0.94 : 1.46) +
          danger * (closeRange ? 1.28 : 0.68) -
          candidate.distance * (closeRange ? 0.081 : 0.013) +
          (e.wind ? 0.22 : 0) +
          (this.autoFire && candidate.distance < 3.42 ? 2.78 : 0);
        if (priority > best) {
          best = priority;
          aim = candidate;
        }
      }
    }
    this.target = aim;
    if (!aim) return false;
    const d = aim.direction;
    const dx = deltaAngle(Math.atan2(d[0], d[2]), f.yaw);
    const dy = Math.asin(clamp(d[1], -1, 1)) - f.pitch;
    // Limit a 180 degree automatic turn. The trigger waits until the
    // crosshair catches up, even on a single quick click between frames.
    const turn = Math.min(0.52, (dt * (this.surge ? 7.3 : 10.5)) / Math.max(0.001, Math.hypot(dx, dy)));
    p.yaw += turn * dx;
    p.pitch = clamp(p.pitch + turn * dy, -1.47, 1.39);
    aim.ready = dot(this.frame().z, d) > 0.99972;
    return aim.ready;
  }
  camera(aspect = 1.6) {
    const f = this.frame(),
      p = this.player;
    if (!this.shoulder || p.aim > 0.63 || p.inspect > 0) return f;
    // Sweep the boom from the player's eye. Pull it in before the near
    // plane intersects a truck, a building, street pavement or the fence.
    const wide = clamp(aspect / 0.95, 0.59, 1);
    const arm = offset(
      offset(
        f.z.map((x) => -2.15 * x),
        f.x,
        0.715 * wide,
      ),
      f.y,
      0.21,
    );
    const dir = unit(arm),
      end = Math.hypot(...arm) + (0.98 - wide) * 0.64;
    let len = Math.min(end, levelDistance(f.eye, dir) - 0.21);
    for (const o of objects) len = Math.min(len, blockDistance(f.eye, dir, o, 0.15) - 0.06);
    len *= 1 - clamp(p.aim * 1.12);
    if (len < 0.75) return f;
    const eye = offset(f.eye, dir, len);
    const focus = this.target ? this.target.distance : 9.5;
    const z = unit(sub(offset(f.eye, f.z, focus), eye)),
      x = unit(cross(f.y, z)),
      y = cross(z, x);
    // Project the actual first point of contact, not a parallel ray from
    // the camera. This keeps a close headshot and a distant wall aligned.
    let reach = levelDistance(f.eye, f.z);
    for (const b of this.barrels) if (b.hp > 0) reach = Math.min(reach, barrelEntry(f.eye, f.z, b));
    for (const e of this.enemies) {
      if (e.dead || sphereEntry(f.eye, f.z, point(e.pose.torso, 0, 0.29, 0), 1.28 * e.size) >= reach)
        continue;
      for (const b of targetsOf(e)) reach = Math.min(reach, sphereEntry(f.eye, f.z, b.p, b.radius));
    }
    const reticle = offset(f.eye, f.z, reach);
    return { ...f, x, y, z, eye, third: true, reticle, boom: len, fov: f.fov * 0.924 };
  }
  inspect() {
    const p = this.player;
    if (this.mode === "play" && !p.reload && !p.equip && !p.dash && !this.input.ads && !this.input.fire)
      p.inspect = p.inspect > 0 ? 0 : 2.36;
  }
  reload() {
    const p = this.player;
    if (
      this.mode !== "play" ||
      p.reload > 0 ||
      p.equip > 0 ||
      p.frenzy > 0 ||
      p.ammo[p.gun] >= this.capacity()
    )
      return;
    p.inspect = 0;
    p.reload = p.loadTime = guns[p.gun].reload * (this.perks.has("quick") ? 0.8 : 1);
    this.event("reload", p.gun);
  }
  swap(i) {
    const p = this.player;
    if (this.mode !== "play" || i === p.gun || !guns[i]) return;
    p.inspect = 0;
    p.gun = i;
    p.kick = p.kickX = p.spool = p.burst = 0;
    p.lastShot = -10;
    p.equip = 0.235;
    p.reload = 0;
    p.aim = 0;
    p.spread = 0;
    p.slide = 0;
    p.flash = 0;
    p.cd = Math.min(p.cd, 0.24);
    this.event("swap", i);
  }
  dash() {
    const p = this.player,
      u = this.input;
    if (this.mode !== "play" || p.dodgeCd > 0) return;
    const rot = p.yaw + Math.atan2(u.x, u.z);
    p.dx = Math.sin(rot);
    p.dz = Math.cos(rot);
    p.dash = 0.168;
    p.dodgeCd = 2.1;
    p.invul = Math.max(0.26, p.invul);
    this.event("dash");
  }
  pulse() {
    const p = this.player;
    if (this.mode !== "play" || p.pulseCd > 0) return;
    const boosted = this.perks.has("pulse");
    p.pulseCd = boosted ? 6 : 10;
    this.shockwave = 0.49;
    this.pulseX = p.x;
    this.pulseZ = p.z;
    this.shakeAmount = Math.max(0.018, this.shakeAmount);
    this.shots.length = 0;
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - p.x, e.z - p.z);
      if (e.dead || dist > 9) continue;
      e.frozen = e.type === 4 ? 0.57 : 2.32;
      releaseAttack(e);
      this.wound(
        e,
        this.perks.has("vortex") && !e.heavy ? e.hp : boosted ? 136 : 68,
        "pulse",
        point(e.pose.torso, 0, 0.36, 0),
        unit([e.x - p.x, 0.02, e.z - p.z]),
        11,
      );
    }
    this.event("pulse");
  }
  rage() {
    const p = this.player;
    if (this.mode !== "play" || p.frenzy > 0 || p.charge < 100) return;
    p.charge = 0;
    p.frenzy = this.perks.has("death") ? 8 : 6;
    p.reload = 0;
    p.ammo = guns.map((_, i) => this.capacity(i));
    p.hp = Math.min(p.maxHp, p.hp + (this.surge ? 6 : 18));
    if (this.surge) {
      pulseRing(this, p.x, p.z, 10, "fff583");
      discharge(this, [p.x, 1.54, p.z], 9, 10, 138, "ffd24c");
    }
    this.event("rage");
  }

  markSurface(p, ray) {
    // Only keep decals on actual planar surfaces. Collision boxes around
    // curved cars and drums don't represent their visible bodywork.
    const [x, y, z] = p;
    let normal = null;
    if (y < 0.005) normal = [0, 1, 0];
    else
      for (const o of objects) {
        if (Math.abs(x - o.x) > o.w / 2 + 0.01 || Math.abs(z - o.z) > o.d / 2 + 0.01 || y > o.h + 0.01)
          continue;
        if (o.type === "wall" && Math.abs(z - o.z) > o.d / 2 - 0.01 && y > 0.6) {
          normal = [0, 0, Math.sign(z - o.z)];
          p = [x, y, o.z + normal[2] * 0.208];
        } else if (o.type === "crate" || o.type === "freight") {
          if (Math.abs(x - o.l) < 0.01 || Math.abs(x - o.r) < 0.01) normal = [Math.sign(x - o.x), 0, 0];
          else if (Math.abs(z - o.b) < 0.01 || Math.abs(z - o.t) < 0.01) normal = [0, 0, Math.sign(z - o.z)];
          else if (Math.abs(y - o.h) < 0.01) normal = [0, 1, 0];
        }
        break;
      }
    if (!normal || dot(normal, ray) >= 0) return;
    const size = (this.player.gun === 2 ? 0.183 : 0.119) * (0.86 + 0.28 * this.cosmetic());
    const depth = offset(p, normal, y < 0.005 ? 0.028 : 0.004);
    this.marks.push({ pos: depth, normal, size, angle: TAU * this.cosmetic(), t: 14 });
    if (this.marks.length > 92) this.marks.shift();
  }
  // A round can cross several joints. Resolve only its first hit on each enemy.
  // The six physical lamps on the optic report confirmed hits. Hold the
  // last lamp just long enough for the discharge to be visible at full auto.
  get ionCells() {
    if (!this.surge || !this.ionHits) return 0;
    return this.clock - this.lastArc < 0.11 ? 6 : this.ionHits % 6;
  }
  fire() {
    const p = this.player,
      w = guns[p.gun],
      automatic = p.frenzy > 0;
    if (p.cd > 0 || p.reload > 0 || p.equip > 0 || this.mode !== "play" || (p.gun === 3 && p.spool < 0.46))
      return;
    if (!automatic && !p.ammo[p.gun]) {
      this.reload();
      return;
    }
    const f = this.frame(),
      a = f.eye;
    this.resolveShot(p, w, f, a, automatic);
    this.recoil(p, w, f, a, automatic);
  }
  resolveShot(p, w, f, a, automatic) {
    const spread = (w.spread + p.spread + 0.009 * p.walk) * (1 - p.aim * 0.79);
    const tracking = this.target?.ready && this.visibleLock(this.target.e, a);
    let aim = tracking ? tracking.direction : f.z;
    const candidates = [];
    let assist = 0.084;
    for (const e of this.enemies)
      if (!e.dead) {
        const center = point(e.pose.torso, 0, 0.4, 0);
        if (sphereEntry(a, aim, center, 1.34 * e.size + 0.17 * Math.hypot(e.x - p.x, e.z - p.z)) === Infinity)
          continue;
        const balls = targetsOf(e);
        candidates.push({ e, balls });
        if (!this.assist || this.lockMode !== "off") continue;
        for (const b of balls.slice(0, 2)) {
          const dx = sub(b.p, a),
            dir = unit(dx);
          const miss = 1 - dot(dir, f.z),
            bias = Math.sqrt(2 * clamp(miss));
          if (bias < assist && levelDistance(a, dir) >= Math.hypot(...dx) - b.radius) {
            assist = bias;
            aim = unit(offset(f.z, sub(dir, f.z), 0.89));
          }
        }
      }
    const penetrations = w.pierce + (this.perks.has("ap") ? 1 : 0);
    const scale = (this.perks.has("ap") ? 1.25 : 1) * (automatic ? 1.26 : 1);
    const before = this.kills;
    const angle = this.rng() * TAU;
    const radius = tracking ? 0 : Math.sqrt(this.rng()) * spread;
    const ray = unit(offset(offset(aim, f.x, Math.cos(angle) * radius), f.y, Math.sin(angle) * radius));
    let limit = levelDistance(a, ray),
      barrel = null,
      hitHard = true,
      connected = false;
    for (const b of this.barrels)
      if (b.hp > 0) {
        const t = barrelEntry(a, ray, b);
        if (t < limit) {
          barrel = b;
          limit = t;
        }
      }
    // Keep only the nearest joint for each enemy. A lock follows the
    // chosen joint, while closer bodies and physical cover can intercept it.
    const victims = [];
    for (const { e, balls } of candidates) {
      let t = limit,
        joint;
      for (const b of balls) {
        if (e === tracking?.e && b.zone !== tracking.zone) continue;
        const d = sphereEntry(a, ray, b.p, b.radius);
        if (d < t) {
          t = d;
          joint = b;
        }
      }
      if (joint) victims.push({ e, t, zone: joint.zone, side: joint.side, pos: offset(a, ray, t) });
    }
    victims.sort((u, v) => u.t - v.t);
    if (victims.length >= penetrations) {
      victims.length = penetrations;
      limit = victims.at(-1).t;
      barrel = null;
      hitHard = false;
    }
    const end = offset(a, ray, limit);
    if (hitHard && limit < 64) {
      this.spray(end, ray, "hard", 8);
      if (!barrel) this.markSurface(end, ray);
    }
    this.tracers.push({
      a: offset(offset(offset(a, f.x, 0.082 * (1 - p.aim)), f.y, -0.113), f.z, 0.83),
      end,
      ttl: 0.064,
      t: 0.064,
      gun: p.gun,
    });
    // Spend the shot before resolving any kill rewards. Pulse and splash
    // kills use the same refund path even when no round was fired.
    if (!automatic) p.ammo[p.gun]--;
    this.bullets++;
    this.event("shot", p.gun);
    let marker = 0,
      armor = false;
    for (let j = 0; j < victims.length; j++) {
      const info = victims[j],
        e = info.e;
      const factor =
        info.zone === "head" ? 2.55 : info.zone === "body" ? (this.surge && e.plate > 0 ? 1.31 : 1) : 0.79;
      const damage = w.damage * factor * scale * 0.86 ** j;
      if (e.heavy && (info.zone !== "head" || e.plate > 0)) armor = true;
      const dead = this.wound(
        e,
        Math.round(damage),
        info.zone,
        info.pos,
        ray,
        (p.gun === 2 ? 9 : p.gun === 0 ? 4.25 : 3.4) * (info.zone === "head" ? 1.2 : 1),
        info.side,
      );
      marker = Math.max(marker, dead ? (info.zone === "head" ? 4 : 3) : info.zone === "head" ? 2 : 1);
      connected = true;
    }
    if (this.surge && victims.length) {
      const first = victims[0],
        e = first.e;
      if (p.gun === 2 || (this.perks.has("nova") && (this.hits + 1) % 8 === 0)) {
        pulseRing(this, e.x, e.z, 3.9, "ffcb54");
        this.splash(e.x, e.z, 3.9, p.gun === 2 ? 142 : 123);
      }
      if (p.gun === 1 && ++this.ionHits % 6 === 0) {
        this.lastArc = this.clock;
        discharge(this, first.pos, 3, 5, 89, "46e8ff");
      }
    }
    if (barrel?.hp > 0) {
      connected = true;
      this.detonate(barrel);
      marker = Math.max(marker, 1);
    }
    if (connected) {
      this.hits++;
      this.hitTime = marker >= 3 ? 0.201 : 0.144;
      this.hitPulse = marker >= 3 ? 0.18 : 0.103;
      const burst = this.kills - before;
      if (burst > 1) {
        this.lastBurst = burst;
        this.multiTimer = 0.86;
        this.event("multi", burst);
      }
      this.marker = ["", "hit", "crit", "kill", "head"][marker];
      this.event("hit", marker);
      if (armor) this.event("armor");
    } else if (this.rng() > 0.71) this.event("stone");
  }
  recoil(p, w, f, a, automatic) {
    // A deliberate pause resets the climb. The first rounds remain precise.
    p.burst = this.clock - p.lastShot > 0.24 ? 1 : Math.min(p.burst + 1, 11);
    const recoil = w.kick * (p.aim > 0.55 ? 0.62 : 1) * (1 + 0.021 * (p.burst - 1));
    p.kick = Math.min(0.126, p.kick + recoil);
    p.kickX += recoil * ((this.rng() - 0.5) * 0.53 + Math.sin(p.burst * 0.73) * 0.17);
    p.tilt += 0.27 * (this.rng() - 0.5);
    p.spread = Math.min(p.gun === 3 ? 0.032 : 0.023, p.spread + w.bloom);
    p.lastShot = this.clock;
    p.slide = Math.min(1.14, p.slide + 0.49 * w.impulse);
    p.flash = 0.058;
    p.blastAngle = this.cosmetic() * TAU;
    p.cd =
      w.rate /
      (this.perks.has("quick") ? 1.2 : 1) /
      (automatic ? 1.42 : 1) /
      (p.gun === 3 ? 0.5 + 0.5 * p.spool : 1);
    this.shakeAmount = Math.max(this.shakeAmount, (p.aim > 0.4 ? 0.003 : 0.006) * w.impulse);
    const eject = offset(offset(offset(a, f.z, 0.346), f.x, 0.146), f.y, -0.144);
    const vel = offset(offset(f.x, f.y, 1.06), f.z, -0.41).map((n) => n * 2.36);
    this.shells.push({ age: 0, origin: eject, vel, spin: TAU * this.cosmetic() });
  }
  // Bullet impacts briefly unload the front foot. Balance is regained while
  // the gun can keep firing. Repeated hits cannot pin a heavy unit in place.
  impact(e, zone, where, dir, impulse, side, dead, plated = false) {
    const bullet = zone !== "blast" && zone !== "pulse";
    const boss = e.type === 4;
    const full = !e.brace;
    e.strike = side || Math.sign(where[0] - e.x) || 1;
    e.flinch = zone === "head" ? 0.233 : 0.173;
    e.hitZone = zone;
    e.hitForce = clamp(impulse / 7, 0.54, 1.67) * (plated ? 0.65 : 1);
    e.hitSide = dot(rightOf(e.yaw), dir);
    e.hitFront = dot(forward(e.yaw, 0), dir);
    e.hitJoint = side;
    if (!bullet) {
      const force = impulse * (dead ? 1.41 : boss ? 0.025 : e.heavy ? 0.22 : 0.72);
      e.vx += dir[0] * force;
      e.vz += dir[2] * force;
      return;
    }
    // Keep the impulse in the shot direction even when striking a shoulder
    // from the side. Movement and wall collision stay in the fixed-step loop.
    const mass = boss ? 0.095 : e.heavy ? 0.48 : 1;
    const push = guns[this.player.gun].push;
    const scale = dead ? 1.53 : (full ? 1 : 0.29) * (plated ? 0.84 : 1);
    const speed = push * mass * scale * (zone === "head" ? 1.13 : 1);
    const vx = e.vx + dir[0] * speed,
      vz = e.vz + dir[2] * speed;
    const limit = mass * (dead ? 19 : 10.8);
    const k = Math.min(1, limit / (Math.hypot(vx, vz) || 1));
    e.vx = vx * k;
    e.vz = vz * k;
    if (full && !boss && !dead) {
      e.brace = 0.4;
      e.reel = e.heavy ? 0.112 : 0.165;
      e.route = 0;
    }
    if (dead) e.lift = mass * Math.min(0.17, 0.009 * speed);
  }
  wound(e, amount, zone, where, dir, impulse, side = 0) {
    if (e.dead) return false;
    let cracked = false;
    if (e.plate > 0 && zone === "blast") amount = Math.ceil(amount * 0.47);
    if (e.plate > 0 && zone === "head") {
      const piercing = (this.perks.has("breach") ? 2 : 1) * (this.player.gun === 0 ? 1.2 : 1);
      const absorbed = Math.min(amount, Math.ceil(e.plate / piercing));
      e.plate = Math.max(0, e.plate - Math.round(absorbed * piercing));
      amount -= absorbed;
      if (!e.plate) {
        cracked = true;
        this.shatters++;
        this.breakTime = 0.64;
        this.spray(where, dir, "hard", 22);
        this.event("breakPlate");
        pulseRing(this, e.x, e.z, 1.8, "ffe79a");
      }
      if (!amount) {
        this.impact(e, zone, where, dir, impulse, side, false, true);
        e.glow = 0.082;
        this.spray(where, dir, "hard", 8);
        if (this.numbers.length < 32)
          this.numbers.push({ p: [...where], amount: absorbed, plate: true, age: 0, bias: 0 });
        if (cracked && this.perks.has("breach")) this.splash(e.x, e.z, 3.6, 135);
        return !!e.dead;
      }
    }
    e.hp -= amount;
    const dead = e.hp <= 0,
      crit = zone === "head";
    this.impact(e, zone, where, dir, impulse, side, dead);
    e.glow = 0.09;
    e.slowed = zone === "leg" ? 1.48 : Math.max(e.slowed, 0.145);
    if (dead || e.frozen || (!e.heavy && impulse >= 7)) releaseAttack(e);
    const reaction = zone === "pulse" ? "ice" : e.heavy && !crit && zone !== "blast" ? "hard" : "flesh";
    this.spray(where, dir, reaction, crit ? 22 : dead ? 15 : 8);
    if (zone !== "pulse" && zone !== "blast") {
      const life = crit ? 0.181 : dead ? 0.149 : 0.112;
      this.impacts.push({
        pos: offset(where, dir, -0.074),
        t: life,
        life,
        crit,
        dead,
        metal: reaction === "hard",
        spin: this.cosmetic() * TAU,
        alien: e.type === 5,
      });
      if (this.impacts.length > 30) this.impacts.shift();
    }
    if (this.numbers.length < 32)
      this.numbers.push({ p: [...where], amount, crit, dead, age: 0, bias: this.cosmetic() - 0.5 });
    if (!dead) {
      if (cracked && this.perks.has("breach")) this.splash(e.x, e.z, 3.6, 135);
      return !!e.dead;
    }
    e.hp = 0;
    e.dead = 0.001;
    e.wind = 0;
    e.frozen = 0;
    this.pools.push({ x: e.x + dir[0] * 0.73, z: e.z + dir[2] * 0.73, angle: this.cosmetic() * TAU, t: 10 });
    if (this.pools.length > 27) this.pools.shift();
    this.creditKill(crit);
    this.remaining--;
    this.combo = this.chain > 0 ? this.combo + 1 : 1;
    this.chain = 2.63;
    this.bestChain = Math.max(this.bestChain, this.combo);
    this.lastHead = crit;
    this.lastBonus = Math.round(
      types[e.type].reward * (crit ? 1.6 : 1) * Math.min(3, 1 + 0.1 * (this.combo - 1)),
    );
    this.score += this.lastBonus;
    this.streakTime = 0.88;
    if (crit) this.critical = 0.39;
    if (crit || e.type === 4 || zone === "body")
      this.freeze = Math.max(this.freeze, e.type === 4 ? 0.19 : crit ? 0.056 : 0.024);
    const p = this.player;
    if (!p.frenzy)
      p.charge = Math.min(
        100,
        p.charge + (this.surge ? (crit ? 6 : 4) : crit ? 13 : 8) * (this.perks.has("death") ? 1.6 : 1),
      );
    if (this.perks.has("leech") && (!this.surge || this.kills % 4 === 0))
      p.hp = Math.min(p.maxHp, p.hp + (this.surge ? 1 : 3));
    if (this.perks.has("cap")) p.ammo[p.gun] = Math.min(p.ammo[p.gun] + 1, this.capacity());
    if (this.kills % (this.surge ? 26 : 9) === 0 || e.type === 4)
      this.pickups.push({ x: e.x, z: e.z, t: 18 });
    if (this.combo % 5 === 0) this.event("chain", this.combo);
    if (cracked && this.perks.has("breach")) this.splash(e.x, e.z, 3.6, 135);
    if (crit && this.perks.has("arc") && this.heads % 4 === 0) discharge(this, where, 4, 5, 83, "4cdeff");
    if (crit && this.perks.has("shards")) {
      this.spray(where, dir, "blast", 15);
      this.splash(e.x, e.z, 3, this.surge ? 69 : 78);
    }
    if (e.type === 4) this.event("boom");
    return true;
  }
  creditKill(crit) {
    this.kills++;
    if (crit) this.heads++;
  }
  splash(x, z, r, power) {
    for (const e of this.enemies)
      if (!e.dead) {
        const dx = e.x - x,
          dz = e.z - z,
          d = Math.hypot(dx, dz);
        if (d < r)
          this.wound(
            e,
            Math.round(power * (1 - (0.57 * d) / r)),
            "blast",
            point(e.pose.torso, 0, 0.28, 0),
            unit([dx, 0.1, dz]),
            13,
          );
      }
  }
  detonate(b) {
    b.hp = 0;
    this.splash(b.x, b.z, 6.4, 320);
    this.spray([b.x, 0.85, b.z], [0, 1, 0], "blast", 54);
    this.particles.push({
      kind: "fireball",
      pos: [b.x, 1.16, b.z],
      vel: [0, 1, 0],
      size: 6.7,
      life: 0.44,
      t: 0.44,
    });
    this.shakeAmount = Math.max(this.shakeAmount, 0.031);
    this.freeze = Math.max(this.freeze, 0.063);
    this.event("boom");
  }
  spray(point, v, kind, count) {
    const rand = this.cosmetic;
    const hard = kind === "hard",
      large = kind === "blast";
    for (let i = 0; i < count && this.particles.length < 460; i++) {
      const ttl = (large ? 0.62 : 0.21) * (0.6 + rand());
      const speed = (large ? 11 : hard ? 7 : 3.5) * (0.3 + rand());
      const pos = offset(point, v, -0.049);
      const vel = [
        (rand() - 0.5) * speed - v[0],
        (rand() - 0.3) * speed + (large ? 2.6 : 0),
        (rand() - 0.5) * speed - v[2],
      ];
      const size = (large ? 0.082 : hard ? 0.031 : 0.052) * (0.42 + rand());
      this.particles.push({ kind, pos, vel, size, t: ttl, life: ttl });
    }
    if (this.particles.length < 465)
      this.particles.push({
        kind: large ? "dust" : hard ? "powder" : kind === "ice" ? "frost" : "red",
        pos: offset(point, v, -0.15),
        vel: [0, 0.98, 0],
        size: large ? 4.1 : hard ? 0.52 : 0.77,
        life: large ? 1.24 : 0.27,
        t: large ? 1.24 : 0.27,
      });
  }
  nearestPlayer(x, z, injured = false) {
    return this.player;
  }
  resolveStrike(hit) {
    const p = this.player;
    if ((hit.x - p.x) ** 2 + (hit.z - p.z) ** 2 < hit.r ** 2 && !p.dash) {
      // Consecutive missed warnings reward breaking out of a stationary lock.
      this.damage(hit.damage + Math.min(12, 6 * this.strain++), hit.x, hit.z);
    } else {
      this.evades++;
      this.strain = 0;
      this.score += 350;
      p.charge = Math.min(100, p.charge + 25);
    }
  }
  damage(amount, x, z) {
    const p = this.player;
    if (p.invul > 0 || p.hp <= 0) return;
    p.hp = Math.max(0, p.hp - amount);
    p.hurt = 0.46;
    p.invul = 0.43;
    p.hurtAngle = Math.atan2(x - p.x, z - p.z);
    this.shakeAmount = Math.max(this.shakeAmount, 0.019);
    this.event("hurt");
    if (p.hp === 0) this.finish(false);
  }
  finish(win) {
    if (this.mode !== "play") return;
    this.mode = win ? "won" : "dead";
    this.input = freshInput();
    this.target = null;
    this.event(this.mode);
  }
  movePlayer(dt) {
    const p = this.player,
      u = this.input;
    const previous = p.reload;
    for (const t of ["cd", "pulseCd", "dodgeCd", "equip", "invul", "hurt", "frenzy", "reload", "flash"])
      p[t] = Math.max(0, p[t] - dt);
    for (const [key, speed] of [
      ["spread", 4],
      ["sway", 13],
      ["kick", 12.7],
      ["kickX", 13],
      ["slide", 17.6],
    ])
      p[key] *= Math.exp(-speed * dt);
    this.shakeAmount *= Math.exp(-22 * dt);
    const dir = Math.max(1, Math.hypot(u.x, u.z));
    p.aim = damp(p.aim, u.ads && !p.reload && !p.equip && !p.dash ? 1 : 0, 17, dt);
    const move = clamp(Math.hypot(u.x, u.z));
    const startX = p.x, startZ = p.z;
    p.sideStep = damp(p.sideStep || 0, u.x / dir, 12, dt);
    p.forwardStep = damp(p.forwardStep || 0, u.z / dir, 12, dt);
    p.tilt = damp(p.tilt, -u.x * 0.72, 12, dt);
    const speed = (u.sprint && !u.ads && !u.fire ? 7.5 : 5.3) * (1 - p.aim * 0.39);
    const dodge = Math.min(dt, p.dash),
      remain = dt - dodge,
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    p.x += p.dx * dodge * 22.8 + ((u.x * c + u.z * s) * speed * remain) / dir;
    p.z += p.dz * dodge * 22.8 + ((u.z * c - u.x * s) * speed * remain) / dir;
    p.dash -= dodge;
    resolveWalls(p, 0.326);
    const travel = Math.min(speed * move * remain, Math.hypot(p.x - startX, p.z - startZ));
    p.bob += travel * TAU / fieldStride.length;
    p.walk = damp(p.walk, dt > 0 ? travel / (speed * dt) : 0, 12, dt);
    if (previous > 0) {
      if (previous > p.loadTime * 0.43 && p.reload <= p.loadTime * 0.43) this.event("insert");
      if (previous > 0.21 && p.reload <= 0.21) this.event("bolt");
      if (!p.reload) p.ammo[p.gun] = this.capacity();
    }
    if (p.gun === 3) {
      const trigger =
        (u.fire || u.pull || u.ads || (this.autoFire && this.remaining > 0)) &&
        !p.equip &&
        !p.reload &&
        !p.inspect;
      if (trigger && !p.spool) this.event("spin");
      p.spool = clamp(p.spool + dt * (trigger ? 2.43 : -1.97));
      p.rotor = (p.rotor + p.spool * dt * 28) % TAU;
    }
    if (u.fire || u.pull || u.ads || p.dash) p.inspect = 0;
    p.inspect = Math.max(0, p.inspect - dt);
    if (p.inspect > 0) {
      this.target = null;
      return;
    }
    const acquired = this.track(dt);
    if (
      (p.gun !== 3 || p.spool >= 0.46) &&
      (((u.fire || u.pull) && (!this.target || acquired)) || (this.autoFire && acquired))
    ) {
      this.fire();
      if (!p.equip) u.pull = false;
    }
    if (this.target?.e.dead) this.target = null;
    if (p.ammo[p.gun] <= 0 && !p.cd) this.reload();
  }
  moveEnemy(e, p, dt) {
    const kind = types[e.type],
      boss = e.type === 4;
    if (e.dead) e.dead += dt;
    if(e.unwind > 0){
      e.unwind = Math.max(0, e.unwind - dt / (e.heavy ? 0.27 : 0.197));
      if(!e.unwind) e.fromBack=e.fromStrike=e.fromFollow=e.fromCrouch=0;
    }
    if (e.air && !e.lunge) e.air = Math.max(0, e.air - dt * 7);
    for (const name of ["flinch", "glow", "swipe", "slowed", "frozen", "wait", "voice", "reel", "brace"])
      e[name] = Math.max(e[name] - dt, 0);
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    const drag = Math.exp(-(e.dead ? 7.8 : 12) * dt);
    e.vx *= drag;
    e.vz *= drag;
    if (e.dead || e.frozen > 0) {
      resolveWalls(e, e.radius);
      return;
    }
    const dx = p.x - e.x,
      dz = p.z - e.z,
      d = Math.max(0.01, Math.hypot(dx, dz));
    const face = Math.atan2(-dx, -dz),
      range = boss ? 3.49 : e.type === 3 ? 13 : 1.16 * e.size;
    const blocked =
      d < range + 0.42 && objects.some((o) => blockDistance([e.x, 0.8, e.z], [dx, 0, dz], o, 0.01) < 1);
    const targetInRange = d < range && !blocked;
    if (e.type === 5) {
      // Fix the pounce direction at the start of the warning. A sideways
      // step evades it, cover blocks it and a heavy hit interrupts it.
      e.leapCd = Math.max(0, e.leapCd - dt);
      if (e.prime > 0) {
        e.prime = Math.max(0, e.prime - dt);
        e.gait = damp(e.gait, 0, 16, dt);
        if (!e.prime) e.lunge = 0.39;
        resolveWalls(e, e.radius);
        return;
      }
      if (e.lunge > 0) {
        e.lunge = Math.max(0, e.lunge - dt);
        const stride = Math.min(d - 0.683, dt * 12.8);
        e.x += e.leapX * stride;
        e.z += e.leapZ * stride;
        resolveWalls(e, e.radius);
        if (d < 1.07 && !blocked) {
          e.lunge = 0;
          e.swipe = 0.319;
          e.wait = 0.79;
          this.damage(kind.damage, e.x, e.z);
        }
        // The warning locks the trajectory. A close target shortens the
        // visible arc without changing travel time, reach or damage.
        e.air =
          smoothMotion((0.39 - e.lunge) / 0.126) *
          smoothMotion(e.lunge / 0.16) *
          smoothMotion((d - 1.07) / 1.73);
        // Reach forward on the way down, before contact starts recovery.
        e.dive = e.lunge && !blocked ? clamp((2.91 - d) / 1.84) : 0;
        if (!e.lunge) e.route = 0;
        return;
      }
      if (
        !e.leapCd &&
        !e.wind &&
        !e.wait &&
        d > 2.85 &&
        d < 5.34 &&
        !objects.some((o) => blockDistance([e.x, 0.91, e.z], [dx, 0, dz], o, e.radius) < 1)
      ) {
        e.prime = 0.47;
        e.leapCd = 4.6;
        e.leapX = dx / d;
        e.leapZ = dz / d;
        e.yaw = face;
        this.event("hunt");
        return;
      }
    }
    if (e.voice === 0 && d < 6) {
      e.voice = 3.8 + this.cosmetic() * 3;
      this.event("snarl", clamp(Math.sin(face + PI - p.yaw), -1, 1));
    }
    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - dt);
      if (e.wind === 0) {
        e.swipe = 0.319;
        e.wait = boss ? 1.25 : e.type === 3 ? 2.73 : 0.77;
        if (e.type === 3) {
          const pos = point(e.pose.torso, 0, 0.52, -0.21);
          const dir = unit([dx, 1.4 - pos[1], dz]);
          this.shots.push({ pos, vel: dir.map((n) => n * 6.67), t: 3.5 });
          this.event("spit");
        } else {
          const reach = boss ? 4.76 : range + 0.316;
          if (d < reach && !objects.some((o) => blockDistance([e.x, 0.8, e.z], [dx, 0, dz], o) < 1))
            this.damage(kind.damage, e.x, e.z);
          if (boss) {
            this.shakeAmount = Math.max(0.022, this.shakeAmount);
            this.event("boom");
            this.spray([e.x, 0.27, e.z], [0, 1, 0], "blast", 22);
          }
        }
      }
    } else if (targetInRange && e.wait === 0) {
      e.wind = kind.wind;
    }
    const walk = !e.wind && (!targetInRange || d > range * 0.82);
    const startX = e.x,
      startZ = e.z;
    let distance = 0;
    if (walk) {
      e.route -= dt;
      if (e.route <= 0) {
        const way = this.routes.toward(e, p);
        e.px = e.x + way[0];
        e.pz = e.z + way[1];
        e.route = 0.103 + (0.06 * (e.id % 4)) / 3;
      }
      const heading = Math.atan2(e.px - e.x, e.pz - e.z);
      const rage = boss && e.hp < e.max * 0.46 ? 1.54 : 1;
      const stride = 1 - clamp(e.reel / 0.087);
      const speed = e.speed * (e.slowed ? 0.52 : 1) * rage * stride;
      e.x += Math.sin(heading) * speed * dt;
      e.z += Math.cos(heading) * speed * dt;
      distance = speed * dt;
      const turn = deltaAngle(heading + PI, e.yaw);
      e.bank = damp(e.bank, clamp(turn, -1, 1), 8, dt);
      e.yaw += turn * clamp(dt * 10);
    } else {
      e.bank = damp(e.bank, 0, 8, dt);
      e.yaw += deltaAngle(face, e.yaw) * clamp(dt * 13);
    }
    const safe = 0.394 + e.radius;
    if (d < safe) {
      e.x -= (dx * (safe - d)) / d;
      e.z -= (dz * (safe - d)) / d;
    }
    resolveWalls(e, e.radius);
    // Drive footsteps from resolved travel, not velocity commands, gun
    // knockback or the push that separates a tightly packed crowd.
    const moved = Math.min(distance, Math.hypot(e.x - startX, e.z - startZ));
    e.gait = damp(e.gait, distance ? moved / distance : 0, 13, dt);
    e.step += (moved * TAU) / (e.size * strides[e.type].length) + (1 - e.gait) * dt * 2.16;
  }
  feedWave(reserve = 0) {
    if (this.surge) feedSurge(this, reserve);
    else if (this.spawnIn <= 0 && this.queued > 0) {
      const count = Math.min(this.queued, 3 + Math.floor(this.wave * 0.81));
      for (let i = 0; i < count; i++) this.spawnNext(this.wave === 1);
      this.spawnIn = Math.max(0.94, 2.06 - this.wave * 0.133);
    }
  }
  updateEnemies(dt) {
    const p = this.player;
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pathTimer = 0.29;
      this.routes.fill(p.x, p.z);
    }
    this.spawnIn -= dt;
    this.feedWave();
    for (const e of this.enemies) this.moveEnemy(e, p, dt);
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (!a.dead)
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          if (b.dead) continue;
          const r = a.radius + b.radius,
            dx = a.x - b.x,
            dz = a.z - b.z;
          const v = dx * dx + dz * dz;
          if (v >= r * r) continue;
          const d = Math.sqrt(v) || 0.001,
            over = ((r - d) * 0.46) / d;
          const x = v === 0 ? 0.07 : dx * over,
            z = dz * over;
          a.x += x;
          a.z += z;
          b.x -= x;
          b.z -= z;
        }
      resolveWalls(a, a.radius);
      if (!this.surge || !a.pose || a.flinch > 0 || (a.id + this.frameTick) % 2 === 0) a.pose = poseOf(a);
    }
    this.frameTick++;
    this.enemies = this.enemies.filter((e) => e.dead < (this.surge ? 1.09 : 2.36));
    for (const b of this.shots) {
      const d = offset(b.pos, b.vel, dt);
      const target = this.nearestPlayer(d[0], d[2]);
      if (objects.some((o) => blockDistance(b.pos, b.vel, o) < dt) || d[1] < 0) b.t = 0;
      else if (target && Math.hypot(d[0] - target.x, d[2] - target.z) < 0.44) {
        this.damage(types[3].damage, d[0], d[2]);
        b.t = 0;
      }
      b.pos = d;
      b.t -= dt;
    }
    this.shots = this.shots.filter((b) => b.t > 0);
  }
  updateEffects(dt) {
    for (const shell of this.shells) shell.age += dt;
    this.shells = this.shells.filter((s) => s.age < 0.46);
    for (const items of [this.marks, this.impacts, this.rings, this.arcs]) {
      for (let i = items.length - 1; i >= 0; i--) if ((items[i].t -= dt) <= 0) items.splice(i, 1);
    }
    for (const t of this.tracers) t.t -= dt;
    this.tracers = this.tracers.filter((s) => s.t > 0);
    for (const n of this.numbers) n.age += dt;
    this.numbers = this.numbers.filter((n) => n.age < 0.64);
    for (const s of this.particles) {
      s.t -= dt;
      if (["hard", "blast", "ice", "flesh"].includes(s.kind)) s.vel[1] -= 10.83 * dt;
      for (let j = 0; j < 3; j++) s.pos[j] += s.vel[j] * dt;
    }
    this.particles = this.particles.filter((b) => b.t > 0 && b.pos[1] > -0.1);
    for (const t of this.pools) t.t -= dt;
    this.pools = this.pools.filter((s) => s.t > 0);
    this.collectHealth(dt);
  }
  collectHealth(dt) {
    for (const d of this.pickups) {
      d.t -= dt;
      const p = this.nearestPlayer(d.x, d.z, true);
      if (!p) continue;
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist < 3.6 && p.hp < p.maxHp && p.hp > 0) {
        d.x = damp(d.x, p.x, 6, dt);
        d.z = damp(d.z, p.z, 6, dt);
        if (dist < 0.77) {
          p.hp = Math.min(p.maxHp, p.hp + 22);
          d.t = 0;
          this.rewardTimer = 0.83;
          this.event("heal");
        }
      }
    }
    this.pickups = this.pickups.filter((b) => b.t > 0);
  }
  step(dt) {
    if (this.mode !== "play") return;
    this.clock += dt;
    this.time += dt;
    for (const name of [
      "intro",
      "freeze",
      "hitTime",
      "multiTimer",
      "hitPulse",
      "critical",
      "streakTime",
      "shockwave",
      "chain",
      "rewardTimer",
      "breakTime",
    ])
      this[name] = Math.max(0, this[name] - dt);
    if (this.chain === 0) this.combo = 0;
    this.movePlayer(dt);
    // A kill impulse slows enemies briefly, without delaying aiming or controls.
    if (this.surge) updateSurge(this, dt);
    else if (this.teamSize && this.boss?.hp > 0) updateStrike(this, dt);
    if (this.mode !== "play") return;
    this.updateEnemies(
      dt *
        (this.surge
          ? this.freeze > 0
            ? 0.63
            : this.player.frenzy
              ? 0.88
              : 1
          : this.freeze > 0
            ? 0.13
            : this.player.frenzy
              ? 0.69
              : 1),
    );
    this.updateEffects(dt);
    if (this.mode !== "play" || this.remaining > 0) return;
    if (this.clearTime < 0) this.clearTime = 1.15;
    this.clearTime -= dt;
    if (this.clearTime <= 0) {
      if (this.wave === this.waveLimit && !this.endless) {
        this.finish(true);
        return;
      }
      this.offerSupply();
    }
  }
  offerSupply() {
    const bag = (this.surge ? upgrades.concat(surgeCards) : upgrades)
      .filter((k) => !this.perks.has(k.id) || k.id === "repair")
      .map((k) => (k.id === "leech" && this.surge ? { ...k, desc: "每击杀 4 名感染者，回复 1 点生命。" } : k));
    this.options = [];
    for (let i = 0; i < 3 && bag.length; i++)
      this.options.push(bag.splice(Math.floor(this.rng() * bag.length), 1)[0]);
    this.mode = "upgrade";
    this.input = freshInput();
    this.target = null;
    this.event("upgrade");
  }
}
