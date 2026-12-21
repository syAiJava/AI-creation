// Exercise the shipped simulation at the same 120 Hz as the browser, including
// full waves. The aim driver below only sets controls, never kills a target.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
for (const file of [
  "geometry",
  "level",
  "motion-data",
  "motion",
  "skeleton",
  "operators",
  "guard-data",
  "anatomy",
  "rig-data",
  "bind",
  "infected",
  "metalwork",
  "carbine",
  "receivers",
  "guns",
  "weapons",
  "surge",
  "combat",
  "wire",
]) {
  const name = path.join(__dirname, "../siege/", file + ".js");
  vm.runInThisContext(fs.readFileSync(name, "utf8"), { filename: name });
}
// Walk every model once at both distances, then break the two removable
// head plates. Mesh data and instance transforms are the actual GPU inputs.
{
  const batches = new Set();
  const renderer = {
    aspect: 1.6,
    mesh(shape) {
      const { data, indices } = shape;
      assert.ok(data.length && data.length % 12 === 0 && data.every(Number.isFinite));
      assert.ok(indices.length % 3 === 0 && indices.every((i) => i >= 0 && i < data.length / 12));
      if (shape.skin) {
        assert.equal(shape.skin.length, data.length / 4);
        assert.equal(shape.bind.length,16);
        for(let i=0;i<shape.skin.length;i+=3) {
          assert(shape.skin[i]>0 && shape.skin[i]<=16 && shape.skin[i+1]<16);
          assert(shape.skin[i+2]>=0 && shape.skin[i+2]<=255);
        }
      }
      const kinds = new Set();
      for (let i = 11; i < data.length; i += 12) kinds.add(data[i]);
      const weighted=shape.skin?.filter((w,i)=>i%3===2 && w>0 && w<255).length || 0;
      return { kinds, count: indices.length,weighted };
    },
    skin(batch, pose, tint) {
      assert(jointList(pose).every(m => m.length===12 && m.every(Number.isFinite)));
      this.put(batch,pose.hips,tint);
    },
    put(batch, m, tint) {
      assert(m.length === 12 && m.every(Number.isFinite) && rgb(tint).every(Number.isFinite));
      batches.add(batch);
    },
  };
  const draw = infectedModels(renderer);
  const sample = (type, id, distance, plate = 0, slot = 0) => {
    batches.clear();
    const g = new Outbreak(() => {}, 67);
    g.start(1, false, true);
    g.enemies = [];
    const e = g.spawn(type, 0, -8);
    e.id = id;
    e.plate = plate;
    if (type === 4) {
      e.bossSlot = slot;
      e.stage = 3;
    }
    draw(
      g,
      { eye: [0, 1.6, -8 - distance], z: [0, 0, 1], x: [1, 0, 0], fov: 1.156 },
      { sprite() {}, ground() {}, line() {} },
    );
    const kinds = new Set(Array.from(batches).flatMap((b) => [...b.kinds]));
    return { kinds, count: Array.from(batches).reduce((n, b) => n + b.count, 0),weighted:Array.from(batches).reduce((n,b)=>n+b.weighted,0) };
  };
  for (const [id, face, coat] of [
    [0, mat.infected, mat.fieldJacket],
    [1, mat.guard, mat.patrolCoat],
    [2, mat.scavenger, mat.cowl],
  ]) {
    const close = sample(0, id, 2),
      far = sample(0, id, 19);
    for (const model of [close, far]) assert(model.kinds.has(face) && model.kinds.has(coat));
    assert(far.count < close.count * 0.5);
  }
  for(let type=0;type<6;type++){
    const close=sample(type,6,2),distant=sample(type,6,19);
    assert(close.weighted>900 && distant.weighted>50);
    if(type!==4)assert(distant.count<close.count*.47);
  }
  assert(sample(1, 7, 3).kinds.has(mat.predator));
  assert(sample(2, 7, 3, 60).kinds.has(mat.rebreather));
  assert(sample(2, 7, 3, 60).kinds.has(mat.impactPlate));
  assert(!sample(2, 7, 19, 60).kinds.has(mat.impactPlate));
  assert(sample(0, 1, 3).kinds.has(mat.wrapping));
  assert(sample(3, 7, 3).kinds.has(mat.scales));
  assert(sample(3, 7, 19).kinds.has(mat.scales));
  assert(sample(0, 1, 3).kinds.has(mat.flexBinding));
  assert(!sample(2, 7, 3).kinds.has(mat.rebreather));
  assert(sample(3, 7, 3).kinds.has(mat.venom));
  const bosses = [0, 1, 2].map((slot) => {
    const armored = sample(4, 7, 3, 60, slot);
    assert(armored.count > sample(4, 7, 3, 0, slot).count);
    return armored.count;
  });
  assert.equal(new Set(bosses).size, 3);
  assert(sample(5, 7, 3).kinds.has(mat.mutant));
  console.log("PASS infected close and distance meshes, three outfits and breakable plates");
}
// Evaluate the sampled Blender controls independently of frame rendering.
// The outer boot stays planted until the other takes weight. The gaze
// must turn before the sternum and hips, in both directions.
{
  const g = new Outbreak(()=>{},249);
  g.start(1,false,true);
  const gap=(a,b)=>Math.hypot(...sub(a,b));
  for(let type=0;type<6;type++){
    for(const side of [-1,1]){
      const e=g.spawn(type,0,-7);
      Object.assign(e,{x:0,z:0,size:1,step:0,gait:0,yaw:0});
      const outer=side>0?1:0;
      const planted=point(poseOf(e).legs[outer].foot);
      const lift=[0,0];
      for(let i=0;i<75;i++){
        steerInfected(e,side*2.05,13,1/120);
        e.step+=.018;
        const pose=poseOf(e);
        if(i===7){
          const look = m=>side*Math.atan2(m[6],m[8]);
          assert(look(pose.head)>look(pose.torso)+.16);
          assert(look(pose.torso)>look(pose.hips)+.06);
          const restored=poseOf(unpackEnemy(packEnemy(e)));
          assert(gap(point(pose.head),point(restored.head))<.028);
        }
        if(e.pivot && Math.abs(e.pivot)<.413)
          assert(gap(planted,point(pose.legs[outer].foot))<.002);
        pose.legs.forEach(({foot},j)=>lift[j]=Math.max(lift[j],foot[10]));
      }
      assert(lift.every(h=>h>.151) && !e.pivot);
      assert(Math.abs(e.yaw-side*2.05)<.009);
    }
    const deflections=[];
    for(const zone of ["head","body","leg","arm"]){
      const e=g.spawn(type,0,-8);
      Object.assign(e,{yaw:0,gait:0,step:0,id:39,size:1});
      const before=poseOf(e);
      g.impact(e,zone,[.12,1,0],[0,0,1],8,1,false);
      e.flinch-=.089;
      const first=poseOf(e);
      deflections.push([first.head[11]-before.head[11],before.hips[10]-first.hips[10],gap(point(first.arms[1].hand),point(before.arms[1].hand))]);
      g.impact(e,"arm",[0,1,0],[0,0,-1],7,-1,false);
      const next=poseOf(e);
      for(const [i,m] of jointList(first).entries())assert(gap(point(m),point(jointList(next)[i]))<1e-6);
    }
    assert(deflections[0][0]>.04 && deflections[1][0]>.078);
    assert(deflections[2][1]>deflections[0][1]+.007);
    assert(deflections[3][2]>deflections[1][2]);
    for (const front of [-1,0,1])for(let n=0;n<5;n++){
      const e=g.spawn(type,0,-8);
      Object.assign(e,{x:0,z:0,yaw:0,gait:1,size:1,step:n*1.39,id:12+n});
      g.impact(e,n===2?"leg":"head",[.092,1.41,0],[front?0:1,0,front],9,n%2?1:-1,true);
      e.lift=0;
      let previous=poseOf(e),last;
      for(let j=1;j<=122;j++){
        e.dead=j/120;
        e.flinch=Math.max(0,reactionLength-e.dead);
        const p=poseOf(e);
        assert(p.head[10]>=.139);
        for(let k=0;k<2;k++){
          const {hip,knee,foot}=p.legs[k];
          const {shoulder,elbow,hand}=p.arms[k];
          assert(gap(point(hip,0,-.416,0),point(knee))<1e-6);
          assert(gap(point(knee,0,-.409,0),point(foot))<1e-6);
          assert(gap(point(shoulder,0,-.306,0),point(elbow))<1e-6);
          assert(gap(point(elbow,0,-.261,0),point(hand))<1e-6);
          assert(knee[10]>=.0929 && foot[10]>.067);
          assert(point(hand,0,-.1,0)[1]>.039);
          assert(gap(point(foot),point(previous.legs[k].foot))<.125);
          assert(gap(point(hand),point(previous.arms[k].hand))<.198);
        }
        previous=last=p;
      }
      assert(last.hips[10]<.232 && last.head[10]<.221 && last.landing>0);
      const restored=poseOf(unpackEnemy(packEnemy(e)));
      assert(gap(point(last.head),point(restored.head))<.024);
      if(front<0)assert(last.head[11]<last.hips[11]-.53);
      if(front>0&&!e.heavy&&n!==2)assert(last.head[11]>last.hips[11]+.53);
    }
  }
  console.log('PASS planted pivots, aim lead, directional hits, automatic fire blending and 90 articulated landings');
}

