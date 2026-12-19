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
const spots = [
  [111, 126],
  [365, 184],
  [135, 207],
  [346, 106],
  [190, 93],
  [275, 224],
  [240, 97],
];
function hud() {
  get("hp").innerHTML = Array.from(
    { length: 10 },
    (_, i) => '<i class="' + (i < hero.hp ? "full" : "") + '"></i>',
  ).join("");
  get("health").textContent = hero.hp + " / 10";
  get("floor").textContent = ["第一层", "第二层", "第三层"][level - 1];
  get("gold").textContent = hero.gold;
  document.querySelector("footer span").textContent = "×" + hero.potions;
}
function state(next) {
  mode = next;
  syncAudio();
  last = performance.now();
  queued.clear();
  const data = {
    pause: [
      "已暂停",
      "第 " + level + " 层 · 剩余 " + foes.length + " 个敌人",
      "继续战斗",
    ],
    dead: [
      "挑战失败",
      "止步第 " + level + " 层 · 获得 " + hero.gold + " 金币",
      "重新挑战",
    ],
    won: [
      "地牢已征服",
      "三层全部肃清 · 获得 " + hero.gold + " 金币",
      "再玩一次",
    ],
    clear: [
      "选择一项强化",
      "按 1 / 2 / 3 或点击选择，进入下一层时恢复 2 点生命",
      "",
    ],
  }[mode];
  get("modal").hidden = !data;
  get("choices").hidden = mode !== "clear";
  get("resume").hidden = mode === "clear";
  showCooldowns();
  get("bars").setAttribute(
    "d",
    mode === "pause" ? "M7 5L18 12L7 19Z" : "M8 5v14m8-14v14",
  );
  get("pause").ariaLabel = mode === "pause" ? "继续" : "暂停";
  if (data) {
    keys.clear();
    document
      .querySelectorAll("footer kbd")
      .forEach((k) => k.classList.remove("active"));
    document.querySelector("h2").textContent = data[0];
    document.querySelector("p").textContent = data[1];
    get("resume").textContent = data[2];
  }
}
function room(n) {
  level = n;
  keys.clear();
  buildRoom(n);
  effects = [];
  shots = [];
  hero = {
    x: 240,
    y: 156,
    hp: n === 1 ? 10 : Math.min(10, hero.hp + 2),
    gold: n === 1 ? 0 : hero.gold,
    potions: n === 1 ? 2 : hero.potions,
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
  foes = spots.slice(0, [4, 6, 7][n - 1]).map(([x, y], i) => {
    let boss = i === 6,
      fly = i % 4 >= 2 && !boss,
      hp = boss ? 30 : fly ? 2 + n : 4 + n;
    return {
      x,
      y,
      freeze: 0,
      fly,
      boss,
      hp,
      max: hp,
      speed: boss ? 29 : fly ? 39 + n * 4 : 19 + n * 4,
      range: boss ? 52 : 27,
      wind: 0,
      rest: 0,
      hit: 0,
      phase: i * 7,
      motion: i * 7,
      shotDelay: 1.5,
    };
  });
  hud();
  resetSkills(n);
  state("ready");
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
  else if (mode === "dead" || mode === "won") room(1);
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
    if (!e.target.closest("#audio, #pause")) unlockAudio();
  },
  true,
);
window.addEventListener(
  "keydown",
  (e) => {
    if (
      !e.repeat &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      (controls.includes(e.code) ||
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
  if (e.ctrlKey || e.metaKey || e.altKey) return;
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
  for (const f of foes) {
    const d = distance(hero, f);
    if (d > (f.boss ? 62 : 49)) continue;
    if (d < nearest) {
      nearest = d;
      hero.face = f.x >= hero.x ? 1 : -1;
    }
    const frozen = f.freeze > 0;
    f.freeze = 0;
    hitFoe(f, frozen ? 4 + 2 * ranks[0] : 1, frozen ? "#78faff" : "#efbaff");
    if (!f.boss) {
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
  if (f.boss && oldHp > f.max / 2 && f.hp <= f.max / 2) {
    f.x = hero.x >= 240 ? 98 : 382;
    f.y = 156;
    f.wind = 0;
    f.freeze = 0;
    f.shotDelay = 1;
    burst(f, "#fc285d");
  }
  if (f.hp === 0) {
    hero.gold += f.boss ? 50 : 10;
    tone(650, 1300, 0.22);
    hud();
  }
}
function finishHits() {
  foes = foes.filter((f) => f.hp > 0);
  if (!foes.length) state(level === 3 ? "won" : "clear");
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
  for (const f of foes) {
    f.hit -= dt;
    if (f.freeze > 0) {
      f.freeze -= dt;
      continue;
    }
    f.motion += dt;
    f.rest -= dt;
    const d = distance(h, f) || 0.01;
    if ((f.boss || (f.fly && level > 1)) && (f.shotDelay -= dt) <= 0) {
      f.shotDelay = !f.boss ? 3 : f.hp <= f.max / 2 ? 1.35 : 2;
      const angle = Math.atan2(h.y - f.y, h.x - f.x);
      const spread = f.boss ? 2 : 0;
      for (let i = -spread; i <= spread; i++) {
        const a = angle + i * 0.48;
        shots.push({
          x: f.x,
          y: f.y,
          vx: Math.cos(a) * 76,
          vy: Math.sin(a) * 76,
        });
      }
      tone(200, 490, 0.2);
    }
    if (f.boss && f.hp <= f.max / 2) continue;
    if (f.wind > 0) {
      f.wind -= dt;
      if (f.wind <= 0) {
        f.rest = 0.8;
        if (d < f.range && h.hit <= 0) {
          damage(f.boss ? 3 : 1);
          if (mode === "dead") return;
        }
      }
    } else if (f.rest <= 0) {
      if (d < f.range - 6) f.wind = f.boss ? 0.83 : 0.52;
      else {
        f.x += ((h.x - f.x) / d) * f.speed * dt;
        f.y += ((h.y - f.y) / d) * f.speed * dt;
        for (const other of foes) {
          const gap = distance(other, f);
          if (gap && gap < 27) {
            f.x += ((f.x - other.x) / gap) * dt * 36;
            f.y += ((f.y - other.y) / gap) * dt * 36;
          }
        }
        bound(f);
      }
    }
  }
  shots = shots.filter((s) => {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (distance(s, h) < 12) {
      damage(2);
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
  const { x, y, boss, fly, motion } = f;
  const beat = Math.sin(motion * 14);
  const wind = Math.min(1, f.wind * 5);
  const recoil = Math.max(0, f.hit / 0.12);
  const hop = Math.max(0, Math.sin(motion * 7)) * (1 - wind);
  shadow(x, y + 12, boss ? 25 : 15 - hop * 2);
  c.save();
  c.translate(x, y + 12);
  if (fly) {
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
  if (f.hp < f.max || boss) {
    const w = boss ? 54 : 24,
      top = y - (boss ? 48 : 26);
    box(x - w / 2 - 1, top - 1, w + 2, 5, "#090919");
    box(x - w / 2, top, Math.ceil((w * f.hp) / f.max), 3, "#f85676");
  }
}
function drawSword(h) {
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
  sprite(blade, 0, 5, 2);
  c.restore();
  if (t >= 0.8) return;
  c.save();
  c.scale(1, h.slash);
  const tip = (progress - 0.5) * 2.85;
  c.translate(9, 0);
  c.globalAlpha *= Math.min(1, (0.8 - t) * 4);
  const tail = Math.min(1.9, progress * 2.85);
  ring(0, 0, 31, "#1e90ff66", 10, tip - tail, tip);
  ring(0, 0, 33, "#59f7ffcc", 5, tip - tail * 0.78, tip);
  ring(0, 0, 35, "#edffff", 2, tip - tail * 0.6, tip);
  c.restore();
}
function drawHero() {
  const h = hero,
    { x, y } = h;
  const dash = h.dash / 0.16;
  const stride = Math.sin(h.stride) * h.run;
  const bob =
    Math.sin(time * 3) * (1 - h.run) - Math.abs(stride) * 2 + dash * 3;
  const face = h.swing > 0.08 ? h.attackFace : h.face;
  shadow(x, y + 15, 18);
  for (const echo of h.trail) {
    c.globalAlpha = (0.42 * echo.life) / 0.135;
    sprite(knight, echo.x, echo.y + 16, 2, echo.face < 0);
    glow(echo.x, echo.y, 24, "40,214,255", 0.8);
  }
  c.globalAlpha = 1;
  glow(x, y, 40, "39,207,255", 0.25);
  if (h.cool > 0) ring(x, y, 24, "#67faff", 2, 0, tau * (1 - h.cool / 1.1));
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  if (h.hit > 0 && !dash) c.globalAlpha = 0.8 + 0.19 * Math.cos(h.hit * 34);
  for (const side of [-1, 1]) {
    const step = side * stride;
    sprite(foot, side * 5 + step * 3 - dash * 4, 16 - Math.max(0, step) * 4, 2);
  }
  c.translate(0, 9 + bob);
  c.rotate(0.1 * h.lean * face + 0.23 * dash);
  // Scarf streams behind the shoulder while the boots follow the stride.
  for (let i = 0; i < 7; i++) {
    const offset = 2 * Math.sin(time * 10 - i * 0.9);
    box(-8 - 2 * i, -10 + offset - i * dash, 3, 4, "#127da5");
    box(-8 - 2 * i, -11 + offset - i * dash, 3, 2, "#48e3fa");
  }
  sprite(torso, 0, 3, 2);
  c.translate(0, -6);
  drawSword(h);
  c.restore();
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
  c.drawImage(scene, 0, 0);
  for (const x of pillars) torch(x, 43, time + x);
  for (const x of [12, 468]) for (const y of [100, 195]) torch(x, y, time + y);
  for (let i = 0; i < 40; i++)
    box(
      30 + ((i * 113) % 420),
      246 - ((time * 9 + i * 67) % 175),
      1,
      1,
      "#74eaff99",
    );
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
  for (const o of [...foes, hero].sort((a, b) => a.y - b.y))
    o === hero ? drawHero() : drawFoe(o);
  drawMagic();
  for (const s of shots) {
    glow(s.x, s.y, 14, "255,48,89", 0.8);
    box(s.x - 4, s.y - 4, 8, 8, "#fc285d");
    box(s.x - 2, s.y - 2, 4, 4, "#fff58f");
  }
  for (const e of effects) {
    c.globalAlpha = Math.min(1, e.life * 9);
    box(e.x, e.y, 2, 2, e.color);
  }
  c.globalAlpha = 1;
}

// Split long frames so collision checks and cooldowns stay accurate even on slow displays.
let last = performance.now();
setupSkills();
room(1);
render();
function advance(elapsed) {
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
    if (mode === "play") showCooldowns();
    render();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
