// Endless arena. Coordinates are relative to the knight, who stays at (0, 0).
// Shift all world objects together so even a dash never runs into a map edge.
const fronts = [
  {
    name: "萤火遗迹",
    boss: "king",
    pack: [0, 1, 0, 2, 1, 3],
    color: "#72f6c6",
  },
  {
    name: "冰晶荒原",
    boss: "moth",
    pack: [4, 2, 4, 3, 5, 1],
    color: "#81d9ff",
  },
  {
    name: "熔岩裂谷",
    boss: "dragon",
    pack: [6, 2, 7, 6, 3, 5],
    color: "#ffac69",
  },
];
const elements = ["#6ffaff", "#d696ff", "#ff984a"];
const mobColors = [
  "#ae86ff",
  "#8df599",
  "#ee94ff",
  "#ffd078",
  "#75eaff",
  "#929dff",
  "#ff8069",
  "#ffbf68",
];
const mobLimit = 342;
const comboTime = 2.3;
const bossDelay = 18;
let horde;
function makeBattle(cheat = true, weapon = 0, scatter = true) {
  const r = {
    cheat,
    weapon,
    wave: 1,
    biome: 0,
    bosses: 0,
    boss: null,
    age: 0,
    animation: 0,
    start: 0,
    raid: 5,
    nextChest: 6.5,
    chest: null,
    drake: null,
    squad: 0,
    x: 0,
    y: 0,
    serial: 0,
    mark: 0,
    spawn: 0,
    orbit: 0,
    fire: 0,
    fan: 0,
    combo: 0,
    streak: 0,
    best: 0,
    kills: 0,
    fury: 0,
    nextFury: 400,
    level: 1,
    xp: 0,
    need: 86,
    charge: cheat ? 100 : 0,
    detonating: false,
    nextHud: 0,
    crits: 0,
    quake: 0,
    flash: 0,
    chime: 0,
    notice: "",
    noticeTime: 0,
    priority: 0,
    hero: {
      x: 0,
      y: 0,
      hp: 100,
      face: 1,
      attackFace: 1,
      slash: 1,
      run: 0,
      stride: 0,
      lean: 0,
      trail: [],
      trailTimer: 0,
      dash: 0,
      cool: 0,
      coolMax: 1,
      hit: 0,
      swing: 0,
      castTime: 0,
      shield: 0,
    },
    cds: { KeyF: 0, KeyJ: 0, Space: 0, KeyK: 0, KeyL: 0, KeyR: 0 },
    mobs: [],
    blades: [],
    meteors: [],
    bolts: [],
    dangers: [],
    particles: [],
    gems: [],
    effects: [],
  };
  initLoot(r);
  if (!scatter) return r;
  // Scatter a real first wave, with an open circle around the player.
  for (let y = -170; y <= 170; y += 27)
    for (let x = -307; x <= 307; x += 30) {
      const a = x + Math.random() * 15 - 7,
        b = y + Math.random() * 14 - 7;
      if (
        a * a + b * b < 104 * 104 ||
        (Math.abs(a) < 123 && b > 50) ||
        Math.random() < 0.23
      )
        continue;
      addMob(r, a, b);
    }
  return r;
}
function addMob(r, x, y, rush = false) {
  const pack = fronts[r.biome].pack;
  const type = rush ? pack[2] : pack[Math.floor(Math.random() * pack.length)];
  const elite = !rush && ++r.serial % 23 === 0;
  const hp =
    (elite ? 15 : type === 3 || type === 7 ? 5 : 3) +
    Math.min(3, Math.floor((r.wave - 1) / 3));
  r.mobs.push({
    x,
    y,
    type,
    elite,
    hp,
    max: hp,
    hit: 0,
    freeze: 0,
    contact: 0,
    mark: 0,
    speed:
      (rush ? 158 : elite ? 48 : (type === 2 ? 88 : 60) + Math.random() * 33) +
      Math.min(42, (r.wave - 1) * 4),
    seed: Math.random() * tau,
    shot: 1.3 + Math.random() * 2,
    rush,
  });
}
function edgeMob(
  r,
  side = Math.floor(Math.random() * 4),
  along = Math.random() * 2 - 1,
  rush = false,
) {
  const extra = 5 + Math.random() * 16;
  if (side < 2) addMob(r, (side ? 1 : -1) * (320 + extra), along * 180, rush);
  else addMob(r, along * 320, (side === 2 ? 1 : -1) * (180 + extra), rush);
}
function banner(r, text, color, priority = 0, seconds = 1.45) {
  if (r.noticeTime > 0 && r.priority > priority) return;
  r.notice = text;
  r.noticeColor = color;
  r.priority = priority;
  r.noticeTime = seconds;
}
function waveStep(r, dt) {
  const wanted = Math.min(mobLimit - 24, (r.cheat ? 258 : 150) + r.wave * 12);
  // When running, replenish the leading edge more often than the wake.
  const [x, y] = moveDirection();
  const leading = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 0) : y > 0 ? 2 : 3;
  r.spawn = Math.min(
    16,
    r.spawn +
      dt *
        ((r.cheat ? 57 : 32) +
          Math.min(32, r.wave * 3) +
          Math.max(0, wanted - r.mobs.length) * 1.68),
  );
  while (r.spawn >= 1 && r.mobs.length < wanted) {
    edgeMob(r, (x || y) && Math.random() < 0.49 ? leading : undefined);
    r.spawn--;
  }
  if (r.age >= r.raid) {
    r.raid = r.age + 6.2;
    const side = r.squad++ % 4;
    for (let i = 0; i < 34 && r.mobs.length < mobLimit; i++)
      edgeMob(r, side, (i - 16.5) / 17, true);
    if (!r.boss && r.fury <= 0)
      banner(
        r,
        ["◀ 西侧突袭", "东侧突袭 ▶", "▼ 南侧突袭", "▲ 北侧突袭"][side],
        "#ffbc80",
        1,
        1.1,
      );
  }
  if (!r.boss && r.age - r.start >= bossDelay) {
    const b = createFoe(
      [fronts[r.biome].boss, r.wave % 2 ? 216 : -216, -65],
      0,
      1,
    );
    b.hp = b.max =
      (286 + Math.min(390, (r.wave - 1) * 57)) * (1 + 0.018 * (r.level - 1));
    b.contact = 0;
    b.shot = 1.05;
    b.turn = 0;
    b.seed = 0;
    r.boss = b;
    r.mobs.push(b);
    banner(r, b.name + " 降临", "#ff9c96", 3, 1.4);
    tone(215, 52, 0.42);
  }
}
function novaEffect(r, x, y, radius, color, kind = "wave", duration = 0.36) {
  if (r.effects.length > 75) r.effects.shift();
  r.effects.push({ x, y, radius, color, kind, life: duration, duration });
}
function sparks(r, x, y, color, n) {
  for (let i = 0; i < n && r.particles.length < 240; i++) {
    const a = Math.random() * tau,
      speed = 40 + Math.random() * 100;
    r.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 25,
      life: 0.19 + Math.random() * 0.21,
      color,
    });
  }
}
function finishBoss(r, f) {
  r.boss = null;
  r.bosses++;
  r.wave++;
  r.biome = (r.wave - 1) % fronts.length;
  r.start = r.age;
  r.raid = r.age + 5.5;
  r.chest = null;
  r.nextChest = r.age + 6.8;
  r.hero.hp = Math.min(r.stats.health, r.hero.hp + 30);
  r.hero.shield = Math.max(1.8, r.hero.shield);
  r.charge = 100;
  r.fury = 4;
  r.nextFury = Math.max(r.nextFury, r.combo + 1350);
  r.bolts.length = 0;
  r.dangers.length = 0;
  novaEffect(r, f.x, f.y, 142, "#ffce76", "burst", 0.56);
  r.quake = 0.23;
  banner(r, f.name + " 已斩杀 · 三系齐射！", "#ffe48e", 4, 2.15);
  tone(415, 1030, 0.37);
}
function hurtMob(r, f, damage, color) {
  if (f.hp <= 0) return;
  const critical = Math.random() * 100 < r.stats.crit;
  const hit =
    ((damage * r.stats.attack) / 100) *
    (critical ? r.stats.critPower / 100 : 1);
  f.hp -= talentDamage(r.tree, f, hit);
  if (critical) {
    r.crits++;
    if (f.boss || f.elite) sparks(r, f.x, f.y, "#fff692", 3);
  }
  f.hit = 0.09;
  if (f.hp > 0) return;
  r.kills++;
  r.combo++;
  r.best = Math.max(r.best, r.combo);
  r.streak = comboTime;
  const value = f.boss ? 40 : f.elite ? 6 : 1;
  if (!r.detonating)
    r.charge = Math.min(
      100,
      r.charge + value * (r.cheat ? 0.215 : 0.263) * (r.buffs.ward ? 2 : 1),
    );
  if (r.combo >= r.nextFury && r.fury <= 0) {
    r.nextFury = r.combo + 1350;
    r.fury = 3.1;
    banner(r, "狂热！三系齐射", "#ffe287", 2);
    tone(580, 1150, 0.25);
  }
  dropLoot(r, f);
  if (f.boss) finishBoss(r, f);
  if (f.elite || f.boss) {
    novaEffect(r, f.x, f.y, f.boss ? 91 : 32, "#ffcf65", "burst");
    sparks(r, f.x, f.y, "#ffdf77", f.boss ? 30 : 11);
  } else sparks(r, f.x, f.y, mobColors[f.type], 3);
  if (r.gems.length < 240)
    r.gems.push({ x: f.x, y: f.y, value, age: 0, color });
  else r.gems[r.gems.length - 1].value += value;
  if (r.chime <= 0) {
    // Coalesce rapid hits into one quiet impact per group of enemies.
    r.chime = 0.16;
    const pitch = [196, 220, 247, 294, 330][r.combo % 5];
    tone(pitch, 64, 0.064, 0.045);
  }
}
function collect(r, n) {
  r.xp += n;
  while (r.xp >= r.need) {
    r.xp -= r.need;
    r.level++;
    r.need = Math.min(1250, r.need + 62);
    r.previousHealth = r.stats.health;
    const hp = Math.ceil(r.hero.hp);
    refreshStats(r, true);
    r.levelHeal = Math.ceil(r.hero.hp) - hp;
    r.statTime = 2.35;
    const perk =
      r.level <= 11 && r.level % 4 === 3
        ? "剑阵扩张"
        : r.level <= 16 && r.level % 4 === 0
          ? "武器进阶"
          : "";
    r.charge = Math.min(100, r.charge + 8);
    if (perk) banner(r, "Lv." + r.level + "  " + perk, "#8dffcb", 0, 1.12);
    novaEffect(r, 0, 0, 51, "#b2ffbc", "level", 0.46);
    tone(690, 1060, 0.14, 0.091);
  }
}
function heroDamage(r, amount) {
  const h = r.hero;
  if (
    r.cheat ||
    r.buffs.ward ||
    h.hit > 0 ||
    h.shield > 0 ||
    h.dash > 0 ||
    h.hp <= 0
  )
    return;
  const loss = Math.round(
    amount * (10 + 2 * (r.wave - 1)) * (1 - r.stats.armor / 100),
  );
  h.hp = Math.max(0, h.hp - loss);
  h.hit = 0.74;
  r.quake = 0.125;
  tone(190, 47, 0.19);
  novaEffect(r, 0, 0, 30, "#ff6f76");
}
function sqDist(f, x = 0, y = 0) {
  const a = f.x - x,
    b = f.y - y;
  return a * a + b * b;
}
function areaAttack(r, x, y, radius, power, color, freeze = 0) {
  for (const f of r.mobs) {
    if (f.hp <= 0 || sqDist(f, x, y) > (radius + (f.boss ? 23 : 7)) ** 2)
      continue;
    if (freeze) f.freeze = f.boss ? 0.65 : freeze;
    hurtMob(r, f, power, color);
  }
}
function nearestEnemy(r, x = 0, y = 0, limit = 395, skip = 0) {
  let target = null,
    closest = limit * limit;
  for (const f of r.mobs) {
    if (f.hp <= 0 || (skip && f.mark === skip)) continue;
    const d = sqDist(f, x, y);
    if (d < closest) {
      closest = d;
      target = f;
    }
  }
  return target;
}
function chainStrike(r, jumps, fire = false) {
  const mark = ++r.mark;
  const points = [{ x: 0, y: 0 }];
  let x = 0,
    y = 0;
  for (let i = 0; i < jumps; i++) {
    const f =
      !i && r.boss ? r.boss : nearestEnemy(r, x, y, i ? 112 : 355, mark);
    if (!f) break;
    f.mark = mark;
    x = f.x;
    y = f.y;
    points.push({ x, y });
    hurtMob(r, f, fire ? 9 : 4, elements[fire ? 2 : 1]);
    if (fire) {
      areaAttack(r, x, y, 38, 7, elements[2]);
      novaEffect(r, x, y, 38, elements[2], "burst");
    }
  }
  if (points.length > 1) {
    r.effects.push({
      kind: "arc",
      color: elements[fire ? 2 : 1],
      points,
      life: 0.21,
      duration: 0.21,
      x: 0,
      y: 0,
    });
  }
}
function volley(r, k) {
  const f = r.boss || nearestEnemy(r);
  if (!f) return;
  const boost = Math.min(4, Math.floor(r.level / 4));
  if (k === 0) {
    const n = (r.cheat ? 6 : 3) + boost;
    const a = Math.atan2(f.y, f.x);
    for (let i = 0; i < n; i++) {
      const dir = i === 0 ? a : r.fan + (i * tau) / (n - 1);
      if (r.blades.length >= 100) break;
      r.blades.push({
        x: 0,
        y: 0,
        vx: Math.cos(dir) * 509,
        vy: Math.sin(dir) * 509,
        a: dir,
        life: 0.66,
        pierce: r.cheat ? 4 : 3,
        hit: [],
      });
    }
    r.fan += 0.51;
  } else if (k === 1) {
    chainStrike(r, (r.cheat ? 14 : 8) + boost * 2);
  } else {
    for (let i = 0; i < (r.cheat ? 5 : 3) + Math.floor(boost / 2); i++) {
      // Sample distant mobs too. Each impact hits its marked spot after the warning.
      let target = f;
      if (i)
        for (let tries = 0; tries < 8; tries++) {
          const q = r.mobs[Math.floor(Math.random() * r.mobs.length)];
          if (q.hp > 0 && Math.abs(q.x) < 291 && Math.abs(q.y) < 164) {
            target = q;
            break;
          }
        }
      r.meteors.push({
        x: target.x * 0.93,
        y: target.y * 0.93,
        life: 0.2 + i * 0.042,
        radius: 38 + boost * 2,
      });
    }
  }
}
function autoFire(r, dt) {
  r.fire -= dt;
  if (r.fire > 0) return;
  if (r.fury > 0) {
    volley(r, 0);
    volley(r, 1);
    volley(r, 2);
    r.fire += Math.max(0.24, 0.38 / (1 + r.stats.rate / 100));
  } else {
    volley(r, r.weapon);
    r.fire +=
      ([0.235, 0.326, 0.43][r.weapon] * (r.cheat ? 1 : 1.15)) /
      (1 + r.stats.rate / 100);
  }
}
function orbitCount(r) {
  return (r.cheat ? 5 : 2) + Math.min(3, Math.floor((r.level + 1) / 4));
}
function orbitRadius(r) {
  return (r.cheat ? 66 : 52) + Math.min(12, Math.floor((r.level + 1) / 4) * 4);
}
function castHorde(r, key) {
  const h = r.hero;
  if (r.cds[key] > 0) return;
  if (key === "KeyF") {
    if (!r.loot.length && !r.chest) {
      banner(r, "暂无掉落可拾取", "#b4dbf8", 1, 1);
      return;
    }
    for (const o of r.loot) o.pulling = true;
    if (r.chest) r.chest.pulling = true;
    r.cds.KeyF = 5;
    novaEffect(r, 0, 0, 87, "#ffda85", "level", 0.32);
    tone(292, 683, 0.23, 0.08);
    return;
  }
  if (key === "Space") {
    const [x, y] = moveDirection();
    h.dx = x || (!y ? h.face : 0);
    h.dy = y;
    h.dash = 0.16;
    h.cool =
      h.coolMax =
      r.cds.Space =
        (r.cheat ? 0.48 : 1) * (1 - r.stats.haste / 100);
    h.trailTimer = 0;
    h.trail.length = 0;
    tone(430, 57, 0.135);
    return;
  }
  if (key === "KeyJ") {
    r.cds.KeyJ = Math.max(
      0.21,
      (r.cheat ? 0.31 : 0.48) / (1 + r.stats.rate / 100),
    );
    h.swing = 0.29;
    h.attackFace = h.face;
    h.slash = -h.slash;
    const reach = r.cheat ? 113 : 79;
    areaAttack(r, 0, 0, reach, 10, "#7ffbff");
    novaEffect(r, 0, 0, reach, "#69f6ff", "slash", 0.29);
    tone(376, 98, 0.12, 0.083);
    return;
  }
  if (key === "KeyQ") {
    if (r.charge < 100) return;
    r.charge = 0;
    r.flash = 0.27;
    r.quake = 0.32;
    novaEffect(r, 0, 0, 415, "#ffce64", "nova", 0.64);
    r.bolts.length = 0;
    r.dangers.length = 0;
    h.shield = Math.max(h.shield, 1.3);
    const before = r.kills;
    r.detonating = true;
    areaAttack(r, 0, 0, 425, 70, "#ffe7a1");
    r.detonating = false;
    banner(r, "天崩地裂  ·  击败 " + (r.kills - before) + " 只", "#ffde80", 2);
    tone(169, 29, 0.57);
    tone(620, 98, 0.34, 0.107);
    return;
  }
  const skill = skills.find((s) => "Key" + s.key === key);
  if (!skill) return;
  r.cds[key] = skill.cd * (r.cheat ? 0.45 : 1) * (1 - r.stats.haste / 100);
  h.castColor = skill.color;
  h.castTime = 0.28;
  if (key === "KeyK") {
    areaAttack(r, 0, 0, 177, 2, skill.color, 2.2);
    novaEffect(r, 0, 0, 177, skill.color, "frost", 0.42);
    tone(522, 1260, 0.23);
  }
  if (key === "KeyL") {
    chainStrike(r, 9, true);
    tone(270, 49, 0.28);
  }
  if (key === "KeyR") {
    h.shield = 2.1;
    r.bolts.length = 0;
    r.dangers.length = 0;
    novaEffect(r, 0, 0, 198, skill.color);
    tone(395, 941, 0.21);
  }
}
function enemyShot(r, f, angle, speed) {
  if (r.bolts.length < 128)
    r.bolts.push({
      x: f.x,
      y: f.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 4,
    });
}
function bossPattern(r, f, dt) {
  f.motion += dt;
  f.face = f.x < 0 ? 1 : -1;
  f.shot -= dt;
  f.timer = f.shot;
  if (f.shot > 0) return;
  const angle = Math.atan2(-f.y, -f.x);
  f.shot = f.hp < f.max / 2 ? 1.24 : 1.76;
  f.turn++;
  if (f.kind === "king") {
    for (let i = 0; i < 12; i++) enemyShot(r, f, angle + (tau * i) / 12, 101);
  } else if (f.kind === "moth") {
    for (let i = -3; i <= 3; i++) {
      enemyShot(r, f, angle + i * 0.19, 153);
      enemyShot(r, f, angle + i * 0.19 + 0.095, 110);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const a = angle + (tau * i) / 4 + f.turn;
      r.dangers.push({
        x: i ? Math.cos(a) * 88 : 0,
        y: i ? Math.sin(a) * 88 : 0,
        life: 0.91,
        radius: i ? 39 : 55,
      });
    }
  }
}
function stepMobs(r, dt) {
  const radius = orbitRadius(r),
    n = orbitCount(r);
  r.orbit += dt * (r.fury > 0 ? 5.8 : 3.5);
  // Resolve contact against the orbit only inside a narrow annulus.
  for (const f of r.mobs) {
    if (f.hp <= 0) continue;
    const d = Math.sqrt(sqDist(f)) || 0.001;
    const hitRadius = f.boss ? 23 : f.elite ? 13 : 8;
    f.hit = Math.max(0, f.hit - dt);
    f.freeze = Math.max(0, f.freeze - dt);
    f.contact -= dt;
    if (f.contact <= 0) {
      if (r.hero.dash > 0 && d <= 34 + hitRadius) {
        hurtMob(r, f, 14, "#eeffff");
        f.contact = 0.18;
      } else if (Math.abs(d - radius) < hitRadius + 14) {
        const step = tau / n;
        const offset = Math.atan2(f.y, f.x) - r.orbit;
        if (
          Math.abs(offset - Math.round(offset / step) * step) * radius <
          18 + hitRadius
        ) {
          hurtMob(r, f, 6, elements[r.weapon]);
          f.contact = 0.205;
        }
      }
    }
    if (f.hp <= 0 || f.freeze > 0) continue;
    if (d < hitRadius + 10) {
      heroDamage(r, f.elite || f.boss ? 2 : 1);
      if (!f.boss) {
        hurtMob(r, f, r.cheat ? 19 : 2, "#f38d88");
        if (f.hp <= 0) continue;
        f.x *= 1 + 22 / d;
        f.y *= 1 + 22 / d;
      }
    }
    if (f.boss) {
      bossPattern(r, f, dt);
      const side = 38 * Math.sin(r.age * 1.28),
        speed = d > 155 ? 110 : d < 76 ? -48 : 21;
      f.x += ((-speed * f.x + side * f.y) * dt) / d;
      f.y += ((-speed * f.y - side * f.x) * dt) / d;
      f.x = Math.max(-270, Math.min(270, f.x));
      f.y = Math.max(-126, Math.min(126, f.y));
      continue;
    }
    if (f.elite && d < 253 && (f.shot -= dt) <= 0) {
      enemyShot(r, f, Math.atan2(-f.y, -f.x), 115);
      f.shot = 2.4;
    }
    const side = f.rush ? 0 : Math.sin(r.age * 3 + f.seed) * 17;
    f.x += ((-f.speed * f.x + side * f.y) * dt) / d;
    f.y += ((-f.speed * f.y - side * f.x) * dt) / d;
    if (Math.abs(f.x) > 395 || Math.abs(f.y) > 255) f.hp = 0;
  }
}
function stepShots(r, dt) {
  for (const b of r.blades) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.abs(b.x) > 342 || Math.abs(b.y) > 202) {
      b.life = 0;
      continue;
    }
    for (const f of r.mobs) {
      if (f.hp <= 0 || Math.abs(b.x - f.x) > 32 || Math.abs(b.y - f.y) > 32)
        continue;
      if (
        sqDist(f, b.x, b.y) > (f.boss ? 31 : f.elite ? 21 : 14) ** 2 ||
        b.hit.includes(f)
      )
        continue;
      hurtMob(r, f, 4, elements[0]);
      if (f.hp > 0) b.hit.push(f);
      if (--b.pierce <= 0) {
        b.life = 0;
        break;
      }
    }
  }
  for (const m of r.meteors)
    if (m.life <= 0) {
      areaAttack(r, m.x, m.y, m.radius, 8, elements[2]);
      novaEffect(r, m.x, m.y, m.radius, elements[2], "burst", 0.29);
      sparks(r, m.x, m.y, "#ffcc66", 7);
    }
  for (const b of r.bolts) {
    if (b.life <= 0) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (sqDist(b) < (r.hero.shield > 0 ? 33 : 14) ** 2) {
      heroDamage(r, 1);
      b.life = 0;
    }
  }
  for (const d of r.dangers)
    if (d.life <= 0) {
      if (sqDist(d) < d.radius * d.radius) heroDamage(r, 2);
      novaEffect(r, d.x, d.y, d.radius, "#ff4256", "burst", 0.32);
    }
}
function moveKnight(r, dt) {
  const h = r.hero;
  const [dx, dy] = moveDirection();
  const speed = (r.cheat ? 160 : 140) * (1 + r.stats.speed / 100);
  const dash = h.dash > 0;
  const x = dash ? h.dx * 670 : dx * speed,
    y = dash ? h.dy * 670 : dy * speed;
  h.run += ((x || y ? 1 : 0) - h.run) * Math.min(1, dt * 16);
  h.stride += dt * 15 * h.run;
  h.lean += (x / speed - h.lean) * Math.min(1, dt * 18);
  if (x) h.face = Math.sign(x);
  h.hit = Math.max(0, h.hit - dt);
  h.swing = Math.max(0, h.swing - dt);
  h.shield = Math.max(0, h.shield - dt);
  h.castTime = Math.max(0, h.castTime - dt);
  for (const k in r.cds) {
    const accelerated = r.buffs.frost && k !== "KeyF" && k !== "KeyJ";
    r.cds[k] = Math.max(0, r.cds[k] - dt * (accelerated ? 2 : 1));
  }
  h.cool = r.cds.Space;
  if (dash && (h.trailTimer -= dt) <= 0) {
    h.trail.push({ x: 0, y: 0, life: 0.135, face: h.face });
    h.trailTimer += 0.021;
  }
  const mx = x * dt,
    my = y * dt;
  shiftBattle(r, mx, my, dt);
}
function shiftBattle(r, mx, my, dt) {
  const h = r.hero;
  r.x += mx;
  for (const e of r.sigilFx) {
    e.x -= mx;
    e.y -= my;
  }
  r.y += my;
  for (const o of r.loot) {
    o.x -= mx;
    o.y -= my;
  }
  if (r.chest) {
    r.chest.x -= mx;
    r.chest.y -= my;
  }
  if (r.drake) {
    r.drake.x -= mx;
    r.drake.y -= my;
  }
  // Shift in the same pass as aging, including telegraphed impacts.
  for (const f of r.mobs) {
    f.x -= mx;
    f.y -= my;
  }
  for (const g of r.gems) {
    g.x -= mx;
    g.y -= my;
  }
  for (const group of [
    r.blades,
    r.meteors,
    r.bolts,
    r.dangers,
    r.effects,
    r.particles,
    h.trail,
  ]) {
    for (const o of group) {
      o.x -= mx;
      o.y -= my;
      o.life -= dt;
    }
  }
  for (const o of r.particles) {
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.vy += 170 * dt;
  }
}
function magnet(r, dt) {
  let alive = 0;
  for (const g of r.gems) {
    g.age += dt;
    const d = Math.sqrt(sqDist(g));
    const move = dt * (120 + g.age * 1070);
    if (d <= move + 8 || g.age > 1.36) {
      collect(r, g.value);
      continue;
    }
    g.x -= (g.x * move) / d;
    g.y -= (g.y * move) / d;
    r.gems[alive++] = g;
  }
  r.gems.length = alive;
}
function prune(group, field) {
  let alive = 0;
  for (const o of group) if (o[field] > 0) group[alive++] = o;
  group.length = alive;
}
function stepHorde(r, dt) {
  r.age += dt;
  r.streak -= dt;
  r.chime -= dt;
  r.fury -= dt;
  r.flash -= dt;
  r.quake -= dt;
  r.noticeTime -= dt;
  if (r.streak <= 0) {
    r.combo = 0;
    r.nextFury = 400;
  }
  moveKnight(r, dt);
  tickTalents(r, dt);
  updateLoot(r, dt);
  if (keys.has("KeyJ") || pointerSlash) castHorde(r, "KeyJ");
  waveStep(r, dt);
  stepCompanions(r, dt);
  stepVortices(r);
  stepMobs(r, dt);
  r.hero.dash = Math.max(0, r.hero.dash - dt);
  if (r.hero.hp > 0) {
    autoFire(r, dt);
    stepShots(r, dt);
    if (r.hero.hp > 0) magnet(r, dt);
  }
  // Contact can end a run in the same step that a meteor expires.
  // Always clean up before painting or saving the defeat screen.
  prune(r.mobs, "hp");
  for (const group of [
    r.blades,
    r.meteors,
    r.bolts,
    r.dangers,
    r.effects,
    r.particles,
    r.hero.trail,
  ])
    prune(group, "life");
  if (r.hero.hp <= 0) state("dead");
}
function advanceHorde(elapsed) {
  if (mode !== "ready" && mode !== "play") return;
  horde.animation += elapsed;
  if (mode === "ready") {
    horde.orbit += elapsed * 0.62;
    drawPortrait(horde);
    return;
  }
  const count = Math.ceil(elapsed * 60);
  for (let i = 0; i < count && mode === "play"; i++)
    stepHorde(horde, elapsed / count);
}
