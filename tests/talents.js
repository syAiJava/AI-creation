// The same save validator and combat functions used by packaged browsers.
() => {
  const check = (ok, why) => {
    if (!ok) throw new Error(why);
  };
  swapMode(true);
  const doc = (run) => ({ ...emptyDoc(), run });
  const clean = makeBattle(false, 0, false);
  const old = packRun(clean);
  delete old.tree;
  check(saveFormat.valid(doc(old)), "legacy save");
  horde = unpackRun(old);
  check(available(horde.tree) === 2, "legacy level budget");
  const invalid = (change) => {
    const run = packRun(clean);
    change(run.tree);
    check(!saveFormat.valid(doc(run)), "invalid talent save accepted");
  };
  invalid((t) => {
    t.ranks[0] = 3;
  });
  invalid((t) => {
    t.ranks[2] = 1;
  });
  invalid((t) => {
    t.ranks[4] = 1;
  });
  invalid((t) => {
    t.ranks[0] = 1;
    t.slots[1] = 0;
  });
  invalid((t) => {
    t.ranks[0] = t.ranks[1] = 1;
    t.slots = [1, 1];
  });
  invalid((t) => {
    t.cd[2] = -1;
  });
  for (const id of saveFormat.activeNodes) {
    const r = (horde = makeBattle(false, 0, false));
    state("play");
    const tree = r.tree,
      i = spellIndex(id);
    tree.ranks[id - (id % 5)] = tree.ranks[id] = 1;
    tree.slots[0] = id;
    refreshStats(r);
    addMob(r, 43, 0);
    addMob(r, 60, 3);
    const target = r.mobs[0],
      second = r.mobs[1];
    target.max = target.hp = second.max = second.hp = 500;
    r.hero.hp = 50;
    r.x = 76;
    r.y = -19;
    if (id === 7) r.bolts.push({ x: 22, y: 9, vx: 0, vy: 0, life: 1 });
    castTalent(0);
    const after = target.hp;
    check(
      after < 500 && tree.cd[i] > 0 && r.sigilFx.length > 0,
      "missing hit " + id,
    );
    check(
      !get("loadout").hidden && get("loadout").children[0].disabled,
      "cooldown HUD",
    );
    castTalent(0);
    check(after === target.hp, "duplicate cast");
    check(r.x === 76 && r.y === -19 && !r.hero.dash, "skill moved the world " + id);
    if (id === 1) {
      const wave = r.sigilFx[0];
      check(
        r.hero.hp === 56 && second.hp < 500 && target.x === 43 && target.y === 0 &&
          wave.x === 0 && wave.y === 0 && wave.dx === 142 && wave.dy === 0,
        "stationary piercing cut and single heal",
      );
    }
    if (id === 11) check(second.hp < 500, "chain did not jump");
    if (id === 6 || id === 7)
      check(target.freeze > 1 && !r.bolts.length, "freeze");
    if (id === 12) {
      tickTalents(r, 0.4);
      const next = target.hp;
      tickTalents(r, 0.4);
      check(after > next && next > target.hp, "three pulses");
    }
    render();
    const raw = packRun(r);
    check(saveFormat.valid(doc(raw)), "skill cast checkpoint " + id);
    const copy = unpackRun(raw);
    check(
      copy.tree.slots[0] === id && copy.tree.cd[i] === tree.cd[i],
      "cooldown restore",
    );
    check(copy.stats.attack === r.stats.attack, "passive applied twice");
    tickTalents(r, 12);
    check(!tree.cd[i] && !r.sigilFx.length, "timed effect leak");
  }
  const r = (horde = makeBattle(false, 0, false));
  for (let n = 2; n <= 34; n++) {
    collect(r, r.need);
    check(available(r.tree) === Math.min(n + 1, 30), "wrong level budget");
  }
  for (let i = 0; i < 15; i++) {
    check(saveFormat.unlocked(r.tree.ranks, i), "node blocked " + i);
    r.tree.ranks[i] = saveFormat.caps[i % 5];
  }
  r.tree.slots = [2, 11];
  r.tree.cd[4] = 3;
  r.cds.KeyK = 4;
  refreshStats(r);
  const maxed = packRun(r);
  check(!available(r.tree) && saveFormat.valid(doc(maxed)), "max level");
  check(
    r.stats.haste === 18 && r.stats.speed === 18 && r.stats.rate === 55,
    "passive stats",
  );
  check(
    talentDamage(r.tree, { hp: 23, max: 100, freeze: 0 }, 6) === 23,
    "execution",
  );
  castTalent(0);
  check(
    r.hero.shield === 1.4 && r.tree.cd[4] === 1.5 && r.cds.KeyK === 2.5,
    "capstones",
  );
  state("pause");
  swapMode(false);
  for (const id of saveFormat.activeNodes) {
    room(1);
    journeyTree.ranks[id - (id % 5)] = journeyTree.ranks[id] = 1;
    journeyTree.slots[1] = id;
    const target = foes[0];
    target.x = hero.x + 21;
    target.y = hero.y;
    target.hp = target.max = 100;
    const { x, y } = hero;
    hero.hp = 8;
    castTalent(1);
    check(hero.x === x && hero.y === y && !hero.dash, "expedition displacement " + id);
    if (id === 1) check(hero.hp === 9, "expedition cut should heal once");
    check(
      target.hp < 100 && journeyTree.cd[spellIndex(id)] > 0,
      "missing expedition hit " + id,
    );
    render();
    check(
      saveFormat.valid({ ...emptyDoc(), journey: packJourney("ready") }),
      "checkpoint " + id,
    );
    check(horde.tree.slots[0] === 2, "shared tree");
  }
  return "PASS all six spells in both campaigns, cooldowns, capstones, progression, legacy saves and invalid trees";
};
