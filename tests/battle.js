// Runs inside the bundled page in a single browser task, without waiting
// for real time and without relying on the user's display refresh rate.
() => {
  let seed = 994401;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const check = (ok, message) => {
    if (!ok) throw Error(message);
  };
  const key = (code, held) =>
    window.dispatchEvent(
      new KeyboardEvent(held ? "keydown" : "keyup", { code, cancelable: true }),
    );
  const tap = (code) => {
    key(code, true);
    key(code, false);
  };
  const step = (seconds, hz = 60) => {
    for (let i = 0; i < seconds * hz; i++) advance(1 / hz);
  };

  freshHorde();
  tap("KeyQ");
  check(
    horde.kills > 100 && horde.charge === 0,
    "A nova must not recharge itself",
  );
  step(2);
  check(horde.kills > 170 && horde.mobs.length > 80, "Replenishing the wave");
  key("KeyD", true);
  tap("Space");
  step(0.25);
  key("KeyD", false);
  check(horde.x > 100 && horde.hero.cool > 0, "Dash and camera");
  for (const code of ["KeyJ", "KeyK", "KeyL", "KeyR"]) {
    tap(code);
    check(horde.cds[code] > 0, "Cooldown " + code);
  }
  const age = horde.age;
  updateFocus(false);
  step(1);
  updateFocus(true);
  check(
    mode === "pause" && horde.age === age,
    "Focus loss must freeze the battle",
  );
  tap("Enter");
  tap("KeyG");
  step(60);
  check(mode === "dead" && !horde.cheat, "Challenge defeat");
  tap("Enter");
  check(
    mode === "ready" &&
      horde.hero.hp === horde.stats.health &&
      !horde.kills &&
      !horde.cheat,
    "Retry",
  );

  tap("KeyG");
  tap("Enter");
  const seenBoss = new Set(),
    seenDrake = new Set(),
    seenSpell = new Set();
  let frenzy = false,
    expired = false,
    visible = 0;
  for (let second = 0; second < 90; second++) {
    const hz = [30, 60, 90, 120, 144][second % 5];
    if (second % 5 === 0) tap("Digit" + (1 + ((second / 5) % 3)));
    for (let frame = 0; frame < hz; frame++) {
      advance(1 / hz);
      const r = horde;
      if (r.drake) seenDrake.add(r.drake.kind);
      if (r.boss) seenBoss.add(r.boss.kind);
      for (const e of r.effects) seenSpell.add(e.kind);
      if (r.fury > 0) frenzy = true;
      else if (frenzy) expired = true;
      check(
        r.mobs.length <= mobLimit + 1 &&
          r.gems.length <= 240 &&
          r.particles.length <= 240,
        "Crowd limits",
      );
      if (frame % 15 === 0) {
        render();
        updateBattleUI();
        visible = Math.max(
          visible,
          r.mobs.filter((f) => Math.abs(f.x) < 320 && Math.abs(f.y) < 180)
            .length,
        );
        check(
          r.mobs.every((f) => Number.isFinite(f.x + f.y + f.hp)),
          "Invalid position",
        );
      }
    }
  }
  check(
    visible >= 150 && horde.kills > 2000 && horde.level > 1,
    "Horde density or auto-fire",
  );
  check(
    horde.hero.hp === horde.stats.health && mode === "play" && horde.wave >= 4,
    "Invincibility or waves",
  );
  check(frenzy && expired, "Frenzy must start and end");
  check(
    seenBoss.size === 3 && seenDrake.size === 3,
    "Missing boss or treasure",
  );
  check(
    ["ray", "vortex", "frost", "arc", "burst"].every((k) => seenSpell.has(k)),
    "Missing attacks",
  );
  const report = {
    kills: horde.kills,
    wave: horde.wave,
    peakVisible: visible,
    bosses: Array.from(seenBoss),
  };

  // An expired meteor must never reach canvas.arc with a negative radius on
  // the final frame. Render both sides of the keep-equipment retry.
  horde = makeBattle(false, 2, false);
  const weapon = rollGear(horde);
  equipDrop(horde, weapon);
  collect(horde, horde.need);
  horde.hero.hp = 1;
  addMob(horde, 1, 1);
  horde.meteors.push({ x: 47, y: 51, life: 0.004, radius: 40 });
  state("play");
  advance(1 / 60);
  render();
  check(mode === "dead" && !horde.meteors.length, "Final-frame cleanup");
  get("restart").click();
  render();
  check(
    mode === "ready" &&
      horde.level === 2 &&
      horde.gear[0].worn === weapon &&
      horde.hero.hp === horde.stats.health &&
      horde.hero.shield > 0,
    "Revive with progress",
  );
  return report;
};
