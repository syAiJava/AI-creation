// The six columns total exactly 1,000. Reserves can replace losses quickly
// without asking a mobile GPU to skin a thousand enemies at once.
const surgeTotals = [72, 108, 142, 178, 218, 282];
const fieldKits = [
  [-4.3, -9],
  [5, -8],
  [-3, 0],
  [4.6, -14],
  [-5, 2],
  [0, -6.5],
];
const surgeCards = [
  { id: "arc", name: "雷电接力", desc: "每 4 次爆头向附近 4 名敌人放电。", icon: "bolt" },
  { id: "nova", name: "震荡弹头", desc: "每 8 次命中引爆一次范围冲击。", icon: "fire" },
  { id: "breach", name: "破甲弹", desc: "对头盔伤害翻倍，击碎时引爆护甲。", icon: "pierce" },
  { id: "vortex", name: "霜爆核心", desc: "释放脉冲时引爆范围内的普通感染者。", icon: "pulse" },
];
function surgeWave(g) {
  const w = g.wave;
  g.squad = 0;
  g.danger = null;
  g.strikeIn = w === 1 ? 12 : g.assisted ? 6.12 : 8.2;
  g.flank = 0;
  g.strain = 0;
  g.reinforce = 0;
  const [x, z] = fieldKits[(w - 1) % fieldKits.length];
  g.beacon = { x, z, active: true };
  // Landmark bosses bookend the two halves. The last guardian sheds its
  // visor under sustained fire and can call down its own ground strike.
  if (w % 3 === 0) {
    const chief = (g.boss = g.spawn(4, ...g.pickEntry(true)));
    chief.hp = chief.max = Math.round(chief.max * (w % 6 === 0 ? 1.65 : 0.78));
    chief.plate = chief.plateMax = w % 6 === 0 ? 520 : 260;
    chief.fury = false;
  }
  if (w === 1) {
    for (const [x, z, t] of [
      [0, -4.8, 0],
      [-1.65, -2.4, 0],
      [2.16, -1.32, 5],
      [-3.23, 0.58, 5],
      [0.25, 0.33, 0],
      [3, 2.33, 0],
    ])
      g.spawn(t, x, z);
  }
  const size = (g.assisted ? 38 : 28) + Math.min(33, 5 * (w - 1));
  // Stagger the opening ranks across the road. A clear firing lane is
  // worth seeking out for piercing shots and chain reactions.
  for (let i = 0; i < size; i++) {
    const col = i % 8;
    const t = g.rng();
    const armor = w < 2 ? 0 : g.assisted ? Math.min(0.3, 0.063 * w) : 0.042;
    const kind = t < armor ? 2 : t < armor + 0.076 ? 5 : t < armor + 0.27 ? 1 : 0;
    const x = (col - 3.5) * 2.27 + g.rng() - 0.5,
      z = 4.3 + ((i / 8) | 0) * 2.26 + g.rng() * 1.5;
    if (Math.hypot(g.player.x - x, g.player.z - z) < 6) g.spawn(kind, ...g.pickEntry(true));
    else g.spawn(kind, x, z);
  }
  g.spawnIn = 0.86;
}
function feedSurge(g) {
  const w = g.wave;
  const limit = Math.min(108, (g.assisted ? 49 : 34) + w * 10);
  const alive = g.remaining - g.queued;
  const room = limit - alive;
  if (!g.queued || room <= 0 || (g.spawnIn > 0 && alive >= 16)) return;
  const wing = ++g.squad % 3 === 0;
  const count = Math.min(room, g.queued, (wing ? 13 : 9) + Math.min(w, 9));
  const p = g.player;
  const side = Math.floor(g.squad / 3) % 2 ? 1 : -1;
  // Pick the lateral entry furthest from the player on the selected wing.
  const sideZ = p.z > 0 ? -5.5 : 8;
  const sideX = (Math.abs(17.6 * side - p.x) < 4 ? -side : side) * 17.6;
  if (wing) g.flank = 1.31;
  for (let i = 0; i < count; i++) {
    if (!wing) {
      g.spawnNext(g.squad < 3);
      continue;
    }
    const id = w >= 2 && (i === 0 || (g.assisted && i % 5 === 2)) ? 2 : i % 5 === 1 ? 5 : i % 3 ? 1 : 0;
    g.spawn(id, sideX - Math.sign(sideX) * Math.floor(i / 5) * 1.06, sideZ + ((i % 5) - 2) * 1.18);
  }
  g.spawnIn = wing ? 1.61 : 1.23;
}
function discharge(g, pos, count, radius, power, color) {
  const near = [];
  for (const e of g.enemies) {
    if (e.dead) continue;
    const d = (e.x - pos[0]) ** 2 + (e.z - pos[2]) ** 2;
    if (d <= radius * radius) near.push({ e, d });
  }
  near.sort((a, b) => a.d - b.d);
  let prev = pos;
  for (const { e } of near.slice(0, count)) {
    const v = point(e.pose.torso, 0, 0.399, 0);
    g.arcs.push({ a: prev, b: v, t: 0.23, hue: color, spin: g.cosmetic() * TAU });
    g.wound(e, power, "blast", v, unit(sub(v, pos)), 12);
    prev = v;
  }
  if (g.arcs.length > 36) g.arcs.splice(0, g.arcs.length - 36);
  if (near.length) g.event("arc");
}
function pulseRing(g, x, z, r, color) {
  if (g.rings.length >= 12) g.rings.shift();
  g.rings.push({ x, z, r, color, t: 0.47 });
}
function updateSurge(g, dt) {
  const p = g.player;
  g.flank = Math.max(0, g.flank - dt);
  g.reinforce = Math.max(0, g.reinforce - dt);
  const kit = g.beacon;
  if (kit?.active && Math.hypot(p.x - kit.x, p.z - kit.z) < 1.5) {
    kit.active = false;
    g.reinforce = 1.65;
    p.hp = Math.min(p.hp + 35, p.maxHp);
    p.charge = 100;
    p.pulseCd = 0;
    p.invul = Math.max(p.invul, 1.25);
    p.ammo = guns.map((_, i) => g.capacity(i));
    p.reload = 0;
    pulseRing(g, kit.x, kit.z, 10, "25dfff");
    discharge(g, [kit.x, 1.7, kit.z], 13, 10, 175, "5dfaff");
    g.event("heal");
    g.crates++;
  }
  if (g.remaining <= 0) {
    g.danger = null;
    return;
  }
  const boss = g.boss;
  if (boss?.hp > 0 && !boss.fury && boss.hp / boss.max < 0.46) {
    boss.fury = true;
    g.strikeIn = Math.min(g.strikeIn, 0.5);
    g.spawnIn = 0;
    boss.frozen = 0;
    g.event("boom");
    pulseRing(g, boss.x, boss.z, 5, "ff4828");
  }
  // A stationary player can evade by stepping out or dashing. Every strike
  // locks its world coordinates well before the impact and can kill enemies.
  if (g.danger) {
    const hit = g.danger;
    hit.t -= dt;
    if (hit.t <= 0) {
      g.danger = null;
      pulseRing(g, hit.x, hit.z, hit.r, "ff6432");
      g.spray([hit.x, 0.18, hit.z], [0, 1, 0], "blast", 39);
      g.event("boom");
      g.shakeAmount = Math.max(0.012, g.shakeAmount);
      if ((hit.x - p.x) ** 2 + (hit.z - p.z) ** 2 < hit.r ** 2 && !p.dash) {
        // Consecutive missed warnings reward breaking out of a stationary lock.
        g.damage(hit.damage + Math.min(12, 6 * g.strain++), hit.x, hit.z);
      } else {
        g.evades++;
        g.strain = 0;
        g.score += 350;
        p.charge = Math.min(100, p.charge + 25);
      }
      if (g.mode === "play") g.splash(hit.x, hit.z, hit.r + 0.58, 166);
      g.strikeIn = hit.boss ? 5.36 : g.assisted ? 8.26 : 10.7;
    }
  } else if ((g.strikeIn -= dt) <= 0 && g.wave > 1) {
    const boss = g.boss?.hp > 0;
    const lead = boss ? 1.85 : 2.18;
    g.danger = { x: p.x, z: p.z, t: lead, life: lead, r: boss ? 3.43 : 2.68, damage: boss ? 29 : 19, boss };
    g.event("alert");
  }
}