// Walk a whole cycle in world space. During flat contact the boot must
// cancel translation exactly. Also test world-scale bones on a turned rig.
{
  const gap = (a, b) => Math.hypot(...sub(a, b));
  const dt = 1 / 120;
  for (let type = 0; type < types.length; type++) {
    const g = new Outbreak(() => {}, 701);
    g.start();
    const e = g.spawn(type, 0, -7);
    const size = types[type].scale;
    const stride = strides[type];
    Object.assign(e, { step: 0, gait: 1, yaw: 0.47, size });
    const stance = [null, null];
    for (let tick = 0; tick <= 180; tick++) {
      const t = tick / 180;
      e.step = TAU * t;
      e.x = -Math.sin(e.yaw) * stride.length * size * t;
      e.z = -7 - Math.cos(e.yaw) * stride.length * size * t;
      const { legs } = poseOf(e);
      for (let i = 0; i < 2; i++) {
        const { hip, knee, foot } = legs[i];
        assert(gap(point(hip, 0, -0.416, 0), point(knee)) < 1e-6);
        assert(gap(point(knee, 0, -0.409, 0), point(foot)) < 1e-6);
        assert(Math.abs(gap(point(knee), point(foot)) / size - 0.409) < 1e-5);
        for (const z of [-0.19, 0.085]) assert(point(foot, 0, -0.088, z)[1] >= -0.0001);
        const local = t - (i ? 0 : 0.5);
        if (local < 0.1 || local > stride.stance - 0.13) continue;
        const sole = point(foot, 0, -0.088, 0);
        assert(sole[1] < 0.002);
        if (!stance[i]) stance[i] = sole;
        assert(gap(stance[i], sole) < 1e-6);
      }
    }
    assert(stance.every(Boolean));

    // The transition from the last wind-up tick to contact must not
    // teleport a wrist or reset an interrupted swing back to idle.
    const wrist = () => poseOf(e).arms.map((a) => point(a.hand, 0, -0.07, 0));
    const motion = (a, b) => Math.max(...a.map((v, i) => gap(v, b[i]))) / size;
    e.gait = 0;
    e.wind = dt;
    const before = wrist();
    e.wind = 0;
    e.swipe = 0.319;
    assert(motion(before, wrist()) < 0.025);
    e.swipe = 0;
    e.wind = types[type].wind * 0.39;
    const loaded = wrist();
    releaseAttack(e);
    assert(!e.wind && !e.swipe && motion(loaded, wrist()) < 1e-6);
    const restored = poseOf(unpackEnemy(packEnemy(e)));
    assert(
      motion(
        loaded,
        restored.arms.map((a) => point(a.hand, 0, -0.07, 0)),
      ) < 0.03,
    );
    for (let i = 0; i < 36; i++) g.moveEnemy(e, g.player, dt);
    assert.equal(e.unwind, 0);
  }
  console.log("PASS six planted strides, exact leg lengths, swipe contact, interruption and wire poses");
}
{
  const g = new Outbreak(() => {}, 89);
  g.start(1);
  const p = g.player;
  p.invul = 0;
  const hunt = g.spawn(5, 0, p.z + 4.9);
  hunt.leapCd = hunt.wait = 0;
  let air = 0,
    contact = false;
  for (let i = 0; i < 131; i++) {
    const before = poseOf(hunt);
    g.moveEnemy(hunt, p, 1 / 120);
    air = Math.max(air, hunt.air);
    if (hunt.swipe) {
      const landed = poseOf(hunt);
      for (const j of [0, 1])
        assert(Math.hypot(...sub(point(before.arms[j].hand), point(landed.arms[j].hand))) < 0.18);
      contact = true;
      break;
    }
  }
  assert(air > 0.74 && contact && hunt.air === 0 && p.hp < p.maxHp);
  for (const [x, z] of [
    [0, 1],
    [1, 0],
    [-1, -1],
  ]) {
    const player = freshPlayer(1);
    Object.assign(player, { sideStep: x / Math.hypot(x, z), forwardStep: z / Math.hypot(x, z), walk: 1 });
    for (let i = 0; i < 90; i++) {
      player.bob = (TAU * i) / 90;
      const b = agentPose(base, i / 60, player);
      for (const { knee, foot } of b.legs) {
        assert(Math.abs(Math.hypot(...sub(point(knee), point(foot))) - 0.409) < 0.0001);
        assert(foot[10] >= 0.088);
      }
      for (const { elbow, hand } of b.arms)
        assert(Math.hypot(...sub(point(elbow, 0, -0.261, 0), point(hand))) < 1e-5);
    }
  }
  for (const weapon of guns) {
    const p = { loadTime: weapon.reload, reload: weapon.reload * 0.64 };
    assert.equal(reloadMotion(p).pull, 1);
    p.reload = p.loadTime * 0.43;
    assert(reloadMotion(p).pull < 0.0001 && reloadMotion(p).seat > 0.999);
    p.reload = 0.21;
    assert(reloadMotion(p).bolt > 0.999);
    p.reload = 0;
    assert(Object.values(reloadMotion(p)).every((v) => !v));
  }
  console.log("PASS pounce into hit, strafing, wrist targets, reload insertion and bolt timing");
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
  console.log("PASS M4A1 hit, stagger, interrupt reload, retained magazines");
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
  if (weapon === 3) p.spool = 1;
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
  if (weapon === 3) p.spool = 1;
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
          const score = d + 0.78 * Math.abs(deltaAngle(Math.atan2(r[0], r[2]), p.yaw)) - (e.type === 3 ? 2 : 0);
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
run(47, 3, false);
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
// the menu must handle a mobile hunter and an entire rifle body-lock run.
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

// Check the same colliders and motion loop used in play. Record peak retreat
// rather than displacement after the target has already resumed running.
function singleHit(id, type, x = 0, z = -6.2, plate = 0) {
  const { g, p, add } = scenario(id);
  const e = add(type, x, z);
  if (id === 3) p.spool = 1;
  if (plate) e.plate = plate;
  target(g, e, !!plate);
  const dir = unit([x - p.x, 0, z - p.z]);
  g.fire();
  assert.equal(g.bullets, 1);
  assert(e.flinch > 0 && e.glow > 0);
  assert(e.vx * dir[0] + e.vz * dir[2] > 0);
  if (plate) assert(e.plate < plate && e.hp === e.max);
  const timed = [];
  for (let i = 0; i < 36; i++) {
    tick(g, 1);
    timed.push((e.x - x) * dir[0] + (e.z - z) * dir[2]);
  }
  assert.deepEqual([p.x, p.z], [0, -12]);
  return { g, e, peak: Math.max(...timed) };
}
{
  const rifle = singleHit(1, 0);
  assert(rifle.peak > 0.29 && rifle.peak < 0.5);
  assert(!rifle.e.dead && rifle.e.z + 6.2 < rifle.peak && !rifle.e.reel);
  const armor = singleHit(1, 2);
  assert(armor.peak > 0.07 && armor.peak < rifle.peak * 0.6);
  assert(singleHit(1, 2, 0, -6.2, 400).peak > 0.06);
  const boss = singleHit(1, 4);
  assert(boss.peak < 0.06 && boss.e.z < -6.2);
  const east = singleHit(1, 0, 4, -12);
  assert(east.peak > 0.27 && Math.abs(east.e.z + 12) < 0.1);
  const ak = singleHit(0, 0),
    sniper = singleHit(2, 0),
    rotary = singleHit(3, 0);
  assert(sniper.e.dead && sniper.e.lift > 0 && sniper.peak > ak.peak);
  assert(ak.peak > rifle.peak && rotary.peak > 0.16 && rotary.peak < rifle.peak);
  // The van's side starts at x=11.55. A lethal hit still respects the wall.
  const wall = singleHit(2, 0, 10.8, -12);
  assert(wall.e.x + wall.e.radius <= 11.551);
  console.log("PASS directional recoil on enemies, armour, boss resistance and cover");
}
{
  const { g, add } = scenario(1);
  const e = add(2, 0, -6.2);
  target(g, e, false);
  g.fire();
  const first = e.vz;
  tick(g, 10);
  const v = e.vz,
    brace = e.brace,
    reel = e.reel;
  target(g, e, false);
  g.fire();
  assert.equal(g.bullets, 2);
  assert(e.vz > v && e.vz - v < first * 0.45 && e.brace === brace && e.reel === reel);
  tick(g, 48);
  assert(!e.brace && !e.reel);
  console.log("PASS successive rounds cannot extend the stagger indefinitely");
}

{
  const { g, p, add } = scenario(1);
  g.surge = true;
  const e = add(4, 0, -6.2);
  add(0, 1.2, -5.8);
  assert.equal(g.ionCells, 0);
  p.yaw = Math.PI;
  g.fire();
  assert.equal(g.ionCells, 0);
  for (let i = 1; i <= 6; i++) {
    p.cd = 0;
    target(g, e, false);
    g.fire();
    assert.equal(g.ionCells, i);
  }
  assert(g.arcs.some((arc) => arc.hue === "46e8ff"));
  g.clock += 0.14;
  assert.equal(g.ionCells, 0);
  g.start(1);
  assert.equal(g.ionCells, 0);
  console.log("PASS M4A1 lamps count hits, skip misses and signal chain lightning");
}

// Validate CPU-side mesh data before WebGL converts invalid values to NaN.
// Shared hands and the three view modes must use the same complete meshes.
{
  const seen = new Set(),
    kinds = new Set();
  let lenses = 0;
  newWeapons({
    mesh(shape, pass = "solid") {
      if (pass === "lens") lenses++;
      if (seen.has(shape)) return;
      seen.add(shape);
      const vertices = shape.data.length / 12;
      assert(vertices > 0 && Number.isInteger(vertices) && shape.data.every(Number.isFinite));
      assert(shape.indices.length > 0 && shape.indices.length % 3 === 0);
      assert(shape.indices.every((i) => Number.isInteger(i) && i >= 0 && i < vertices));
      for (let i = 11; i < shape.data.length; i += 12) kinds.add(shape.data[i]);
    },
  });
  assert.equal(lenses, guns.length);
  for (const k of [
    mat.phoenix,
    mat.thunder,
    mat.lion,
    mat.eclipse,
    mat.blued,
    mat.rubber,
    mat.weave,
    mat.stamp,
    mat.roundLens,
  ])
    assert(kinds.has(k));
  console.log("PASS four weapon meshes, materials, transparent lenses and index bounds");
}
// Check the action definitions and the actual recoil used by the camera.
// None of the guns should move the player, even through sustained fire.
assert.deepEqual(
  guns.map((g) => g.model),
  ["AK47", "M4A1", "巴雷特", "加特林"],
);
assert.equal(new Set(guns.map((g) => g.skin)).size, 4);
assert.equal(new Set(guns.map((g) => g.color)).size, 4);
for (const id of guns.keys()) {
  const impulses = [];
  for (const ads of [false, true]) {
    const { g, p, add } = scenario(id);
    add(0, 4, 17);
    p.pitch = 0.81;
    p.aim = +ads;
    g.input.ads = ads;
    if (id === 3) p.spool = 1;
    g.fire();
    const up = p.kick;
    assert(up > 0 && up <= 0.089 && Math.abs(p.kickX) < up);
    assert(g.frame().pitch > p.pitch && p.spread > 0);
    assert.equal(p.ammo[id], guns[id].mag - 1);
    assert.deepEqual([p.x, p.z], [0, -12]);
    tick(g, 81);
    assert(Math.abs(p.kickX) < 0.001 && p.kick < 0.001);
    impulses.push(up);
  }
  assert(impulses[1] < impulses[0] && impulses[1] > 0.5 * impulses[0]);
}
console.log("PASS four original skins, recoil and recovery, lower kick while aiming");
{
  const { g, p, add } = scenario(3);
  add(0, 7, 19);
  p.pitch = 0.84;
  g.fire();
  assert.equal(g.bullets, 0);
  g.input.fire = true;
  tick(g, 19);
  assert(p.spool > 0 && p.spool < 0.46 && p.rotor > 0 && g.bullets === 0);
  tick(g, 65);
  assert(p.spool === 1 && g.bullets > 7 && p.burst > 6 && p.kick > guns[3].kick);
  g.input.fire = false;
  tick(g, 75);
  assert.equal(p.spool, 0);
  const n = g.bullets;
  g.input.ads = true;
  tick(g, 55);
  assert.equal(g.bullets, n);
  assert.equal(p.spool, 1);
  g.input.fire = true;
  tick(g, 1);
  assert.equal(g.bullets, n + 1);
  g.swap(1);
  assert(p.spool === 0 && !p.kick && !p.burst);
  console.log("PASS six-barrel spool, sustained climb, spin-down, ADS pre-spin and switch");
}
{
  const { g, p, add } = scenario();
  g.surge = true;
  g.assisted = true;
  g.wave = 3;
  const a = add(2, 0, -7);
  assert(a.plate > 0);
  const pos = point(a.pose.head);
  g.wound(a, 80, "head", pos, [0, 0, 1], 2);
  assert.equal(a.hp, a.max);
  assert.equal(a.plate, a.plateMax - 96);
  g.wound(a, 120, "body", pos, [0, 0, 1], 2);
  assert.equal(a.hp, a.max - 120);
  g.wound(a, 92, "head", pos, [0, 0, 1], 2);
  assert.equal(a.plate, 0);
  assert.equal(g.shatters, 1);
  assert(g.rings.length > 0 && g.breakTime > 0);
  p.hp = 31;
  p.ammo[1] = 0;
  p.charge = 0;
  g.beacon = { active: true, x: p.x, z: p.z };
  g.flank = g.reinforce = 0;
  g.strikeIn = 3;
  updateSurge(g, 1 / 120);
  assert.equal(g.crates, 1);
  assert.equal(p.ammo[1], 45);
  assert.equal(p.hp, 66);
  assert.equal(p.charge, 100);
  assert(g.arcs.length);
  updateSurge(g, 1 / 120);
  assert.equal(g.crates, 1);
  console.log("PASS breakable visor, body bypass, charged single-use cache and lightning");
}
{
  const g = new Outbreak(() => {}, 900);
  g.setLock("head", true);
  g.start(0, false, true);
  g.strikeIn = 0;
  g.wave = 2;
  g.player.invul = 0;
  updateSurge(g, 0.02);
  assert(g.danger?.t > 1.5);
  const { x, z } = g.danger;
  g.player.x += 4;
  updateSurge(g, 2.4);
  assert.equal(g.evades, 1);
  assert.equal(g.player.hp, 100);
  assert.deepEqual([g.rings.at(-1).x, g.rings.at(-1).z], [x, z]);
  g.strikeIn = 0;
  updateSurge(g, 0.02);
  updateSurge(g, 2.4);
  assert(g.player.hp < 100);
  console.log("PASS artillery snapshots its impact point, movement evades it, staying costs health");
}
// A whole 1,000-kill run, including both bosses and the transition into
// endless mode. Drive only the same lock, skills and supply choices as the UI.
{
  const g = new Outbreak(() => {}, 9);
  g.setLock("head", true);
  g.start(0, false, true);
  assert.equal(g.remaining, 72);
  assert.equal(g.goal, 1000);
  assert.equal(g.remaining - g.queued, 44);
  let peak = 0;
  const bosses = new Set(),
    waves = [];
  for (let i = 0; i < 120 * 300; i++) {
    if (g.mode === "upgrade") {
      waves.push(g.kills);
      const priority = [
        "arc",
        "nova",
        "leech",
        "breach",
        "vortex",
        "ap",
        "shards",
        "quick",
        "cap",
        "death",
        "repair",
        "pulse",
      ];
      const best = priority.find((id) => g.options.some((o) => o.id === id));
      g.choose(g.options.findIndex((o) => o.id === best));
    }
    if (g.mode !== "play") break;
    g.step(1 / 120);
    if (g.boss) bosses.add(g.wave);
    if (g.player.charge >= 100) g.rage();
    if (g.danger && g.danger.t < 0.62 && g.danger.t > 0.56 && !g.player.dodgeCd) g.dash();
    if (
      !g.player.pulseCd &&
      g.enemies.some((e) => !e.dead && Math.hypot(e.x - g.player.x, e.z - g.player.z) < 3)
    )
      g.pulse();
    if (i % 30 === 0) {
      const alive = g.enemies.filter((e) => !e.dead).length;
      assert.equal(alive + g.queued, g.remaining);
      assert(alive <= 108 && g.queued >= 0);
      peak = Math.max(peak, alive);
    }
  }
  assert.deepEqual(waves, [72, 180, 322, 500, 718]);
  assert.deepEqual([...bosses], [3, 6]);
  assert.equal(g.mode, "won");
  assert.equal(g.kills, 1000);
  assert(peak >= 70 && g.shatters > 20 && g.evades > 0);
  const score = g.score,
    perks = Array.from(g.perks);
  g.endless = true;
  g.offerSupply();
  g.choose(0);
  assert(g.mode === "play" && g.wave === 7 && g.score === score && g.remaining > 282);
  assert.equal(g.goal, null);
  assert(perks.every((k) => g.perks.has(k)));
  g.start(1, false, false);
  assert.equal(g.kills, 0);
  assert.equal(g.waveLimit, 5);
  assert.equal(g.goal, 181);
  assert(!g.surge && !g.danger && !g.beacon && !g.rings.length && !g.arcs.length);
  console.log(
    "PASS 1,000 kills, incremental reinforcements, both bosses, optional endless wave 7, classic restart",
  );
}
