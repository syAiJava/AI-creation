// Skill definitions also drive the action bar and the between-floor choices.
const skills = [
  {
    key: "K",
    name: "冰霜新星",
    color: "#64edff",
    cd: 5,
    desc: "群体冻结 · 挥剑碎冰",
    stat: "碎冰伤害",
    base: 4,
    step: 2,
    icon: [
      "....t....",
      ".t..w..t.",
      "..t.w.t..",
      "...twt...",
      "twwwwwwwt",
      "...twt...",
      "..t.w.t..",
      ".t..w..t.",
      "....t....",
    ],
  },
  {
    key: "L",
    name: "连锁炎爆",
    color: "#ffad62",
    cd: 4,
    desc: "自动追击 3 个目标",
    stat: "单体伤害",
    base: 3,
    step: 1,
    icon: [
      ".....r...",
      "....rr...",
      "...rgg..r",
      ".r.ggg.gr",
      ".rgggyggr",
      "rgggyyggg",
      "rggyyywgg",
      ".rgyyyyg.",
      "..rgggg..",
    ],
  },
  {
    key: "R",
    name: "星辉护盾",
    color: "#c69aff",
    cd: 8,
    desc: "短暂无敌 · 消除弹幕",
    stat: "无敌时间",
    base: 1.8,
    step: 1,
    unit: " 秒",
    icon: [
      "....l....",
      "..llwll..",
      "llpppppll",
      "lpvvwvvpl",
      "lpvwwwvpl",
      ".lpvwvpl.",
      ".lpvvvpl.",
      "..lpppl..",
      "...lll...",
    ],
  },
];
let ranks, cooldowns, spells;
function skillPower(i, extra = 0) {
  const s = skills[i];
  return s.base + (ranks[i] + extra) * s.step;
}
function showUpgrades() {
  get("choices")
    .querySelectorAll("output")
    .forEach((o, i) => {
      const s = skills[i];
      o.textContent =
        s.stat +
        " " +
        skillPower(i) +
        " → " +
        skillPower(i, 1) +
        (s.unit || "");
    });
}
function setupSkills() {
  skills.forEach((s, i) => {
    const btn = document.createElement("button");
    btn.style.setProperty("--accent", s.color);
    btn.innerHTML =
      '<canvas width="13" height="13"></canvas><div><b>' +
      s.name +
      "</b><em>" +
      s.desc +
      "</em></div><output></output><kbd>" +
      s.key +
      "</kbd>";
    get("skills").append(btn);
    s.button = btn;
    c = btn.querySelector("canvas").getContext("2d");
    sprite(s.icon, 6, 11);
    c = ctx;
    btn.onclick = () => {
      if (mode === "ready") state("play");
      if (mode === "play") cast(i);
      btn.blur();
    };
    const choice = document.createElement("button");
    choice.style.setProperty("--accent", s.color);
    choice.innerHTML =
      '<canvas width="13" height="13"></canvas><b>' +
      (i + 1) +
      " · " +
      s.name +
      "</b><output></output>";
    const icon = choice.querySelector("canvas");
    icon.getContext("2d").drawImage(btn.querySelector("canvas"), 0, 0);
    choice.onclick = () => upgrade(i);
    get("choices").append(choice);
  });
}
function upgrade(i) {
  if (mode !== "clear") return;
  ranks[i]++;
  tone(440, 1320, 0.35);
  room(level + 1);
}
function resetSkills(n) {
  if (practice) {
    // Each practice room gets exactly the number of upgrades available on entry.
    ranks = [0, 0, 0];
    for (let j = 0; j < n - 1; j++) ranks[j % 3]++;
  } else if (n === 1) ranks = [0, 0, 0];
  cooldowns = [0, 0, 0];
  spells = [];
  skills.forEach((s, i) => {
    s.button.querySelector("b").textContent =
      s.name + (ranks[i] ? " +" + ranks[i] : "");
    s.button.title =
      s.desc +
      "，冷却 " +
      s.cd +
      " 秒。" +
      s.stat +
      " " +
      skillPower(i) +
      (s.unit || "");
  });
  showCooldowns();
}
function showCooldowns() {
  skills.forEach((s, i) => {
    const t = cooldowns[i];

    const output = s.button.querySelector("output");
    const label = t > 0 ? (Math.ceil(t * 10) / 10).toFixed(1) + "s" : "就绪";
    if (output.textContent !== label) {
      output.textContent = label;
      s.button.style.setProperty("--charge", 100 * (1 - t / s.cd) + "%");
    }
    s.button.classList.toggle("charging", t > 0);
    const disabled = (mode !== "play" && mode !== "ready") || t > 0;
    if (s.button.disabled !== disabled) s.button.disabled = disabled;
  });
}
function cast(i) {
  if (cooldowns[i] > 0) return;
  hero.castTime = 0.28;
  hero.castColor = skills[i].color;
  cooldowns[i] = skills[i].cd;
  const { x, y } = hero;
  if (i === 0) {
    tone(1500, 180, 0.5);
    spells.push({ x, y, life: 0.48 });
    stage.hazards = stage.hazards.filter(
      (h) => h.type !== "spore" || distance(h, hero) > 135,
    );
    // A phase change can summon new actors. Only freeze the original targets.
    for (const f of [...foes])
      if (distance(f, hero) <= 135) {
        if (f.action) {
          f.action = null;
          f.timer = Math.max(f.timer, 0.55);
        }
        f.freeze = f.boss ? 1 : 2.2;
        f.wind = 0;
        hitFoe(f, 1, skills[0].color);
      }
  } else if (i === 1) {
    tone(120, 760, 0.24);
    const targets = [...foes];
    let from = { x, y };
    for (let j = 0; j < 3 && targets.length; j++) {
      targets.sort((a, b) => distance(a, from) - distance(b, from));
      const f = targets.shift();
      const to = { x: f.x, y: f.y };
      spells.push({ from, to, life: 0.36 });
      hitFoe(f, skillPower(1), skills[1].color);
      from = to;
    }
  } else {
    hero.shield = skillPower(2);
    tone(320, 990, 0.5);
    for (const s of shots) burst(s, skills[2].color);
    shots = [];
  }
  finishHits();
  showCooldowns();
}
function tickSkills(dt) {
  hero.shield = Math.max(0, hero.shield - dt);
  for (let i = 0; i < cooldowns.length; i++)
    cooldowns[i] = Math.max(0, cooldowns[i] - dt);
  for (const s of spells) s.life -= dt;
  if (spells.length) spells = spells.filter((s) => s.life > 0);
}
function drawMagic() {
  c.save();
  for (const s of spells) {
    c.globalAlpha = Math.min(1, s.life * 4);
    if (s.from) {
      const { from: a, to: b } = s;
      for (let j = 0; j <= 36; j++) {
        const k = j / 36,
          x = a.x + (b.x - a.x) * k,
          y = a.y + (b.y - a.y) * k + 3 * Math.sin(j * 2 + time * 38);
        box(x - 3, y - 3, 6, 6, "#ff5619");
        box(x - 1, y - 1, 3, 3, "#fff098");
      }
      glow(b.x, b.y, 28, "255,104,22", 0.8);
    } else {
      const r = 135 * (1 - (s.life / 0.48) ** 3);
      ring(s.x, s.y, r, "#46ceff66", 10);
      ring(s.x, s.y, r, "#bdffff", 2);
      for (let j = 0; j < 28; j++) {
        const a = (j * tau) / 28;
        box(s.x + r * Math.cos(a), s.y + r * Math.sin(a), 3, 3, "#ecffff");
      }
    }
  }
  c.restore();
  for (const f of foes)
    if (f.freeze > 0) {
      glow(f.x, f.y, 27, "42,222,255", 0.72);
      sprite(skills[0].icon, f.x, f.y - 12);
    }
  if (hero.shield > 0) {
    const { x, y } = hero;
    glow(x, y, 36, "177,98,255", 0.35);
    ring(x, y, 26, "#dcb1ff", 2);
    for (let j = 0; j < 3; j++) {
      let a = time * 4 + (j * tau) / 3;
      ring(x, y, 30, "#f9edff", 2, a, a + 1);
    }
  }
}
