// One treasure per front. A player can dash into it to choose when the
// companion joins. In overdrive the chest also flies home after six seconds.
const companions = [
  {
    name: "翠岚龙",
    attack: "贯穿光束",
    cd: 0.74,
    tint: {},
    light: "94,255,174",
  },
  {
    name: "霜羽龙",
    attack: "冰晶脉冲",
    cd: 1.35,
    tint: { e: "t", f: "u", h: "a", y: "w" },
    light: "85,216,255",
  },
  {
    name: "炎翼龙",
    attack: "烈焰漩涡",
    cd: 1.19,
    tint: { e: "c", f: "x", h: "g", y: "y" },
    light: "255,128,42",
  },
];
const coffer = [
  "...kkkkkkkkkkk...",
  "..kggyyyyyyyggk..",
  ".kgygggggggggygk.",
  ".kgocccccccccogk.",
  ".kgoxxxxxxxxmogk.",
  "kgggkkkkkkkkkgggk",
  "kyyyyyyygyyyyyyyk",
  "kgggggkwwwkgggggk",
  ".kgxxkgyyygkxxgk.",
  ".kgcckgkkkgkccgk.",
  ".kgookgyyygkoogk.",
  ".kgxxxkkkkkxxxgk.",
  ".kgggggggggggggk.",
  "..kkkkkkkkkkkkk..",
];
const hatchling = [
  ".....kk....k.....",
  ".....kyk..kyk....",
  ".....kgkkkggk....",
  "....kfehhhehekk..",
  "....keehhhheekk..",
  "....kfeeeekkeekk.",
  "....kfeeewkkeeeek",
  "....kffeeegkyyyyk",
  "....kfeeeeeeejjk.",
  ".k..kfeeeyyykkk..",
  "khkkfeeeejyk.....",
  "keeefeefejjk.....",
  ".kfffffeekkk.....",
  "..kkkkkekk.......",
  ".......kk........",
];
const drakeWing = [
  "kk........",
  "khkk......",
  ".keekk....",
  ".kheefk...",
  "..keeefk..",
  "..khheefk.",
  "...kfeeefk",
  "....kfeefk",
  "......kkk.",
];
for (const d of companions) {
  d.body = tintSprite(hatchling, d.tint);
  d.wing = tintSprite(drakeWing, d.tint);
}
function summon(r) {
  const t = r.chest,
    kind = r.biome;
  const d = companions[kind],
    color = fronts[kind].color;
  r.chest = null;
  r.drake = {
    x: t.x,
    y: t.y,
    kind,
    face: t.x > 0 ? -1 : 1,
    life: 12,
    cd: 0.24,
  };
  r.hero.hp = Math.min(r.stats.health, r.hero.hp + 20);
  r.charge = Math.min(100, r.charge + 30);
  sparks(r, t.x, t.y, "#ffdc72", 26);
  novaEffect(r, t.x, t.y, 66, color, "level", 0.48);
  banner(r, d.name + " · " + d.attack, color, 3, 1.85);
  tone(432, 1160, 0.23);
  tone(640, 1720, 0.27, 0.059);
}
function dragonStrike(r, d) {
  const color = fronts[d.kind].color;
  const target = r.boss || nearestEnemy(r, d.x, d.y);
  if (!target) return;
  const dx = target.x - d.x,
    dy = target.y - d.y;
  const len = Math.hypot(dx, dy) || 1;
  d.face = dx < 0 ? -1 : 1;
  if (d.kind === 0) {
    const ux = dx / len,
      uy = dy / len;
    for (const f of r.mobs) {
      const x = f.x - d.x,
        y = f.y - d.y;
      if (x * ux + y * uy > 0 && Math.abs(x * uy - y * ux) < (f.boss ? 33 : 17))
        hurtMob(r, f, 9, color);
    }
    r.effects.push({
      kind: "ray",
      x: d.x,
      y: d.y,
      color,
      angle: Math.atan2(dy, dx),
      life: 0.26,
      duration: 0.26,
    });
  } else if (d.kind === 1) {
    areaAttack(r, 0, 0, 153, 5, color, 1.6);
    for (const b of r.bolts) if (sqDist(b) < 153 * 153) b.life = 0;
    novaEffect(r, 0, 0, 153, color, "frost", 0.5);
  } else {
    r.effects.push({
      kind: "vortex",
      x: target.x,
      y: target.y,
      color,
      life: 1.06,
      duration: 1.06,
      next: 1.06,
    });
  }
}
function stepCompanions(r, dt) {
  if (r.age >= r.nextChest) {
    r.nextChest = Infinity;
    const [x, y] = moveDirection();
    const moving = !!(x || y);
    const a = moving ? Math.atan2(y, x) : r.wave * 2.4 - 0.35;
    r.chest = {
      x: Math.cos(a) * 125,
      y: Math.sin(a) * (moving ? 125 : 94),
      age: 0,
    };
    banner(r, "金色宝箱 · 靠近召唤灵龙", "#ffe694", 3, 2);
    tone(805, 953, 0.19, 0.09);
  }
  const t = r.chest;
  if (t) {
    t.age += dt;
    const dist = Math.hypot(t.x, t.y);
    const speed =
      t.pulling || (r.cheat && t.age >= 6)
        ? Math.max(410, dist * 6)
        : dist < r.stats.reach + 12
          ? 190
          : 0;
    if (dist <= 28 + speed * dt) summon(r);
    else {
      t.x -= (speed * dt * t.x) / dist;
      t.y -= (speed * dt * t.y) / dist;
    }
  }
  const d = r.drake;
  if (!d) return;
  d.life -= dt;
  if (d.life <= 0) {
    sparks(r, d.x, d.y, fronts[d.kind].color, 10);
    r.drake = null;
    return;
  }
  // A springy escort offset keeps wings clear of the player's hitbox.
  const targetX = -r.hero.face * 38 + Math.sin(r.age * 2.1) * 7;
  const targetY = -30 + Math.sin(r.age * 4.7) * 5;
  d.x += (targetX - d.x) * Math.min(1, dt * 9);
  d.y += (targetY - d.y) * Math.min(1, dt * 9);
  if ((d.cd -= dt) <= 0) {
    dragonStrike(r, d);
    d.cd += companions[d.kind].cd;
  }
}
function stepVortices(r) {
  for (const e of r.effects) {
    if (e.kind !== "vortex" || e.life > e.next) continue;
    e.next -= 0.24;
    areaAttack(r, e.x, e.y, 61, 4.5, e.color);
    sparks(r, e.x, e.y, "#ff9433", 4);
  }
}
function drawCompanion(r) {
  const t = r.chest;
  if (t) {
    const clamp = Math.max(1, Math.abs(t.x) / 285, Math.abs(t.y) / 117);
    const x = t.x / clamp,
      y = t.y / clamp;
    const bob = Math.sin(r.animation * 6) * 3;
    glow(x, y, 36, "255,185,40", 0.76);
    if (clamp === 1) {
      shadow(x, y + 13, 19);
      ring(x, y, 25, "#ffd76c", 1.5, r.animation * 3, r.animation * 3 + 4.6);
      sprite(coffer, x, y + 10 + bob, 1.85);
    } else sprite(coffer, x, y + 7, 1.12);
    c.save();
    c.translate(x, y);
    if (clamp > 1) c.rotate(Math.atan2(y, x) - Math.PI / 2);
    const off = clamp > 1 ? 14 : -33 + bob;
    path(
      "#4f281a",
      [
        [-6, off],
        [0, off + 5],
        [6, off],
      ],
      5,
    );
    path(
      "#ffe668",
      [
        [-6, off],
        [0, off + 5],
        [6, off],
      ],
      3,
    );
    c.restore();
  }
  const d = r.drake;
  if (!d) return;
  const model = companions[d.kind];
  c.save();
  c.translate(d.x, d.y);
  c.scale(d.face, 1);
  glow(0, 0, 31, model.light, 0.49);
  c.globalAlpha = Math.min(1, d.life * 2);
  const flap = Math.sin(r.animation * 16);
  sprite(model.body, 0, 12 + flap, 1.75);
  c.translate(-6, 3 + flap);
  c.rotate(flap * 0.54 - 0.19);
  sprite(model.wing, -6, 2, 1.7);
  c.restore();
}
function drawDragonSpell(e, t) {
  if (e.kind === "ray") {
    c.rotate(e.angle);
    const half = 11 * (1 - t);
    for (const [w, col] of [
      [half * 1.6, "#39ffaa4d"],
      [half, "#86ffb0"],
      [half * 0.44, "#fff"],
    ]) {
      facet(col, [
        [0, 0],
        [24, -w],
        [435, -w],
        [435, w],
        [24, w],
      ]);
    }
  } else {
    const rad = 61 * Math.min(1, 0.38 + t * 5);
    glow(0, 0, 66, "255,67,11", 0.44);
    for (let j = 0; j < 4; j++) {
      const angle = t * 6 + (j * tau) / 4;
      ring(0, 0, rad, "#ff6336", 4, angle, angle + 1.28);
      ring(0, 0, rad * 0.94, "#ffdc70", 2, angle, angle + 1.03);
      ring(0, 0, rad * 0.6, "#ff922abb", 3, angle, angle + 0.95);
    }
  }
}
