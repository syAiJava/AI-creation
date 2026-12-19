const get = (id) => document.getElementById(id),
  keys = new Set();
let hero,
  foes,
  level,
  mode,
  time = 0,
  shots,
  effects,
  sound = true,
  audioContext;
const spots = [
  [111, 126],
  [365, 184],
  [135, 207],
  [346, 106],
  [190, 93],
  [275, 224],
  [240, 97],
];
function tone(freq, end, duration) {
  if (!sound || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  const a = audioContext,
    o = a.createOscillator(),
    g = a.createGain(),
    t = a.currentTime;
  o.type = "triangle";
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.value = 0.16;
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(t + duration);
}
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
get("pause").onclick = togglePause;
get("audio").onclick = () => {
  sound = !sound;
  get("audio").ariaLabel = sound ? "关闭音效" : "开启音效";
  get("waves").setAttribute(
    "d",
    sound ? "M16 8q4 4 0 8m3-11q7 7 0 14" : "M16 9l6 6m0-6l-6 6",
  );
  tone(540, 760, 0.13);
};
window.onblur = () => {
  if (mode === "play") togglePause();
};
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
function press(key) {
  if (mode === "ready" && key !== "KeyQ") state("play");
  if (mode !== "play") return;
  const skill = skills.findIndex((s) => "Key" + s.key === key);
  if (skill >= 0) return cast(skill);
  keys.add(key);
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
    hero.dash = 0.16;
    hero.cool = 1.1;
    hero.hit = Math.max(0.23, hero.hit);
    tone(420, 40, 0.18);
  }
  if (key === "KeyJ") strike();
}
window.onkeydown = (e) => {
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
  hero.swing = 0.21;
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
  for (let key of ["hit", "swing", "delay", "dash", "cool"]) h[key] -= dt;
  let [x, y] = direction();
  if (x) h.face = Math.sign(x);
  h.walk = !!(x || y);
  h.x += (h.dash > 0 ? h.dx * 440 : x * 110) * dt;
  h.y += (h.dash > 0 ? h.dy * 440 : y * 110) * dt;
  bound(h);
  if (keys.has("KeyJ")) strike();
  if (mode !== "play") return;
  for (const f of foes) {
    f.hit -= dt;
    if (f.freeze > 0) {
      f.freeze -= dt;
      continue;
    }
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
function drawFoe(f) {
  let { x, y, boss, fly } = f;
  shadow(x, y + 12, boss ? 25 : 15);
  let bob = Math.sin(time * (fly ? 6 : 3) + f.phase);
  if (f.hit > 0) c.filter = "brightness(2)";
  if (boss) {
    glow(x, y, 45, "235,44,104", 0.5);
    sprite(slime, x, y + 12, 4);
    sprite(skull, x, y - 4, 3);
    sprite(["g...g...g", "gg.gyg.gg", "gyyyyyyyg", "ogggggggo"], x, y - 26, 3);
  } else if (fly) {
    c.save();
    c.translate(Math.round(x), Math.round(y + 4 + bob * 3));
    c.scale(1, 1 + bob * 0.13);
    sprite(bat, 0, 0, 2);
    c.restore();
  } else sprite(slime, x, y + 11 + 2 * bob, 2);
  c.filter = "none";
  if (f.hp < f.max || boss) {
    let w = boss ? 54 : 24,
      top = y - (boss ? 45 : 22);
    box(x - w / 2 - 1, top - 1, w + 2, 5, "#090919");
    box(x - w / 2, top, Math.ceil((w * f.hp) / f.max), 3, "#f85676");
  }
}
function drawHero() {
  const h = hero,
    { x, y } = h;
  shadow(x, y + 15, 18);
  glow(x, y, 40, "39,207,255", 0.25);
  if (h.cool > 0) ring(x, y, 24, "#67faff", 2, 0, tau * (1 - h.cool / 1.1));
  if (h.hit > 0 && Math.floor(time * 13) % 2) c.globalAlpha = 0.58;
  let bob = Math.sin(time * (h.walk ? 21 : 3)) * (h.walk ? 2 : 1);
  sprite(knight, x, y + 16 + bob, 2, h.face < 0);
  c.save();
  c.translate(Math.round(x + 13 * h.face), Math.round(y + 9 + bob));
  c.scale(h.face, 1);
  c.rotate(h.swing > 0 ? 1.9 - h.swing * 12 : 0.41);
  sprite(blade, 0, 5, 2);
  c.restore();
  c.globalAlpha = 1;
  if (h.swing > 0) {
    let a = (1 - h.swing / 0.21) * tau;
    ring(x, y, 39, "#5dfaff77", 9, a - 4, a);
    ring(x, y, 43, "#d9ffff", 2, a - 3, a);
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
  for (const e of effects) box(e.x, e.y, 2, 2, e.color);
}
setupSkills();
room(1);
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (mode === "ready" || mode === "play") time += dt;
  if (mode === "play") update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
