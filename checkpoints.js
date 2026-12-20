// Snapshots contain gameplay, never DOM nodes or animation caches. Reconnect
// shared references (the boss and potion definitions) before starting a frame.
const pickFields = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
function packRun(r) {
  function row(key, o) {
    if (!o) return null;
    return saveFormat.fields[key].map((k) => {
      const value = Number(o[k] ?? 0);
      // Only quantize transient movement, never HP, experience or equipment.
      return k === "hp" || k === "max"
        ? value
        : Math.round(value * 1000) / 1000;
    });
  }
  const item = (g) =>
    g && pickFields(g, ["slot", "variant", "rank", "quality", "level", "mods"]);
  const run = {
    ...pickFields(r, saveFormat.counters),
    ...pickFields(r, saveFormat.scalars),
    at: Date.now(),
    tree: copyTree(r.tree),
    cheat: r.cheat,
    nextChest: Number.isFinite(r.nextChest) ? r.nextChest : null,
    hero: pickFields(r.hero, ["hp", "face", "hit", "shield", "coolMax"]),
    cds: { ...r.cds },
    buffs: { ...r.buffs },
    gear: r.gear.map((s) => ({
      worn: item(s.worn),
      auto: s.auto,
      spares: s.spares.map(item),
    })),
    loot: r.loot.map((o) => ({
      x: o.x,
      y: o.y,
      age: o.age,
      pulling: o.pulling,
      gear: item(o.gear),
      potion: boosters.indexOf(o.boost),
    })),
    boss: row("boss", r.boss),
    drake: row("drake", r.drake),
    chest: row("chest", r.chest),
    mobs: r.mobs.filter((f) => !f.boss && f.hp > 0).map((o) => row("mobs", o)),
    vortex: r.effects
      .filter((e) => e.kind === "vortex" && e.life > 0)
      .map((o) => row("vortex", o)),
  };
  for (const key of ["blades", "bolts", "gems", "meteors", "dangers"])
    run[key] = r[key]
      .filter((o) => key === "gems" || o.life > 0)
      .map((o) => row(key, o));
  return run;
}
function unpackRun(s) {
  const r = makeBattle(s.cheat, s.weapon, false);
  const row = (key, data) =>
    data &&
    Object.fromEntries(saveFormat.fields[key].map((k, i) => [k, data[i]]));
  function item(g) {
    if (!g) return null;
    const { slot, variant, rank, quality, level, mods } = g;
    return {
      slot,
      variant,
      level,
      name: blueprints[slot][variant][0],
      quality,
      rank,
      mods: { ...mods },
    };
  }
  Object.assign(
    r,
    pickFields(s, saveFormat.counters),
    pickFields(s, saveFormat.scalars),
  );
  r.biome = (s.wave - 1) % fronts.length;
  r.bosses = s.wave - 1;
  r.animation = s.age;
  r.nextChest = s.nextChest ?? Infinity;
  r.gear = s.gear.map((g) => ({
    worn: item(g.worn),
    spares: g.spares.map(item),
    auto: g.auto,
  }));
  r.buffs = { ...s.buffs };
  r.cds = pickFields(s.cds, saveFormat.timers);
  r.tree = copyTree(s.tree);
  r.stats = deriveStats(r);
  Object.assign(
    r.hero,
    pickFields(s.hero, ["face", "hit", "shield", "coolMax"]),
    {
      hp: Math.min(s.hero.hp, r.stats.health),
      cool: r.cds.Space,
      attackFace: s.hero.face,
    },
  );
  r.loot = s.loot.map((o) => ({
    x: o.x,
    y: o.y,
    age: o.age,
    pulling: o.pulling,
    gear: item(o.gear),
    boost: o.gear ? null : boosters[o.potion],
  }));
  r.drake = row("drake", s.drake);
  r.chest = row("chest", s.chest);
  r.mobs = s.mobs.map((a) => {
    const f = row("mobs", a);
    f.elite = !!f.elite;
    f.rush = !!f.rush;
    f.mark = 0;
    return f;
  });
  if (s.boss) {
    r.boss = Object.assign(
      createFoe([fronts[r.biome].boss, 0, 0], 0, 1),
      row("boss", s.boss),
    );
    r.boss.timer = r.boss.shot;
    r.mobs.push(r.boss);
  }
  for (const key of ["blades", "bolts", "gems", "meteors", "dangers"])
    r[key] = s[key].map((a) => row(key, a));
  for (const b of r.blades) b.hit = [];
  r.effects = s.vortex.map((a) => ({
    ...row("vortex", a),
    kind: "vortex",
    duration: 1.06,
    color: fronts[2].color,
  }));
  return r;
}

// Expedition saves are floor checkpoints. A pending upgrade must reopen as
// such, otherwise closing the game between floors would lose a reward.
function packJourney(phase) {
  const retry = phase === "dead";
  return {
    at: Date.now(),
    level,
    stage: retry ? "ready" : phase,
    ranks: [...ranks],
    tree: copyTree(journeyTree, true),
    hp: retry ? 10 : hero.hp,
    gold: retry ? checkpoint.gold : hero.gold,
    potions: retry ? checkpoint.potions : hero.potions,
  };
}
function loadJourney(j) {
  practice = false;
  if (!j) return room(1);
  checkpoint = { gold: j.gold, potions: j.potions };
  ranks = [...j.ranks];
  journeyTree = copyTree(j.tree, true);
  room(j.level, true);
  hero.hp = j.hp;
  hud();
  if (j.stage !== "ready") {
    foes = [];
    stage.wave = stage.info.waves.length - 1;
    updateObjective();
    state(j.stage);
  }
}
let restoredRun = false;
function loadProgress(doc) {
  const arena = inHorde;
  if (get("inventory").open) closeInventory();
  if (!get("atlas").hidden) closeMap();
  if (inHorde) swapMode(false);
  loadJourney(doc.journey);
  swapMode(true);
  if (doc.run) {
    keys.clear();
    resetPointer();
    horde = unpackRun(doc.run);
    restoredRun = true;
    state(horde.hero.hp > 0 ? "ready" : "dead");
  } else {
    horde = null;
    freshHorde();
  }
  if (!arena) swapMode(false);
  render();
}
