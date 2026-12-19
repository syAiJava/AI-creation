const get = (id) => document.getElementById(id),
  keys = new Set();
const queued = new Map();
const bufferWindow = 0.12;
let hero,
  foes,
  level,
  mode,
  time = 0,
  shots,
  effects;
function hud() {
  get("hp").innerHTML = Array.from(
    { length: 10 },
    (_, i) => '<i class="' + (i < hero.hp ? "full" : "") + '"></i>',
  ).join("");
  get("health").textContent = hero.hp + " / 10";
  get("floor").textContent =
    "0" +
    level +
    " / 0" +
    floors.length +
    "　" +
    stage.info.name +
    (practice ? " · 练习" : "");
  get("gold").textContent = hero.gold;
  document.querySelector("footer span").textContent = "×" + hero.potions;
}
let needsRedraw = true;
function state(next) {
  const wasPlaying = mode === "play";
  needsRedraw = true;
  mode = next;
  syncAudio();
  last = performance.now();
  queued.clear();
  const data = inHorde
    ? hordeModal()
    : {
        pause: [
          "已暂停",
          get("goal").textContent + " · " + get("hint").textContent,
          "继续战斗",
        ],
        dead: [
          "挑战失败",
          "重试本层将恢复满血，保留入场时的强化与物资",
          "重试本层",
        ],
        won: [
          "地牢已征服",
          "七层全部肃清 · 获得 " + hero.gold + " 金币",
          "再玩一次",
        ],
        clear: [
          "选择一项强化",
          "下一层 · " +
            floors[level]?.name +
            "　生命 +2" +
            (stage.info.boss && hero.potions < 2 ? "　药水 +1" : ""),
          "",
        ],
      }[mode];
  get("modal").hidden = !data;
  get("choices").hidden = mode !== "clear";
  get("resume").hidden = mode === "clear";
  get("restart").hidden = inHorde
    ? mode !== "pause" && mode !== "dead"
    : mode !== "dead" && !(practice && ["won", "pause"].includes(mode));
  get("restart").textContent = inHorde
    ? mode === "dead"
      ? "保留装备复战"
      : "重新开局"
    : practice
      ? "返回远征"
      : "从头开始";
  if (!inHorde && practice && mode === "won") {
    data[0] = "练习完成";
    data[1] = "获得 " + hero.gold + " 金币";
    data[2] = "再练一次";
  }
  get("pause").disabled =
    mode !== "ready" && mode !== "play" && mode !== "pause";
  if (inHorde) updateBattleUI();
  else showCooldowns();
  get("bars").setAttribute(
    "d",
    mode === "pause" ? "M7 5L18 12L7 19Z" : "M8 5v14m8-14v14",
  );
  get("pause").ariaLabel = mode === "pause" ? "继续" : "暂停";
  if (data) {
    get("modal").dataset.mode = mode;
    get("banner").textContent = inHorde
      ? hordeSummary()
      : (practice ? "单层练习" : "远征 0" + level + " / 07") +
        "　·　" +
        stage.info.name +
        (mode === "clear" ? "　已通过" : "");
    if (mode === "clear") showUpgrades();
    keys.clear();
    document
      .querySelectorAll("footer kbd")
      .forEach((k) => k.classList.remove("active"));
    document.querySelector("h2").textContent = data[0];
    document.querySelector("p").textContent = data[1];
    get("resume").textContent = data[2];
  }
  if (inHorde && (mode === "dead" || (wasPlaying && mode === "pause")))
    saveArena(true);
  if (!inHorde && ["dead", "won", "clear"].includes(mode)) saveJourney(mode);
}
function room(n, retry = false) {
  level = n;
  keys.clear();
  // Store entry resources, not the rewards earned in an unsuccessful attempt.
  if (!retry)
    checkpoint =
      practice || n === 1
        ? { gold: 0, potions: 2 }
        : {
            gold: hero.gold,
            potions: Math.min(2, hero.potions + (stage.info.boss ? 1 : 0)),
          };
  startFloor();
  setScenery(n);
  setRoute(n);
  effects = [];
  shots = [];
  hero = {
    x: 240,
    y: 156,
    hp: retry || practice || n === 1 ? 10 : Math.min(10, hero.hp + 2),
    gold: checkpoint.gold,
    potions: checkpoint.potions,
    shield: 0,
    hit: 0,
    swing: 0,
    delay: 0,
    dash: 0,
    cool: 0,
    face: 1,
    stride: 0,
    run: 0,
    lean: 0,
    trail: [],
    trailTimer: 0,
    slash: 1,
    attackFace: 1,
    castTime: 0,
  };
  updateObjective();
  hud();
  resetSkills(n);
  state("ready");
  saveJourney("ready");
}
function togglePause() {
  if (mode === "pause") state(beforePause);
  else if (["play", "ready"].includes(mode)) {
    beforePause = mode;
    state("pause");
  }
}
let beforePause;
get("resume").onclick = () => {
  if (mode === "pause") togglePause();
  else if (inHorde) newArena();
  else if (mode === "dead") room(level, true);
  else if (mode === "won") room(practice ? level : 1);
};
get("restart").onclick = () => {
  if (inHorde) {
    if (mode !== "dead") return newArena();
    horde.hero.hp = horde.stats.health;
    horde.hero.shield = 3;
    horde.combo = 0;
    horde.streak = 0;
    restoredRun = true;
    state("ready");
    return saveArena(true);
  }
  practice = false;
  room(1);
};
get("pause").onclick = () => {
  if (mode === "pause") unlockAudio();
  togglePause();
};
get("audio").onclick = () => {
  sound = !sound;
  get("audio").ariaLabel = sound ? "关闭音乐和音效" : "开启音乐和音效";
  get("audio").title = get("audio").ariaLabel;
  if (sound) unlockAudio();
  else syncAudio();
  get("waves").setAttribute(
    "d",
    sound ? "M16 8q4 4 0 8m3-11q7 7 0 14" : "M16 9l6 6m0-6l-6 6",
  );
  tone(540, 760, 0.13);
};
function updateFocus(active) {
  foreground = active;
  if (!active && mode === "play") togglePause();
  else syncAudio();
}
window.onblur = () => updateFocus(false);
window.onfocus = () => updateFocus(true);
document.addEventListener("visibilitychange", () =>
  updateFocus(!document.hidden && document.hasFocus()),
);
window.addEventListener(
  "click",
  (e) => {
    if (
      !e.target.closest(
        "#audio, #pause, #mapToggle, #atlas, #gearToggle, #inventory, #character, #saveToggle, #archives, #newRun",
      )
    )
      unlockAudio();
  },
  true,
);
window.addEventListener(
  "keydown",
  (e) => {
    if (
      !loading &&
      !get("archives").open &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      (controls.includes(e.code) ||
        (inHorde && /^(Digit[123]|KeyG|KeyF)$/.test(e.code)) ||
        e.code.startsWith("Arrow") ||
        e.code === "Enter")
    )
      unlockAudio();
  },
  true,
);
const controls = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyJ",
  "Space",
  "KeyQ",
  "Escape",
  ...skills.map((s) => "Key" + s.key),
];
function press(key, buffered = false) {
  if (mode === "ready" && key !== "KeyQ") state("play");
  if (mode !== "play") return;
  const skill = skills.findIndex((s) => "Key" + s.key === key);
  const wait =
    skill >= 0
      ? cooldowns[skill]
      : key === "Space"
        ? hero.cool
        : key === "KeyJ"
          ? hero.delay
          : 0;
  if (
    !buffered &&
    (key === "KeyJ" ||
      key.startsWith("Arrow") ||
      ["KeyA", "KeyW", "KeyS", "KeyD"].includes(key))
  )
    keys.add(key);
  if (wait > 0) {
    if (wait <= bufferWindow) queued.set(key, bufferWindow);
    return;
  }
  queued.delete(key);
  if (skill >= 0) return cast(skill);
  if (key === "KeyQ" && hero.potions && hero.hp < 10) {
    hero.potions--;
    hero.hp = Math.min(10, hero.hp + 5);
    tone(380, 1000, 0.3);
    burst(hero, "#55ffac");
    hud();
  }
  if (key === "Space" && hero.cool <= 0) {
    const [x, y] = direction();
    hero.dx = x || (!y ? hero.face : 0);
    hero.dy = y;
    if (x) hero.face = Math.sign(x);
    hero.dash = 0.16;
    hero.trailTimer = 0;
    hero.trail.length = 0;
    hero.cool = 1.1;
    hero.hit = Math.max(0.23, hero.hit);
    tone(420, 40, 0.18);
  }
  if (key === "KeyJ") strike();
}
window.onkeydown = (e) => {
  if (loading || get("archives").open) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (inHorde) return hordeKey(e);
  if (mapKey(e)) return;
  if (mode === "clear") {
    if (!e.repeat && /^Digit[123]$/.test(e.code))
      upgrade(Number(e.code.slice(-1)) - 1);
    return;
  }
  if (e.code === "Enter" && !get("modal").hidden) {
    e.preventDefault();
    if (!e.repeat) get("resume").click();
    return;
  }
  if (!controls.includes(e.code) && !e.code.startsWith("Arrow")) return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Escape") {
    togglePause();
    return;
  }
  document
    .querySelectorAll("footer kbd")
    [controls.indexOf(e.code)]?.classList.add("active");
  press(e.code);
};
window.onkeyup = (e) => {
  keys.delete(e.code);
  document
    .querySelectorAll("footer kbd")
    [controls.indexOf(e.code)]?.classList.remove("active");
};
function direction() {
  const x =
    Number(keys.has("KeyD") || keys.has("ArrowRight")) -
    Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const y =
    Number(keys.has("KeyS") || keys.has("ArrowDown")) -
    Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}
