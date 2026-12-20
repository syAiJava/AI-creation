// This validation also runs on the server. A save is data only. Item names,
// stat labels and monster artwork are always looked up in the installed game.
const saveFormat = (() => {
  const limit = 256 * 1024;
  const number = (n, min = -1e10, max = 1e10) =>
    Number.isFinite(n) && n >= min && n <= max;
  const integer = (n, min = 0, max = 1e10) =>
    Number.isSafeInteger(n) && n >= min && n <= max;
  const object = (o) => !!o && typeof o === "object" && !Array.isArray(o);
  const exact = (value, keys) =>
    object(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k));
  const list = (a, max, check) =>
    Array.isArray(a) && a.length <= max && a.every(check);
  const tuple = (a, n) => list(a, n, (v) => number(v)) && a.length === n;
  const flag = (v) => typeof v === "boolean";
  const stats = [
    "attack",
    "health",
    "armor",
    "rate",
    "crit",
    "critPower",
    "haste",
    "speed",
    "reach",
  ];
  const potions = ["rage", "wind", "luck", "frost", "ward"];
  const timers = ["KeyF", "KeyJ", "Space", "KeyK", "KeyL", "KeyR"];
  const counters = [
    "weapon",
    "wave",
    "squad",
    "serial",
    "combo",
    "best",
    "kills",
    "nextFury",
    "level",
    "xp",
    "need",
    "crits",
    "shards",
    "gearCount",
    "potionCount",
    "lastSlot",
  ];
  const scalars = [
    "age",
    "start",
    "raid",
    "x",
    "y",
    "spawn",
    "orbit",
    "fire",
    "fan",
    "streak",
    "fury",
    "charge",
    "potionAt",
    "gearAt",
  ];
  // Positional rows keep large waves small enough for background uploads.
  const fields = {
    mobs: [
      "x",
      "y",
      "type",
      "hp",
      "max",
      "hit",
      "freeze",
      "contact",
      "speed",
      "seed",
      "shot",
      "elite",
      "rush",
    ],
    boss: [
      "x",
      "y",
      "hp",
      "max",
      "hit",
      "freeze",
      "contact",
      "shot",
      "turn",
      "motion",
      "face",
    ],
    gems: ["x", "y", "value", "age"],
    meteors: ["x", "y", "life", "radius"],
    dangers: ["x", "y", "life", "radius"],
    bolts: ["x", "y", "vx", "vy", "life"],
    blades: ["x", "y", "vx", "vy", "life", "pierce", "a"],
    vortex: ["x", "y", "life", "next"],
    chest: ["x", "y", "age", "pulling"],
    drake: ["x", "y", "kind", "face", "life", "cd"],
  };

  const runKeys = [
    ...scalars,
    ...counters,
    ...Object.keys(fields),
    "at",
    "cheat",
    "nextChest",
    "hero",
    "cds",
    "buffs",
    "gear",
    "loot",
  ];
  function validItem(item, slot) {
    return (
      exact(item, ["slot", "variant", "level", "quality", "rank", "mods"]) &&
      item.slot === slot &&
      integer(item.variant, 0, 2) &&
      integer(item.rank, 0, 5) &&
      integer(item.quality, 0, 3) &&
      integer(item.level, 1) &&
      object(item.mods) &&
      Object.keys(item.mods).length >= 2 &&
      Object.keys(item.mods).length <= 4 &&
      Object.entries(item.mods).every(
        ([k, v]) => stats.includes(k) && integer(v, 1, 1000),
      )
    );
  }
  function validSlot(s, i) {
    return (
      exact(s, ["worn", "spares", "auto"]) &&
      flag(s.auto) &&
      (s.worn === null || validItem(s.worn, i)) &&
      list(s.spares, 4, (item) => validItem(item, i))
    );
  }
  function validDrop(o) {
    return (
      exact(o, ["x", "y", "age", "pulling", "gear", "potion"]) &&
      number(o.x) &&
      number(o.y) &&
      number(o.age, 0) &&
      flag(o.pulling) &&
      (o.gear
        ? o.potion === -1 &&
          integer(o.gear.slot, 0, 3) &&
          validItem(o.gear, o.gear.slot)
        : o.gear === null && integer(o.potion, 0, 4))
    );
  }
  // The tree is optional on old saves. Validate earned points and every edge
  // on both sides of the network. Only learned, active nodes may be equipped.
  const caps = [3, 2, 2, 2, 1];
  const activeNodes = [1, 2, 6, 7, 11, 12];
  const earned = (level, expedition) =>
    Math.min(30, expedition ? level * 2 : level + 1);
  function unlocked(ranks, i) {
    const base = i - (i % 5);
    if (i % 5 === 0) return true;
    if (i % 5 <= 2) return ranks[base] >= 1;
    if (i % 5 === 3) return ranks[base + 1] + ranks[base + 2] > 0;
    return (
      ranks[base] >= 2 &&
      ranks[base + 1] > 0 &&
      ranks[base + 2] > 0 &&
      ranks[base + 3] > 0
    );
  }
  function validTree(t, level, expedition) {
    return (
      exact(t, ["ranks", "slots", "cd"]) &&
      tuple(t.ranks, 15) &&
      t.ranks.every(
        (v, i) => integer(v, 0, caps[i % 5]) && (!v || unlocked(t.ranks, i)),
      ) &&
      t.ranks.reduce((a, b) => a + b, 0) <= earned(level, expedition) &&
      tuple(t.slots, 2) &&
      t.slots.every(
        (i) => i === -1 || (activeNodes.includes(i) && t.ranks[i]),
      ) &&
      (t.slots[0] === -1 || t.slots[0] !== t.slots[1]) &&
      tuple(t.cd, 6) &&
      t.cd.every((t) => number(t, 0, 12))
    );
  }
  function withTree(record, keys, expedition) {
    if (!object(record)) return false;
    if (!Object.hasOwn(record, "tree")) return exact(record, keys);
    return (
      exact(record, [...keys, "tree"]) &&
      validTree(record.tree, record.level, expedition)
    );
  }
  function validRun(r) {
    if (r === null) return true;
    if (
      !withTree(r, runKeys, false) ||
      !integer(r.at, 1, 9e15) ||
      !flag(r.cheat) ||
      !counters.every((k) => integer(r[k])) ||
      !scalars.every((k) => number(r[k])) ||
      r.wave < 1 ||
      r.level < 1 ||
      r.level > 1e7 ||
      r.weapon > 2 ||
      r.lastSlot > 3 ||
      r.need !== Math.min(1250, 86 + (r.level - 1) * 62) ||
      r.xp >= r.need ||
      r.age < 0 ||
      r.start < 0 ||
      r.start > r.age ||
      r.charge < 0 ||
      r.charge > 100 ||
      (r.nextChest !== null && !number(r.nextChest, 0)) ||
      !exact(r.hero, ["hp", "face", "hit", "shield", "coolMax"]) ||
      !number(r.hero.hp, 0, 1e9) ||
      ![-1, 1].includes(r.hero.face) ||
      !number(r.hero.hit, 0, 5) ||
      !number(r.hero.shield, 0, 5) ||
      !number(r.hero.coolMax, 0.1, 2) ||
      !exact(r.cds, timers) ||
      !timers.every((k) => number(r.cds[k], 0, 10)) ||
      !object(r.buffs) ||
      !Object.entries(r.buffs).every(
        ([k, v]) => potions.includes(k) && number(v, 0, 10),
      ) ||
      !list(r.gear, 4, validSlot) ||
      r.gear.length !== 4 ||
      !list(r.loot, 32, validDrop)
    )
      return false;
    const row = (key, a) => tuple(a, fields[key].length);
    return (
      (r.chest === null || row("chest", r.chest)) &&
      (r.drake === null ||
        (row("drake", r.drake) &&
          integer(r.drake[2], 0, 2) &&
          Math.abs(r.drake[3]) === 1)) &&
      (r.boss === null ||
        (row("boss", r.boss) && r.boss[3] > 0 && r.boss[2] > 0)) &&
      list(
        r.mobs,
        342,
        (a) => row("mobs", a) && integer(a[2], 0, 7) && a[4] > 0 && a[10] >= 0,
      ) &&
      list(r.gems, 240, (a) => row("gems", a) && integer(a[2], 1, 10000)) &&
      list(r.dangers, 64, (a) => row("dangers", a) && number(a[3], 1, 200)) &&
      list(
        r.meteors,
        64,
        (a) => row("meteors", a) && number(a[2], 0, 1) && number(a[3], 1, 200),
      ) &&
      list(r.bolts, 128, (a) => row("bolts", a)) &&
      list(r.blades, 100, (a) => row("blades", a)) &&
      list(r.vortex, 16, (a) => row("vortex", a) && number(a[2], 0, 1.1))
    );
  }
  function validJourney(j) {
    return (
      j === null ||
      (withTree(
        j,
        ["at", "level", "stage", "ranks", "hp", "gold", "potions"],
        true,
      ) &&
        integer(j.at, 1, 9e15) &&
        integer(j.level, 1, 7) &&
        (j.stage === "ready" ||
          j.stage === (j.level === 7 ? "won" : "clear")) &&
        integer(j.gold, 0, 475) &&
        integer(j.hp, 1, 10) &&
        integer(j.potions, 0, 2) &&
        tuple(j.ranks, 3) &&
        j.ranks.every((n) => integer(n, 0, 6)) &&
        j.ranks.reduce((a, b) => a + b, 0) === j.level - 1)
    );
  }
  function valid(doc) {
    return (
      exact(doc, ["version", "run", "backup", "journey"]) &&
      doc.version === 1 &&
      validRun(doc.run) &&
      validRun(doc.backup) &&
      validJourney(doc.journey)
    );
  }
  return {
    valid,
    limit,
    fields,
    counters,
    scalars,
    timers,
    caps,
    activeNodes,
    unlocked,
    earned,
  };
})();

// The same file is inlined as a classic script in the offline edition.
if (typeof module !== "undefined" && module.exports)
  module.exports = saveFormat;
