// Exercise progression through a real boss spawn and serialize in mid-fight.
() => {
  const check = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const injured = makeBattle(false);
  injured.hero.hp = 42;
  collect(injured, injured.need);
  check(
    injured.hero.hp === 62 && injured.stats.health === 110,
    "level healing",
  );
  let seed = 12570;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  freshHorde();
  startHorde();
  for (let i = 0; i < 60 * 55; i++) {
    advanceHorde(1 / 60);
    if (i % 43 === 0) {
      const doc = JSON.parse(
        JSON.stringify({
          version: 1,
          run: packRun(horde),
          backup: null,
          journey: null,
        }),
      );
      check(saveFormat.valid(doc), "invalid snapshot at " + horde.age);
      const copy = unpackRun(doc.run);
      check(
        JSON.stringify(copy.stats) === JSON.stringify(horde.stats),
        "attribute drift",
      );
      check(copy.nextChest === horde.nextChest, "chest respawn");
      check(!copy.boss || copy.mobs.includes(copy.boss), "boss reference");
    }
    if (horde.wave === 2 && horde.boss) break;
  }
  const r = horde;
  check(
    r.level > 10 && r.boss && r.drake && r.gear.every((s) => s.worn),
    "insufficient progression",
  );
  check(
    r.hero.hp === r.stats.health && r.stats.health > 100,
    "invincible HP gain",
  );
  // Persist learned stats and an active cooldown across a real server restart.
  r.tree.ranks.splice(0, 7, 2, 1, 1, 1, 1, 1, 1);
  r.tree.slots = [6, 2];
  r.tree.cd[2] = 2.15;
  refreshStats(r);
  check(saveFormat.valid({ ...emptyDoc(), run: packRun(r) }), "talented run");
  // Each variant changes pixels drawn by the actual player renderer.
  const original = c;
  const test = surface(104, 104);
  try {
    c = test.getContext("2d");
    c.translate(52, 52);
    for (const slot of r.gear) {
      const start = slot.worn.variant;
      const images = new Set();
      for (let i = 0; i < 3; i++) {
        c.clearRect(-52, -52, 104, 104);
        slot.worn.variant = i;
        drawHero(r.hero, 2, r.gear);
        images.add(test.toDataURL());
      }
      slot.worn.variant = start;
      check(images.size === 3, "indistinguishable equipment");
    }
  } finally {
    c = original;
  }
  render();
  togglePause();
};