function burst(o, color) {
  for (let i = 0; i < 14; i++)
    effects.push({
      x: o.x,
      y: o.y,
      vx: Math.cos(i * 2.4) * 80,
      vy: Math.sin(i * 2.4) * 80,
      color,
      life: 0.12 + Math.random() * 0.23,
    });
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function bound(o) {
  o.x = Math.max(39, Math.min(441, o.x));
  o.y = Math.max(86, Math.min(236, o.y));
}
function strike() {
  if (hero.delay > 0) return;
  hero.slash = hero.delay > -0.22 ? -hero.slash : 1;
  hero.swing = 0.29;
  hero.delay = 0.34;
  tone(740, 60, 0.15);
  let nearest = Infinity;
  for (const f of [...foes]) {
    const d = distance(hero, f);
    if (d > (f.boss ? 62 : 49)) continue;
    if (d < nearest) {
      nearest = d;
      hero.face = f.x >= hero.x ? 1 : -1;
    }
    const frozen = f.freeze > 0;
    f.freeze = 0;
    hitFoe(f, frozen ? skillPower(0) : 1, frozen ? "#78faff" : "#efbaff");
    if (!f.boss && !f.fixed && !f.action) {
      f.x += (5 * (f.x - hero.x)) / (d || 1);
      f.y += (5 * (f.y - hero.y)) / (d || 1);
      bound(f);
    }
  }
  hero.attackFace = hero.face;
  finishHits();
}
function hitFoe(f, amount, color) {
  const oldHp = f.hp;
  f.hp = Math.max(0, f.hp - amount);
  f.hit = 0.12;
  burst(f, color);
  if (f.boss && oldHp > f.max / 2 && f.hp <= f.max / 2 && f.hp > 0)
    changePhase(f);
  if (f.hp === 0 && oldHp > 0) {
    const reward = f.gold ?? (f.boss ? 50 : 10);
    if (reward) {
      hero.gold += reward;
      tone(650, 1300, 0.22);
      hud();
    }
  }
}
function damage(amount) {
  const h = hero;
  if (h.hit > 0 || h.shield > 0) return;
  h.hp = Math.max(0, h.hp - amount);
  h.hit = 0.85;
  burst(h, "#ff597c");
  tone(170, 28, 0.32);
  hud();
  if (!h.hp) state("dead");
}
function update(dt) {
  tickSkills(dt);
  const h = hero;
  h.hit -= dt;
  h.swing -= dt;
  h.delay -= dt;
  h.cool -= dt;
  h.castTime -= dt;
  for (const [key, remaining] of queued) {
    const skill = skills.findIndex((s) => "Key" + s.key === key);
    const wait =
      skill >= 0 ? cooldowns[skill] : key === "Space" ? h.cool : h.delay;
    if (wait <= 0) press(key, true);
    else if (remaining <= dt) queued.delete(key);
    else queued.set(key, remaining - dt);
    if (mode !== "play") return;
  }
  const [x, y] = direction();
  const moving = !!(x || y);
  // Ease the pose only. Movement and direction changes take effect immediately.
  h.run += ((moving ? 1 : 0) - h.run) * Math.min(1, dt * 21);
  h.lean += (x - h.lean) * Math.min(1, dt * 18);
  h.stride += dt * 19 * h.run;
  for (const echo of h.trail) echo.life -= dt;
  while (h.trail.length && h.trail[0].life <= 0) h.trail.shift();
  const dashTime = Math.min(dt, h.dash);
  if (dashTime > 0) {
    h.trailTimer -= dt;
    if (h.trailTimer <= 0) {
      h.trail.push({ x: h.x, y: h.y, face: h.face, life: 0.135 });
      h.trailTimer += 0.022;
    }
    // Integrate the dash curve instead of dropping its final partial frame.
    const u = h.dash / 0.16,
      v = (h.dash - dashTime) / 0.16;
    const shift = 70.4 * (u - v) * (0.32 + 0.68 * (u + v));
    h.x += h.dx * shift;
    h.y += h.dy * shift;
    h.dash -= dashTime;
  }
  if (x && h.dash <= 0) h.face = Math.sign(x);
  h.x += x * 110 * (dt - dashTime);
  h.y += y * 110 * (dt - dashTime);
  bound(h);
  if (keys.has("KeyJ")) strike();
  if (mode !== "play") return;
  tickStage(dt);
  if (mode !== "play") return;
  for (const f of foes) {
    tickFoe(f, dt);
    if (mode !== "play") return;
  }
  shots = shots.filter((s) => {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (distance(s, h) < 12) {
      damage(s.power);
      return false;
    }
    return s.x > 20 && s.x < 460 && s.y > 64 && s.y < 252;
  });
  for (const e of effects) {
    e.vy += dt * 160;
    e.x += dt * e.vx;
    e.y += dt * e.vy;
    e.life -= dt;
  }
  effects = effects.filter((e) => e.life > 0);
}
function shadow(x, y, r) {
  c.fillStyle = "#05091bc9";
  c.beginPath();
  c.ellipse(x, y, r, 5, 0, 0, tau);
  c.fill();
}
const crown = ["g...g...g", "gg.gyg.gg", "gyyyyyyyg", "ogggggggo"];
const torso = knight.slice(0, -2);
const foot = ["kkkk", "ksbk", "kkkk"];
const wing = bat.map((row) => row.slice(0, 5));
const batHead = bat.map((row) => row.slice(5, 14));
function drawFoe(f) {
  const { x, y, boss, motion } = f;
  const fly = f.kind === "bat";
  const beat = Math.sin(motion * 14);
  const wind = Math.min(1, f.wind * 5);
  const recoil = Math.max(0, f.hit / 0.12);
  const hop = Math.max(0, Math.sin(motion * 7)) * (1 - wind);
  shadow(x, y + 12, boss ? 25 : 15 - hop * 2);
  c.save();
  c.translate(x, y + 12);
  if (!f.range) drawCreature(f, recoil);
  else if (fly) {
    c.translate(0, -8 + Math.sin(motion * 7) * 3 + recoil * 3);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.translate(-6, -10);
      c.rotate(beat * 0.62);
      sprite(wing, -5, 10, 2);
      c.restore();
    }
    sprite(batHead, 0, 0, 2);
  } else {
    const squash =
      0.11 * wind + 0.16 * recoil - 0.07 * hop + 0.025 * Math.cos(motion * 7);
    c.translate(0, -hop * (boss ? 2 : 5));
    c.scale(1 + squash, 1 - squash);
    if (boss) glow(0, -12, 45, "235,44,104", 0.5);
    sprite(slime, 0, 0, boss ? 4 : 2);
    if (boss) {
      sprite(skull, 0, -16, 3);
      sprite(crown, 0, -38 + 2 * Math.sin(motion * 5), 3);
    }
  }
  c.restore();
  if (recoil > 0) glow(x, y, boss ? 34 : 21, "255,222,252", recoil * 0.92);
  if (!boss && f.hp < f.max) {
    const w = 24,
      top =
        y -
        (f.kind === "frog" ? 26 + leapHeight(f) : f.kind === "core" ? 33 : 27);
    box(x - w / 2 - 1, top - 1, w + 2, 5, "#090919");
    box(x - w / 2, top, Math.ceil((w * f.hp) / f.max), 3, "#f85676");
  }
}
function drawSword(h, weapon, clock) {
  const t = 1 - Math.max(0, h.swing) / 0.29;
  const progress = 1 - (1 - Math.min(1, t / 0.65)) ** 2;
  const angle = h.slash * (progress - 0.5) * 2.85;
  const recover = Math.max(0, (t - 0.65) / 0.35);
  const blend = recover * recover * (3 - 2 * recover);
  const reach = Math.sin(progress * Math.PI);
  c.save();
  c.translate(
    12 + 4 * reach + blend,
    7 * Math.sin(angle) * (1 - blend) + 6 * blend,
  );
  c.rotate((angle + Math.PI / 2) * (1 - blend) + 0.41 * blend);
  if (weapon) weaponPlate(weapon, clock);
  else sprite(blade, 0, 5, 2);
  c.restore();
  if (t >= 0.8) return;
  c.save();
  c.scale(1, h.slash);
  const tip = (progress - 0.5) * 2.85;
  c.translate(9, 0);
  c.globalAlpha *= Math.min(1, (0.8 - t) * 4);
  const tail = Math.min(1.9, progress * 2.85);
  ring(0, 0, 31, "#1e90ff66", 10, tip - tail, tip);
  ring(
    0,
    0,
    33,
    weapon ? rarities[weapon.quality].color : "#59f7ffcc",
    5,
    tip - tail * 0.78,
    tip,
  );
  ring(0, 0, 35, "#edffff", 2, tip - tail * 0.6, tip);
  c.restore();
}
function drawHero(h = hero, clock = time, gear = null) {
  const weapon = gear?.[0].worn,
    armor = gear?.[1].worn,
    shoes = gear?.[2].worn,
    charm = gear?.[3].worn;
  const { x, y } = h;
  const dash = h.dash / 0.16;
  const stride = Math.sin(h.stride) * h.run;
  const bob =
    Math.sin(clock * 3) * (1 - h.run) - Math.abs(stride) * 2 + dash * 3;
  const face = h.swing > 0.08 ? h.attackFace : h.face;
  shadow(x, y + 15, 18);
  for (const echo of h.trail) {
    c.globalAlpha = (0.42 * echo.life) / 0.135;
    sprite(knight, echo.x, echo.y + 16, 2, echo.face < 0);
    glow(
      echo.x,
      echo.y,
      24,
      shoes ? gearLight[shoes.quality] : "40,214,255",
      0.8,
    );
  }
  c.globalAlpha = 1;
  if (armor)
    glow(
      x,
      y,
      40,
      gearLight[armor.quality],
      0.44 + Math.sin(clock * 3) * 0.1 + armor.rank * 0.032,
    );
  else glow(x, y, 40, "39,207,255", 0.25);
  if (h.cool > 0)
    ring(x, y, 24, "#67faff", 2, 0, tau * (1 - h.cool / (h.coolMax || 1.1)));
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  if (h.hit > 0 && !dash) c.globalAlpha = 0.8 + 0.19 * Math.cos(h.hit * 34);
  for (const side of [-1, 1]) {
    const step = side * stride;
    const footX = side * 5 + step * 3 - dash * 4,
      footY = 16 - Math.max(0, step) * 4;
    if (shoes) drawBoot(shoes, footX, footY, step, clock);
    else sprite(foot, footX, footY, 2);
  }
  c.translate(0, 9 + bob);
  c.rotate(0.1 * h.lean * face + 0.23 * dash);
  // Scarf streams behind the shoulder while the boots follow the stride.
  if (weapon?.variant === 1) {
    c.save();
    c.translate(-11, -4);
    c.rotate(-0.66 + 0.17 * Math.sin(clock * 3));
    weaponPlate(weapon, clock);
    c.restore();
  }
  if (!armor)
    for (let i = 0; i < 7; i++) {
      const offset = 2 * Math.sin(clock * 10 - i * 0.9);
      box(-8 - 2 * i, -10 + offset - i * dash, 3, 4, "#127da5");
      box(-8 - 2 * i, -11 + offset - i * dash, 3, 2, "#48e3fa");
    }
  if (armor) drawSuit(armor, dash, clock);
  else sprite(torso, 0, 3, 2);
  c.translate(0, -6);
  drawSword(h, weapon, clock);
  c.restore();
  if (charm) drawCharm(charm, clock);
  if (h.castTime > 0) {
    c.save();
    c.globalAlpha = h.castTime / 0.28;
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + time * 4;
      const r = 20 + (0.28 - h.castTime) * 70;
      box(x + r * Math.cos(a), y + r * Math.sin(a), 3, 3, h.castColor);
    }
    c.restore();
  }
}
function render() {
  if (inHorde) return drawHorde(horde);
  drawArena(level, time);
  drawFields();
  for (const f of foes)
    if (f.wind > 0) {
      ring(f.x, f.y, f.range, "#ff566b", 1.5);
      ring(
        f.x,
        f.y,
        f.range * (1 - f.wind / (f.boss ? 0.83 : 0.52)),
        "#ff405699",
        4,
      );
    }
  for (const o of [...foes, hero].sort((a, b) => a.y - b.y)) {
    if (o === hero) {
      drawHero();
      continue;
    }
    const overlap = o.y >= hero.y && distance(o, hero) < (o.boss ? 46 : 23);
    if (overlap) c.globalAlpha = 0.58;
    drawFoe(o);
    c.globalAlpha = 1;
  }
  drawMagic();
  for (const s of shots) drawShot(s);
  for (const e of effects) {
    c.globalAlpha = Math.min(1, e.life * 9);
    box(e.x, e.y, 2, 2, e.color);
  }
  c.globalAlpha = 1;
}

// Split long frames so collision checks and cooldowns stay accurate even on slow displays.
let last = performance.now();
setupSkills();
setupAtlas();
room(1);
setupOverdrive();
render();
initProgress();
function advance(elapsed) {
  if (inHorde) return advanceHorde(elapsed);
  time += elapsed;
  if (mode !== "play") return;
  const steps = Math.ceil(elapsed * 120);
  for (let i = 0; i < steps && mode === "play"; i++) update(elapsed / steps);
}
function frame(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  if (mode === "ready" || mode === "play") {
    advance(dt);
    if (mode === "play") {
      updateMusic();
      if (!inHorde) showCooldowns();
      else {
        autosaveArena();
        if (horde.age >= horde.nextHud) updateBattleUI();
      }
    }
    needsRedraw = true;
  }
  // A key press can also end a fight between frames.
  if (needsRedraw) {
    render();
    needsRedraw = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
