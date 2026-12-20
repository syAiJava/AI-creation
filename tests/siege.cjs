// Exercise the shipped simulation at the same 120 Hz as the browser, including
// full waves. The aim driver below only sets controls, never kills a target.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
for (const file of ["geometry", "level", "skeleton", "weapons", "combat"]) {
  const name = path.join(__dirname, "../siege/", file + ".js");
  vm.runInThisContext(fs.readFileSync(name, "utf8"), { filename: name });
}
function tick(g, ticks) {
  for (let i = 0; i < ticks; i++) g.step(1 / 120);
}
function scenario(id = 0) {
  const g = new Outbreak(() => {}, 47);
  g.start(id);
  g.enemies.length = 0;
  g.queued = 0;
  g.remaining = 0;
  g.spawnIn = 1000;
  g.player.equip = 0;
  const add = (type, x, z) => {
    g.queued++;
    g.remaining++;
    return g.spawn(type, x, z);
  };
  return { g, p: g.player, add };
}
function target(g, e, head = true) {
  const a = g.frame().eye;
  const v = sub(head ? point(e.pose.head, 0, 0.02, -0.014) : point(e.pose.torso, 0, 0.36, 0), a);
  g.player.yaw = Math.atan2(v[0], v[2]);
  g.player.pitch = Math.atan2(v[1], Math.hypot(v[0], v[2]));
}
{
  const { g, p, add } = scenario();
  const e = add(0, 0, -5.7);
  target(g, e);
  g.fire();
  g.fire();
  assert.equal(g.bullets, 1);
  assert.equal(p.ammo[0], 35);
  assert.equal(g.kills, 1);
  assert.equal(g.heads, 1);
  assert.equal(g.marker, "head");
  assert(g.particles.length > 0 && g.shells.length && p.kick > 0 && p.flash > 0 && g.freeze > 0);
  const z = e.z;
  tick(g, 61);
  assert(e.z > z && e.dead > 0.1 && p.kick < 0.001 && !p.flash);
  assert(!g.shells.length && !g.tracers.length);
  console.log("PASS skull hit, impulse, recoil recovery, fire delay, timed particles");
}
{
  const { g, p, add } = scenario(1);
  const e = add(4, 0, -8.3);
  target(g, e, false);
  g.fire();
  assert(e.hp < e.max && e.hp > 0 && g.hits === 1);
  assert.equal(g.numbers.length, 1);
  assert(e.vz > 0 && e.flinch > 0);
  g.swap(0);
  assert.equal(p.gun, 0);
  g.reload();
  assert(!p.reload);
  tick(g, 33);
  g.fire();
  g.reload();
  assert(p.reload > 0);
  g.swap(2);
  assert(!p.reload);
  assert.equal(p.ammo[0], 35);
  g.swap(0);
  tick(g, 35);
  g.reload();
  tick(g, 210);
  assert.equal(p.ammo[0], 36);
  console.log("PASS shotgun pellet grouping, stagger, interrupt reload, retained magazines");
}
{
  const { g, add, p } = scenario(2);
  const victims = [-6, -4, -2, 0].map((z) => add(0, 0, z));
  p.pitch = -0.026;
  g.fire();
  assert(victims.every((e) => e.dead > 0));
  assert.equal(g.bestChain, 4);
  const blocked = scenario(2);
  blocked.p.x = -14.8;
  blocked.p.z = -18;
  const enemy = blocked.add(0, -14.8, -5);
  target(blocked.g, enemy);
  blocked.g.fire();
  assert.equal(enemy.hp, enemy.max);
  for (let i = 0; i < 14; i++) {
    blocked.g.input.z = 1;
    tick(blocked.g, 10);
  }
  assert(blocked.p.z <= -15.05);
  assert(levelDistance([5.6, 1.5, -10], [0, 0, 1]) > 7);
  assert(levelDistance([5.6, 0.75, -10], [0, 0, 1]) < 7);
  console.log("PASS heavy piercing and streak, obstacles stop players and bullets, low cover");
}
{
  const { g, p, add } = scenario();
  const e = add(2, 0, -7);
  g.pulse();
  const hp = e.hp;
  g.pulse();
  assert(hp < e.max && hp === e.hp && e.frozen > 0);
  assert.equal(p.x, 0);
  assert.equal(p.z, -12);
  tick(g, 30);
  assert.equal(p.z, -12);
  g.input.x = 1;
  g.dash();
  tick(g, 14);
  assert(p.x > 2 && p.dodgeCd > 0);
  const energy = (p.charge = 100);
  g.rage();
  assert(!p.charge && p.frenzy && energy === 100);
  g.input.fire = true;
  tick(g, 72);
  assert.equal(p.ammo[0], 36);
  console.log("PASS pulse stays put, cooldown, directional dash and charged overdrive");
}
{
  const { g, p, add } = scenario();
  const tank = g.barrels[0],
    e = add(0, tank.x + 0.9, tank.z + 0.6);
  const m = sub([tank.x, 0.68, tank.z], g.frame().eye);
  p.pitch = Math.atan2(m[1], Math.hypot(m[0], m[2]));
  p.yaw = Math.atan2(m[0], m[2]);
  g.fire();
  assert(!tank.hp && e.dead > 0);
  const lose = new Outbreak();
  lose.start();
  tick(lose, 120 * 48);
  assert.equal(lose.mode, "dead");
  lose.start();
  assert.equal(lose.player.hp, 100);
  assert.equal(lose.kills, 0);
  console.log("PASS environmental explosion and defeat/restart");
}
// All kills can restore one round with the expanded magazine. A pulse
// does not consume a round and must never put a full magazine over capacity.
for (let weapon = 0; weapon < guns.length; weapon++) {
  const { g, p, add } = scenario(weapon);
  g.perks.add("cap");
  g.perks.add("pulse");
  const full = g.capacity();
  p.ammo[weapon] = full;
  add(0, 0, -8);
  add(0, 1, -8);
  g.pulse();
  assert.equal(g.kills, 2);
  assert.equal(p.ammo[weapon], full);
  const e = add(0, 0, -7);
  target(g, e);
  g.fire();
  assert.equal(g.kills, 3);
  assert.equal(p.ammo[weapon], full);
  tick(g, 80);
  p.pitch = 0.9;
  g.fire();
  assert.equal(p.ammo[weapon], full - 1);
  p.pulseCd = 0;
  add(0, 0, -9);
  g.pulse();
  assert.equal(p.ammo[weapon], full);
  console.log("PASS", guns[weapon].model, "magazine limit on pulse, hit refund and miss");
}
function run(seed, weapon, endless) {
  const g = new Outbreak(() => {}, seed);
  g.start(weapon, endless);
  const p = g.player;
  for (let i = 0; i < 120 * 195; i++) {
    if (g.mode === "upgrade") {
      assert.equal(g.remaining, 0);
      assert.equal(
        g.kills,
        waveTotals.slice(0, g.wave).reduce((a, b) => a + b, 0),
      );
      const chosen = g.options.findIndex((v) => v.id === "leech" || v.id === "ap");
      g.choose(Math.max(0, chosen));
    }
    if (g.mode !== "play" || g.wave === 6) break;
    if (i % 7 === 0) {
      const v = g.frame();
      let best = Infinity,
        preferred = null;
      for (const e of g.enemies)
        if (!e.dead) {
          const r = sub(point(e.pose.head, 0, 0.03, 0), v.eye),
            d = Math.hypot(...r);
          const score =
            d + 0.78 * Math.abs(deltaAngle(Math.atan2(r[0], r[2]), p.yaw)) - (e.type === 3 ? 2 : 0);
          if (score < best && levelDistance(v.eye, unit(r)) > d - 0.14) {
            preferred = r;
            best = score;
          }
        }
      if (preferred) {
        const [x, y, z] = preferred;
        g.look(deltaAngle(Math.atan2(x, z), p.yaw), Math.atan2(y, Math.hypot(x, z)) - v.pitch);
        g.input.fire = true;
        if (best < 3) g.pulse();
      } else g.input.fire = false;
      if (p.charge >= 100) g.rage();
    }
    g.step(1 / 120);
  }
  assert.equal(g.kills, 181);
  assert(g.heads > 30 && g.score > 15000 && g.hits <= g.bullets);
  assert.equal(g.mode, endless ? "play" : "won");
  assert.equal(g.wave, endless ? 6 : 5);
  console.log(
    "PASS",
    guns[weapon].model,
    g.kills,
    "kills,",
    g.heads,
    "headshots,",
    Math.ceil(g.clock),
    "seconds,",
    endless ? "wave 6" : "boss defeated",
  );
}
run(9, 0, false);
run(13, 1, false);
run(922, 2, true);
// Built-in, single-player locks track a pose only while the trigger or ADS
// is held, unless the user selects automatic fire. They never teleport.
for (const mode of ["head", "body"]) {
  const { g, p, add } = scenario();
  const e = add(5, 2.45, -5);
  g.assist = true;
  g.setLock(mode);
  tick(g, 12);
  assert.equal(g.target, null);
  assert.equal(p.yaw, 0);
  g.input.ads = true;
  tick(g, 21);
  assert(g.target?.e === e && g.target.ready && g.target.zone === mode);
  assert.equal(g.bullets, 0);
  g.input.ads = false;
  tick(g, 1);
  assert(!g.target);
  const old = p.yaw;
  g.look(-0.47, 0);
  tick(g, 3);
  assert(Math.abs(p.yaw - old) > 0.1);
  g.input.pull = true;
  tick(g, 11);
  assert.equal(g.bullets, 1);
  assert.equal(g.hits, 1);
  assert.equal(e.hitZone, mode);
  assert.equal(g.heads, mode === "head" ? 1 : 0);
  assert.equal(p.x, 0);
  assert.equal(p.z, -12);
  assert(g.impacts.length);
  g.setLock("off");
  assert(!g.target && !g.autoFire && g.assisted);
  g.start();
  assert(!g.assisted && !g.impacts.length && !g.marks.length);
  console.log("PASS", mode, "ADS tracking, release and click with no displacement");
}
{
  const { g, p, add } = scenario(2);
  p.x = -14.8;
  p.z = -18;
  const e = add(5, -14.8, -6);
  g.setLock("head", true);
  tick(g, 20);
  assert.equal(g.bullets, 0);
  assert.equal(g.target, null);
  assert.equal(e.hp, e.max);
  g.shoulder = true;
  p.yaw = PI;
  p.z = -15.46;
  assert(!g.camera().third, "near-wall camera must not clip the freight container");
  p.z = -16.54;
  const camera = g.camera();
  assert(camera.third && camera.eye[2] < -15.05 && camera.boom < 1.42);
  g.setLock("off");
  p.yaw = 0;
  g.fire();
  assert.equal(e.hp, e.max);
  assert.equal(g.marks.length, 1);
  console.log("PASS freight blocks full-auto, camera and bullets with an impact decal");
}
{
  const { g, p, add } = scenario();
  const e = add(5, 0, -7.26);
  e.prime = 0.13;
  e.pose = poseOf(e);
  g.barrels = [{ x: 0, z: -8.05, hp: 35 }];
  assert.equal(barrelEntry([0, 1.23, -10], [0, 0, 1], g.barrels[0]), Infinity);
  assert(barrelEntry([0, 1.19, -10], [0, 0, 1], g.barrels[0]) < 2);
  g.setLock("body", true);
  tick(g, 6);
  assert(!g.target && !g.bullets && g.barrels[0].hp === 35);
  g.setLock("head", true);
  tick(g, 12);
  assert(e.dead && g.heads === 1 && g.barrels[0].hp === 35);
  const t = add(5, 0, -18);
  tick(g, 45);
  assert(t.dead && g.heads === 2);
  const count = g.bullets;
  tick(g, 40);
  assert.equal(g.bullets, count);
  assert.equal(p.z, -12);
  console.log("PASS visible head over explosive cover, automatic turn and stop when clear");
}
{
  const { g, p, add } = scenario();
  const h = add(5, 0, -7.13);
  h.leapCd = h.wait = p.invul = 0;
  tick(g, 1);
  assert(h.prime > 0);
  const start = h.z;
  tick(g, 53);
  assert(h.prime > 0 && Math.abs(h.z - start) < 0.01);
  tick(g, 13);
  assert(h.lunge > 0 && h.z < start && h.z > start - 1.5);
  g.pulse();
  assert(!h.lunge && !h.prime && h.frozen > 0);
  const side = scenario(),
    a = side.add(5, 0, -7.1);
  a.leapCd = a.wait = side.p.invul = 0;
  tick(side.g, 3);
  side.g.input.x = 1;
  side.g.dash();
  tick(side.g, 120);
  assert.equal(side.p.hp, 100);
  assert(Math.abs(a.x) < 1.2, "pounce should commit to its original direction");
  console.log("PASS hunter windup, swept movement, pulse interruption and sidestep");
}
{
  const { g, p, add } = scenario(2);
  add(0, 0, -8);
  add(0, 0, -5);
  add(0, 0, -3);
  g.setLock("head", true);
  tick(g, 12);
  assert(g.lastBurst >= 2 && g.multiTimer > 0);
  assert(g.shells.length && g.impacts.length >= 2);
  p.reload = 0;
  g.inspect();
  tick(g, 1);
  assert(p.inspect > 0);
  g.input.fire = true;
  tick(g, 1);
  assert(!p.inspect);
  console.log("PASS piercing medal and interruptible inspection");
}
// Do not direct the crosshair in these runs. The same gameplay settings as
// the menu must handle a mobile hunter and an entire shotgun body-lock run.
for (const [mode, gun, seed] of [
  ["body", 1, 1094],
  ["head", 0, 9],
]) {
  const g = new Outbreak(() => {}, seed);
  g.setLock(mode, true);
  g.start(gun);
  let supplies = 0;
  for (let i = 0; i < 120 * 165; i++) {
    if (g.mode === "upgrade") {
      const ids = ["leech", "ap", "shards", "quick", "cap", "death", "repair", "pulse"];
      const id = ids.find((value) => g.options.some((o) => o.id === value));
      g.choose(g.options.findIndex((o) => o.id === id));
      supplies++;
    }
    if (g.mode !== "play") break;
    g.step(1 / 120);
    if (g.player.charge >= 100) g.rage();
  }
  assert.equal(g.mode, "won");
  assert.equal(g.kills, 181);
  assert.equal(supplies, 4);
  assert(g.assisted && g.hits <= g.bullets && g.hits > 0);
  assert.equal(g.player.x, 0);
  assert.equal(g.player.z, -12);
  console.log(
    "PASS automatic",
    mode,
    guns[gun].model,
    g.kills,
    "kills, four manual supply picks and charged overdrive",
  );
}
