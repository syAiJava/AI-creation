// Learned skills belong to the individual run. Passive bonuses are derived
// from ranks, never applied by repeatedly mutating stored base attributes.
function copyTree(tree, reset = false) {
  return {
    ranks: tree ? [...tree.ranks] : Array(15).fill(0),
    slots: tree ? [...tree.slots] : [-1, -1],
    cd: tree && !reset ? [...tree.cd] : Array(6).fill(0),
  };
}
let journeyTree = copyTree(),
  journeyFx = [];
const talentNodes = [
  ["淬锋", (n) => "所有攻击造成的伤害提高 " + 8 * n + "%。"],
  [
    "断罪斩",
    (n) =>
      "向目标突进，斩穿沿途敌人，造成 " +
      (inHorde ? 24 + 12 * n : 4 + 2 * n) +
      " 点基础伤害。命中时恢复" +
      (inHorde ? " 6% 最大生命。" : " 1 点生命。"),
    4,
  ],
  [
    "陨火",
    (n) => "锁定首领或最近的目标，引爆周边，造成 " + (inHorde ? 42 + 21 * n : 6 + 3 * n) + " 点基础伤害。",
    7,
  ],
  ["追猎", (n) => "对生命低于一半的敌人额外造成 " + n * 15 + "% 伤害。"],
  ["裁决", () => "攻击后生命不足 20% 的普通敌人将被处决。对首领额外造成 30% 伤害。"],
  ["寒息", (n) => "技能冷却缩减增加 " + 6 * n + " 个百分点。"],
  [
    "冰矛齐射",
    (n) =>
      "五根冰矛贯穿前方敌人，造成 " +
      (inHorde ? 17 + 8 * n : 2 + 2 * n) +
      " 点基础伤害并冻结 1.5 秒。首领冻结时间缩短。",
    5,
  ],
  [
    "霜狱",
    (n) =>
      "冻结周身敌人 " +
      (2 + n * 0.5) +
      " 秒，粉碎敌弹并造成 " +
      (inHorde ? 11 + 6 * n : 1 + 2 * n) +
      " 点基础伤害。首领冻结时间缩短。",
    8,
  ],
  ["碎冰", (n) => "命中冻结的敌人时，额外造成 " + n * 25 + "% 伤害。"],
  ["霜卫", () => "每次施放 E 或 C 的已学招式时，获得 1.4 秒无敌护盾。"],
  ["疾影", (n) => "移动速度提高 " + 6 * n + "%。" + (inHorde ? "拾取范围增加 " + 8 * n + "。" : "")],
  [
    "魂链",
    (n) =>
      "闪电依次跳向最多 " +
      (inHorde ? 6 + 6 * n : 2 + n) +
      " 个敌人，每次命中造成 " +
      (inHorde ? 12 + 8 * n : 2 + n) +
      " 点基础伤害。",
    4.5,
  ],
  [
    "雷牢",
    (n) =>
      "召唤持续雷阵，连续轰击同一区域 3 次，每次造成 " + (inHorde ? 13 + 6 * n : 1 + n) + " 点基础伤害。",
    7,
  ],
  ["战律", (n) => (inHorde ? "攻击速度" : "挥剑速度") + "提高 " + 10 * n + "%。"],
  ["回流", () => "每次施放 E 或 C 的已学招式时，其他招式与 K、L、R 的剩余冷却减少 1.5 秒。"],
];
const currentTree = () => (inHorde ? horde.tree : journeyTree);
const spellIndex = (i) => saveFormat.activeNodes.indexOf(i);
const spellIcon = (i) => Math.floor(i / 5) + (i % 5 === 2 ? 3 : 0);
const pointsUsed = (t) => t.ranks.reduce((s, n) => s + n, 0);
const available = (t) => saveFormat.earned(inHorde ? horde.level : level, !inHorde) - pointsUsed(t);
function talentDamage(t, f, damage) {
  const a = t.ranks;
  if (a[3] && f.hp < f.max * 0.5) damage *= 1 + 0.15 * a[3];
  if (a[8] && f.freeze > 0) damage *= 1 + 0.25 * a[8];
  if (a[4]) {
    if (f.boss) damage *= 1.3;
    else if (f.hp - damage < f.max * 0.2) damage = Math.max(damage, f.hp);
  }
  return damage;
}
function sigilHit(r, f, power, color, ice = 0) {
  if (f.hp <= 0) return;
  if (ice) {
    f.freeze = Math.max(f.freeze || 0, f.boss ? 0.65 : ice);
    if (!r) {
      f.wind = 0;
      f.action = null;
      f.timer = Math.max(f.timer, 0.5);
    }
  }
  if (r) hurtMob(r, f, power, color);
  else hitFoe(f, power, color);
}
function pulse(r, fx) {
  for (const f of r ? r.mobs : [...foes]) {
    if (sqDist(f, fx.x, fx.y) <= (fx.radius + (f.boss ? 21 : 6)) ** 2)
      sigilHit(r, f, fx.power, fx.color, fx.ice);
  }
}
function tickTalents(r, dt) {
  const tree = r ? r.tree : journeyTree,
    fx = r ? r.sigilFx : journeyFx;
  const delta = dt * (r?.buffs.frost ? 2 : 1);
  for (let i = 0; i < 6; i++) if (tree.cd[i] > 0) tree.cd[i] = Math.max(0, tree.cd[i] - delta);
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i];
    e.life -= dt;
    if (e.left && e.life <= e.left * 0.37) {
      e.left--;
      pulse(r, e);
      tone(122, 49, 0.11, 0.083);
      if (!r) finishHits();
    }
    if (e.life <= 0) fx.splice(i, 1);
  }
}
function talentSeconds(id) {
  const haste = inHorde ? horde.stats.haste / 100 : 0.06 * journeyTree.ranks[5];
  return talentNodes[id][2] * (1 - haste) * (inHorde && horde.cheat ? 0.55 : 1);
}
function castTalent(slot) {
  if (!["ready", "play"].includes(mode)) return;
  const t = currentTree(),
    id = t.slots[slot],
    idx = spellIndex(id);
  if (idx < 0) return openTalents();
  if (!t.ranks[id] || t.cd[idx] > 0) return;
  if (mode === "ready") {
    if (inHorde) startHorde();
    else state("play");
  }
  const r = inHorde ? horde : null,
    h = r ? r.hero : hero;
  const enemies = (r ? r.mobs : foes).filter((f) => f.hp > 0);
  const { x, y } = h;
  // One scan avoids sorting the whole horde on every cast.
  let target,
    closest = Infinity;
  for (const f of enemies) {
    const d = sqDist(f, x, y);
    if (f.boss && d < 320 ** 2) {
      target = f;
      break;
    }
    if (d < closest) {
      target = f;
      closest = d;
    }
  }
  const angle = target ? Math.atan2(target.y - y, target.x - x) : h.face < 0 ? Math.PI : 0;
  const rank = t.ranks[id],
    color = arenaCore.styles[Math.floor(id / 5)].color;
  const effects = r ? r.sigilFx : journeyFx;
  const add = (life, params) => {
    const fx = { x, y, id, life, duration: life, color, ...params };
    effects.push(fx);
    return fx;
  };
  h.face = h.attackFace = Math.cos(angle) >= 0 ? 1 : -1;
  h.castColor = color;
  h.castTime = 0.28;
  t.cd[idx] = talentSeconds(id);
  if (t.ranks[9]) h.shield = Math.max(h.shield, 1.4);
  if (t.ranks[14]) {
    for (let i = 0; i < 6; i++) if (i !== idx) t.cd[i] = Math.max(0, t.cd[i] - 1.5);
    if (r) for (const k of ["KeyK", "KeyL", "KeyR"]) r.cds[k] = Math.max(0, r.cds[k] - 1.5);
    else cooldowns = cooldowns.map((n) => Math.max(0, n - 1.5));
  }
  if (id === 1) {
    const length = r ? 142 : 97,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    let hits = 0;
    for (const f of enemies) {
      const d = Math.min(length, Math.max(0, (f.x - x) * dx + (f.y - y) * dy));
      if (sqDist(f, x + dx * d, y + dy * d) < (f.boss ? 61 : 42) ** 2) {
        hits++;
        sigilHit(r, f, r ? 24 + 12 * rank : 4 + 2 * rank, color);
      }
    }
    const end = { x: x + length * dx, y: y + length * dy };
    if (r) shiftBattle(r, end.x, end.y, 0);
    else {
      bound(end);
      Object.assign(h, end);
    }
    const startX = h.x - end.x + x,
      startY = h.y - end.y + y;
    add(0.4, { x: startX, y: startY, dx: end.x - x, dy: end.y - y });
    if (hits) {
      h.hp = Math.min(r ? r.stats.health : 10, h.hp + (r ? Math.ceil(r.stats.health * 0.06) : 1));
      if (!r) hud();
    }
    h.hit = Math.max(h.hit, 0.29);
    h.swing = 0.29;
    tone(595, 85, 0.21);
  } else if (id === 6) {
    const reach = r ? 370 : 390;
    for (let j = -2; j <= 2; j++) add(0.41, { a: angle + j * 0.215, reach });
    for (const f of enemies) {
      const dx = f.x - x,
        dy = f.y - y;
      for (let j = -2; j <= 2; j++) {
        const a = angle + j * 0.215,
          cos = Math.cos(a),
          sin = Math.sin(a);
        const d = dx * cos + dy * sin;
        if (d >= -8 && d <= reach && Math.abs(dx * sin - dy * cos) < (f.boss ? 36 : 17)) {
          sigilHit(r, f, r ? 17 + 8 * rank : 2 + 2 * rank, color, 1.5);
          break;
        }
      }
    }
    tone(500, 1760, 0.2);
  } else if (id === 11) {
    let from = h;
    for (let j = 0; j < (r ? 6 + 6 * rank : 2 + rank) && enemies.length; j++) {
      const f = enemies.reduce((a, b) => (sqDist(a, from.x, from.y) < sqDist(b, from.x, from.y) ? a : b));
      if (j && sqDist(f, from.x, from.y) > 212 ** 2) break;
      enemies.splice(enemies.indexOf(f), 1);
      add(0.4, { x: from.x, y: from.y, dx: f.x - from.x, dy: f.y - from.y });
      from = { x: f.x, y: f.y };
      sigilHit(r, f, r ? 12 + 8 * rank : 2 + rank, color);
    }
    tone(825, 72, 0.28);
  } else {
    const center = id === 7 || !target ? h : target;
    const fx = add(id === 12 ? 1.11 : 0.58, {
      x: center.x,
      y: center.y,
      radius: id === 7 ? (r ? 210 : 162) : id === 2 ? (r ? 117 : 78) : r ? 123 : 93,
      power:
        id === 7
          ? r
            ? 11 + 6 * rank
            : 1 + 2 * rank
          : id === 2
            ? r
              ? 42 + 21 * rank
              : 6 + 3 * rank
            : r
              ? 13 + 6 * rank
              : 1 + rank,
      left: id === 12 ? 2 : 0,
      ice: id === 7 ? 2 + rank * 0.5 : 0,
    });
    pulse(r, fx);
    if (id === 7) {
      if (r) r.bolts.length = 0;
      else shots = [];
    }
    if (r && id === 2) r.quake = 0.22;
    tone(id === 7 ? 1400 : 240, 72, 0.38);
  }
  if (r) {
    banner(r, talentNodes[id][0], color, 1, 0.8);
    prune(r.mobs, "hp");
    updateBattleUI();
    saveArena();
  } else {
    finishHits();
    showCooldowns();
  }
  updateTalentBar();
}
function drawSigils(r) {
  for (const e of r ? r.sigilFx : journeyFx) {
    const q = 1 - e.life / e.duration;
    c.save();
    c.translate(e.x, e.y);
    c.globalAlpha = Math.min(1, (1 - q) * 3);
    if (e.id === 1 || e.id === 11) {
      paintBolt(c, 0, 0, e.dx, e.dy, e.color, e.id === 1 ? 13 : 4, e.id === 11 ? 7 : 1);
    } else if (e.id === 6) {
      c.rotate(e.a);
      const x = e.reach * Math.min(1, q * 2.4);
      paintBolt(c, Math.max(0, x - 190), 0, x, 0, e.color, 6, 1);
      c.fillStyle = "#d7faff";
      c.beginPath();
      c.moveTo(x + 16, 0);
      c.lineTo(x - 10, -6);
      c.lineTo(x - 10, 6);
      c.fill();
    } else {
      const p = e.id === 12 ? (q * 3) % 1 : q;
      paintSeal(c, e.radius, e.color, p);
      if (e.id !== 7)
        paintBolt(c, e.id === 2 ? 94 : -44, -220, 0, 0, e.color, e.id === 2 ? 22 : 8, e.id === 2 ? 1 : 8);
    }
    c.restore();
  }
}
