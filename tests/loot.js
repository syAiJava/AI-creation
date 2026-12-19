// Check actual combat results and UI state, including repeated gear swaps.
() => {
  const check = (value, why) => {
    if (!value) throw Error(why);
  };
  const tap = (code) => {
    for (const type of ["keydown", "keyup"])
      window.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }));
  };
  const sim = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) advance(1 / 60);
  };
  let seed = 12570;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  horde = makeBattle();
  state("play");
  const r = horde;
  sim(3.2);
  check(
    r.loot.some((o) => o.gear) && r.loot.some((o) => o.boost),
    "Missing enemy drops",
  );
  check(
    r.stats.health === 100 + 10 * (r.level - 1) && r.hero.hp === r.stats.health,
    "HP progression",
  );
  const base = r.stats.attack;
  tap("KeyF");
  sim(0.85);
  check(
    !r.loot.length &&
      r.gear[0].worn &&
      r.buffs.rage > 0 &&
      r.stats.attack > base,
    "Magnet and auto-equip",
  );
  tap("KeyB");
  check(get("inventory").open && mode === "pause", "Bag should pause combat");
  const items = JSON.stringify([r.buffs, r.gear, r.age, r.cds, r.loot]);
  sim(5);
  tap("KeyK");
  tap("KeyG");
  check(
    items === JSON.stringify([r.buffs, r.gear, r.age, r.cds, r.loot]) &&
      r.cheat,
    "Timers changed in bag",
  );
  tap("Escape");
  check(mode === "play" && !get("inventory").open, "Close bag");
  sim(65);
  check(
    r.gear.every((s) => s.worn) && r.shards >= 4,
    "Four slots and boss shards",
  );
  const idx = r.gear.findIndex((s) => s.spares.length);
  check(idx >= 0, "Missing comparison gear");
  tap("Escape");
  tap("KeyI");
  tap("Digit" + (idx + 1));
  const slot = r.gear[idx],
    next = slot.spares[0],
    prev = slot.worn;
  const projected = deriveStats(r, next);
  get("wearItem").click();
  check(
    !slot.auto && slot.worn === next && slot.spares.includes(prev),
    "Manual change should lock this slot",
  );
  check(
    JSON.stringify(r.stats) === JSON.stringify(projected),
    "Equipped stats disagree with preview",
  );
  const before = r.shards;
  get("enhanceItem").click();
  check(next.rank === 1 && r.shards === before - 2, "Enhancement");
  const trash = slot.spares[0];
  get("recycleItem").click();
  check(
    !slot.spares.includes(trash) &&
      r.shards === before - 2 + recycleValue(trash),
    "Salvage",
  );
  for (let j = 0; j < 12; j++)
    equipDrop(r, { ...prev, mods: { attack: 200 + j }, rank: 0 });
  check(
    slot.worn === next && slot.spares.length === 4,
    "Lock or bounded storage",
  );
  showInventory();
  get("autoGear").click();
  check(slot.auto && slot.worn.mods.attack === 211, "Automatic comparison");
  get("backToBattle").click();
  check(mode === "pause", "Returning to previous pause");
  get("restart").click();
  check(
    !horde.loot.length &&
      !horde.shards &&
      !horde.gear.some((s) => s.worn) &&
      !Object.keys(horde.buffs).length,
    "Restart must clear loot",
  );

  const test = makeBattle(false);
  collect(test, test.need);
  check(
    test.stats.health === 110 &&
      test.hero.hp === 110 &&
      test.stats.attack === 103,
    "Level-up stats",
  );
  const proto = rollGear(test);
  equipDrop(test, {
    ...proto,
    slot: 0,
    mods: { attack: 20, crit: 2, haste: 10 },
  });
  equipDrop(test, { ...proto, slot: 1, mods: { health: 60, armor: 30 } });
  heroDamage(test, 1);
  check(test.hero.hp === 163, "HP and mitigation");
  const original = JSON.stringify(test.stats);
  const damage = () => {
    const f = { hp: 5000 };
    const random = Math.random;
    Math.random = () => 0.9;
    hurtMob(test, f, 100, "#fff");
    Math.random = random;
    return Math.round(5000 - f.hp);
  };
  const baseHit = damage();
  drink(test, boosters[0]);
  const buffHit = damage();
  check(baseHit === 123 && buffHit === 197, "Weapon and potion damage");
  drink(test, boosters[0]);
  check(damage() === buffHit, "Repeated potions must not multiply");
  updateLoot(test, 9.01);
  check(
    damage() === baseHit && original === JSON.stringify(test.stats),
    "Timed stats did not expire cleanly",
  );
  drink(test, boosters[1]);
  check(test.stats.speed === 25 && test.stats.rate === 47, "Wind");
  drink(test, boosters[2]);
  check(test.stats.crit === 100 && damage() === 197, "Guaranteed crit");
  drink(test, boosters[3]);
  castHorde(test, "KeyK");
  moveKnight(test, 0.1);
  check(Math.abs(test.cds.KeyK - 4.3) < 0.001, "Cooldown acceleration");
  drink(test, boosters[4]);
  test.hero.hit = 0;
  heroDamage(test, 10);
  check(test.hero.hp === 170, "Ward should heal and block damage");
  updateLoot(test, 10);
  check(
    original === JSON.stringify(test.stats) && !Object.keys(test.buffs).length,
    "Stacked effects cleanup",
  );
  return {
    weapon: baseHit,
    potion: buffHit,
    expired: damage(),
    level: test.level,
    gear: r.gearCount,
  };
};
