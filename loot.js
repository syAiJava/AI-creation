// The arena uses a single derived stat sheet for damage, movement and the
// equipment preview. Gear and timed bonuses never mutate the base values.
const attributes = {
  attack: ["攻击力", 1, ""],
  health: ["生命上限", 0.38, ""],
  armor: ["伤害减免", 2.2, "%"],
  rate: ["攻速加成", 1.47, "%"],
  crit: ["暴击率", 2, "%"],
  critPower: ["暴击伤害", 0.52, "%"],
  haste: ["技能冷却缩减", 1.72, "%"],
  speed: ["移速加成", 1.44, "%"],
  reach: ["拾取范围", 0.42, ""],
};
const rarities = [
  { name: "精良", color: "#68ebbc" },
  { name: "稀有", color: "#77c6ff" },
  { name: "史诗", color: "#d8a1ff" },
  { name: "传说", color: "#ffca69" },
];
const gearSlots = ["武器", "护甲", "战靴", "饰品"];
const blueprints = [
  [
    ["破晓之剑", "attack", "crit"],
    ["疾风双刃", "attack", "rate"],
    ["烬火巨斧", "attack", "critPower"],
  ],
  [
    ["山岳重甲", "health", "armor"],
    ["荆棘战衣", "health", "attack"],
    ["灵泉法袍", "health", "haste"],
  ],
  [
    ["流云长靴", "speed", "rate"],
    ["星轨战靴", "speed", "reach"],
    ["雾行短靴", "speed", "haste"],
  ],
  [
    ["鹰眼指环", "crit", "critPower"],
    ["时光吊坠", "haste", "attack"],
    ["聚宝星坠", "reach", "health"],
  ],
];
const affixBase = {
  attack: 12,
  health: 32,
  armor: 7,
  rate: 9,
  crit: 6,
  critPower: 23,
  haste: 7,
  speed: 7,
  reach: 28,
};
const boosters = [
  {
    key: "rage",
    name: "狂战药剂",
    short: "狂战",
    desc: "攻击力 +60%",
    color: "#ff7c76",
    duration: 9,
  },
  {
    key: "wind",
    name: "疾风之羽",
    short: "疾风",
    desc: "攻速 +45% · 移速 +25%",
    color: "#7dffd1",
    duration: 9,
  },
  {
    key: "luck",
    name: "暴击星辉",
    short: "必暴",
    desc: "攻击必定暴击",
    color: "#ffdf79",
    duration: 7,
  },
  {
    key: "frost",
    name: "冰蓝沙漏",
    short: "急速",
    desc: "技能冷却加快一倍",
    color: "#9ee5ff",
    duration: 8,
  },
  {
    key: "ward",
    name: "守护圣果",
    short: "守护",
    desc: "回复 35% 生命 · 免伤 · 怒气翻倍",
    color: "#e6b0ff",
    duration: 6,
  },
];
function initLoot(r) {
  r.tree = copyTree();
  r.sigilFx = [];
  r.gear = gearSlots.map(() => ({ worn: null, spares: [], auto: true }));
  r.loot = [];
  r.buffs = {};
  r.shards = 0;
  r.gearCount = 0;
  r.potionCount = 0;
  r.gearAt = 2.45;
  r.potionAt = 1.15;
  r.gainTime = 0;
  r.statTime = 0;
  r.lastSlot = 0;
  r.stats = deriveStats(r);
  r.hero.hp = r.stats.health;
}
function affix(item, key) {
  return Math.round((item.mods[key] || 0) * (1 + item.rank * 0.12));
}
function gearScore(item) {
  if (!item) return 0;
  let sum = 0;
  for (const key in item.mods) sum += affix(item, key) * attributes[key][1];
  return Math.round(sum);
}
function deriveStats(r, replacement = null) {
  const s = {
    attack: 100 + 3 * (r.level - 1),
    health: 100 + 10 * (r.level - 1),
    armor: 0,
    rate: Math.min(35, 2 * (r.level - 1)),
    crit: 5,
    critPower: 160,
    haste: 0,
    speed: 0,
    reach: 46,
    score: 0,
  };
  r.gear.forEach(({ worn }, i) => {
    const item = replacement?.slot === i ? replacement : worn;
    if (!item) return;
    for (const key in item.mods) s[key] += affix(item, key);
    s.score += gearScore(item);
  });
  const ranks = r.tree?.ranks ?? Array(15).fill(0);
  s.haste += 6 * ranks[5];
  s.speed += 6 * ranks[10];
  s.reach += 8 * ranks[10];
  s.rate += 10 * ranks[13];
  s.attack = Math.round(
    s.attack *
      (1 + 0.08 * ranks[0]) *
      (r.cheat ? 1.6 : 1) *
      (r.buffs.rage ? 1.6 : 1),
  );
  if (r.buffs.wind) {
    s.rate += 45;
    s.speed += 25;
  }
  s.armor = Math.min(60, s.armor);
  s.crit = r.buffs.luck ? 100 : Math.min(100, s.crit);
  s.haste = Math.min(55, s.haste);
  s.speed = Math.min(70, s.speed);
  s.rate = Math.min(160, s.rate);
  return s;
}
function refreshStats(r, levelUp = false) {
  const old = r.stats;
  r.stats = deriveStats(r);
  // Changing armor keeps the same health percentage, so swapping it back
  // and forth cannot be used for free healing. Level-ups grant actual HP.
  if (r.cheat) r.hero.hp = r.stats.health;
  else if (levelUp)
    r.hero.hp = Math.min(
      r.stats.health,
      r.hero.hp + r.stats.health - old.health + 10,
    );
  else if (old.health !== r.stats.health)
    r.hero.hp *= r.stats.health / old.health;
}
// Personal XP, equipment and healing follow the same rules in a solo run
// and in a server settlement. Screen effects belong to the solo callback.
function awardExperience(r, n, onLevel) {
  r.xp += n;
  while (r.xp >= r.need) {
    r.xp -= r.need;
    r.level++;
    r.need = Math.min(1250, r.need + 62);
    const oldHealth = r.stats.health,
      hp = Math.ceil(r.hero.hp);
    refreshStats(r, true);
    r.charge = Math.min(100, r.charge + 8);
    onLevel?.(oldHealth, Math.ceil(r.hero.hp) - hp);
  }
}
function rollGear(r, boss = false) {
  const serial = r.gearCount++;
  // Offer each slot before rolling the first duplicates.
  const slot = serial < 4 ? serial : Math.floor(Math.random() * 4);
  const variant = Math.floor(Math.random() * 3);
  const roll = Math.random();
  const quality = boss
    ? roll < 0.6
      ? 3
      : 2
    : roll < 0.07
      ? 3
      : roll < 0.29
        ? 2
        : roll < 0.66
          ? 1
          : 0;
  const [name, primary, second] = blueprints[slot][variant];
  const level = r.level + (boss ? 2 : 0);
  const mods = {};
  const keys = [primary, second];
  const extra = Object.keys(attributes).filter((k) => !keys.includes(k));
  const count = [2, 3, 3, 4][quality];
  while (keys.length < count)
    keys.push(extra.splice(Math.floor(Math.random() * extra.length), 1)[0]);
  keys.forEach((key, i) => {
    const growth =
      key === "health" || key === "attack"
        ? 1 + 0.025 * Math.min(80, level)
        : 1 + 0.008 * Math.min(32, level);
    const scale =
      (1 + quality * 0.2) * growth * (i === 0 ? 1.24 : i === 1 ? 0.94 : 0.72);
    mods[key] = Math.max(
      1,
      Math.round(affixBase[key] * scale * (0.9 + Math.random() * 0.2)),
    );
  });
  return { slot, variant, level, name, quality, rank: 0, mods };
}
const enhanceCost = (item) => 2 + item.rank * 2;
const recycleValue = (item) => 1 + item.quality + item.rank * (item.rank + 1);
function stashItem(r, item, keepEnhanced = false) {
  const stash = r.gear[item.slot].spares;
  stash.push(item);
  stash.sort((a, b) => gearScore(b) - gearScore(a));
  if (stash.length > 4) {
    // Raids settle before the inventory can be opened. Keep upgraded
    // equipment even when its score falls behind higher-level drops.
    const index = keepEnhanced ? stash.findLastIndex((g) => !g.rank) : -1;
    const overflow = stash.splice(index, 1)[0];
    r.shards += recycleValue(overflow);
    return overflow;
  }
}
function gainMessage(r, text, color) {
  r.gainTime = 2.45;
  r.gainText = text;
  r.gainColor = color;
}
function equipDrop(r, item, keepEnhanced = false) {
  const slot = r.gear[item.slot];
  const change =
    !slot.worn ||
    (slot.auto &&
      gearScore(item) > gearScore(slot.worn) &&
      !(
        keepEnhanced &&
        slot.worn.rank &&
        slot.spares.length === 4 &&
        slot.spares.every((g) => g.rank)
      ));
  let overflow;
  if (change) {
    if (slot.worn) overflow = stashItem(r, slot.worn, keepEnhanced);
    slot.worn = item;
    refreshStats(r);
  } else overflow = stashItem(r, item, keepEnhanced);
  r.lastSlot = item.slot;
  const text =
    (change ? "已穿戴" : overflow === item ? "已分解" : "已入包") +
    " · " +
    rarities[item.quality].name +
    " " +
    item.name;
  gainMessage(
    r,
    text + (overflow ? "  ◆+" + recycleValue(overflow) : ""),
    rarities[item.quality].color,
  );
  r.gainDetails = Object.keys(item.mods)
    .slice(0, 2)
    .map((k) => attributes[k][0] + " +" + affix(item, k) + attributes[k][2])
    .join("  ");
  return change ? "worn" : overflow === item ? "recycled" : "bag";
}
function wearSpare(r, item) {
  const slot = r.gear[item.slot];
  const idx = slot.spares.indexOf(item);
  if (idx < 0) return;
  const old = slot.worn;
  slot.spares.splice(idx, 1);
  slot.worn = item;
  if (old) stashItem(r, old);
  slot.auto = false;
  refreshStats(r);
}
function enhance(r, index) {
  const item = r.gear[index].worn;
  if (!item || item.rank >= 5 || r.shards < enhanceCost(item)) return;
  r.shards -= enhanceCost(item);
  item.rank++;
  refreshStats(r);
}
function recycle(r, item) {
  const spare = r.gear[item.slot].spares;
  const idx = spare.indexOf(item);
  if (idx < 0) return;
  spare.splice(idx, 1);
  r.shards += recycleValue(item);
}
function drink(r, b) {
  r.buffs[b.key] = b.duration;
  if (b.key === "ward")
    r.hero.hp = Math.min(
      r.stats.health,
      r.hero.hp + Math.ceil(r.stats.health * 0.35),
    );
  refreshStats(r);
  banner(r, b.name + " · " + b.desc, b.color, 2, 1.65);
}
function toss(r, f, gear, boost) {
  // Nudge edge kills into the playable area. Loot remains tied to the world.
  const distance = Math.sqrt(sqDist(f));
  let angle = Math.atan2(f.y, f.x),
    x,
    y;
  // Keep a newly dropped item's label clear of nearby pickups.
  for (let tries = 0; tries < 10; tries++) {
    const radius = Math.min(
      Math.max(90, distance),
      Math.min(223, 104 / Math.max(0.01, Math.abs(Math.sin(angle)))),
    );
    x = Math.cos(angle) * radius;
    y = Math.sin(angle) * radius;
    if (
      r.loot.every((o) => sqDist(o, x, y) > 66 * 66) &&
      (!r.chest || sqDist(r.chest, x, y) > 64 * 64)
    )
      break;
    angle += 2.4;
  }
  r.loot.push({ x, y, gear, boost, age: 0, pulling: false });
}
function dropLoot(r, f) {
  // Rate-limit drops instead of rolling per kill, even during screen clears.
  if (f.boss || (r.age >= r.gearAt && (f.elite || r.age > r.gearAt + 0.5))) {
    toss(r, f, rollGear(r, !!f.boss), null);
    r.gearAt = r.age + 5.2 + Math.random() * 1.2;
    if (f.boss) r.shards += 4;
  }
  if (r.age >= r.potionAt) {
    const b = boosters[r.potionCount++ % boosters.length];
    toss(r, f, null, b);
    r.potionAt = r.age + 4.4 + Math.random() * 0.8;
  }
}
function takeLoot(r, o) {
  if (o.gear) {
    equipDrop(r, o.gear);
    tone(660, 1320, 0.16, 0.085);
    novaEffect(r, 0, 0, 43, rarities[o.gear.quality].color, "level", 0.32);
  } else {
    drink(r, o.boost);
    tone(454, 922, 0.2, 0.09);
    sparks(r, 0, 0, o.boost.color, 16);
  }
}
function updateLoot(r, dt) {
  r.gainTime -= dt;
  r.statTime -= dt;
  for (const key in r.buffs) {
    r.buffs[key] -= dt;
    if (r.buffs[key] <= 0) {
      delete r.buffs[key];
      refreshStats(r);
    }
  }
  let left = 0;
  for (const o of r.loot) {
    o.age += dt;
    const dist = Math.sqrt(sqDist(o));
    if (dist < r.stats.reach || (r.cheat && o.age > 3.3)) o.pulling = true;
    if (o.pulling) {
      const move = Math.max(480, dist * 8) * dt;
      if (dist < move + 18) {
        takeLoot(r, o);
        continue;
      }
      o.x -= (o.x / dist) * move;
      o.y -= (o.y / dist) * move;
    } else if (o.age > 19) continue;
    r.loot[left++] = o;
  }
  r.loot.length = left;
}
if (typeof module !== "undefined" && module.exports)
  module.exports = { deriveStats, awardExperience, rollGear, equipDrop };
