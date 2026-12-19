// The expedition and the arena retain independent runs between tab switches.
let inHorde = false,
  expeditionMode,
  arenaMode,
  steerPointer,
  pointerSlash = false;
const weapons = [
  {
    name: "万剑归宗",
    detail: "飞剑穿透 · 连续扫射",
    icon: [
      "..........aww",
      ".........awwt",
      "......t.awwt.",
      ".....t.awwt..",
      "....t.awwt...",
      "..g..awut....",
      "..ygawu...t..",
      "...ygu...t...",
      "...ugy..t....",
      "..gu.yg......",
      ".go...g......",
      "gy...........",
      "g............",
    ],
  },
  {
    name: "九霄雷链",
    detail: "闪电跳跃 · 群体连锁",
    icon: [
      "......llwww..",
      ".....lwwll...",
      ".....lwwl....",
      "....pwwl.....",
      "...plwl......",
      "..plwwwwwwlp.",
      ".pllllwwwlp..",
      ".....pwwlp...",
      "....plwlp....",
      "....lllp.....",
      "...llp.......",
      "..ll.........",
      ".l...........",
    ],
  },
  {
    name: "陨星火雨",
    detail: "锁定落点 · 范围爆破",
    icon: [
      "............g",
      "...........gc",
      "......c...gg.",
      ".....c..gygc.",
      "....cg.gygc..",
      "...cgygygg.cc",
      "..cgyyyygcgc.",
      ".cgywwyyggc..",
      ".gywwwwygc...",
      ".gywwwygc....",
      ".cgyyygc.....",
      "..cgggc......",
      "...ccc.......",
    ],
  },
];
let weaponButtons, actionButtons;
function swapMode(arena) {
  if (arena === inHorde) return;
  if (inHorde && mode === "play") saveArena(true);
  if (get("inventory").open) closeInventory();
  if (!get("atlas").hidden) closeMap();
  const save = { mode, beforePause };
  if (inHorde) arenaMode = save;
  else expeditionMode = save;
  const restore = arena ? arenaMode : expeditionMode;
  inHorde = arena;
  // One backing pixel per arena pixel avoids rescaling hundreds of moving
  // sprites. Restore the expedition's original high-DPI grid on return.
  canvas.width = arena ? 640 : 480 * pixelScale;
  canvas.height = arena ? 360 : 270 * pixelScale;
  ctx.scale(canvas.width / 480, canvas.width / 480);
  ctx.imageSmoothingEnabled = false;
  keys.clear();
  resetPointer();
  document
    .querySelectorAll("footer kbd")
    .forEach((k) => k.classList.remove("active"));
  document.querySelector("main").classList.toggle("survival", inHorde);
  get("hordeTab").setAttribute("aria-pressed", String(arena));
  get("expeditionTab").setAttribute("aria-pressed", String(!arena));
  document.title = "霜火地牢 · " + (arena ? "无双割草" : "七层远征");
  if (!restore) return freshHorde();
  beforePause = restore.beforePause;
  state(restore.mode);
  render();
}
function freshHorde() {
  restoredRun = false;
  keys.clear();
  resetPointer();
  horde = makeBattle(horde?.cheat, horde?.weapon);
  state("ready");
}
function hordeClock() {
  const t = Math.floor(horde.age);
  return (
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}
function hordeSummary() {
  return (
    "第 " +
    horde.wave +
    " 波　·　" +
    fronts[horde.biome].name +
    "　·　" +
    hordeClock()
  );
}
function hordeModal() {
  const r = horde;
  const score =
    "击败 " + r.kills + "　·　最高 " + r.best + " 连斩　·　首领 " + r.bosses;
  if (mode === "dead") return ["战斗结束", score, "再来一局"];
  if (mode === "pause") return ["已暂停", score, "继续战斗"];
}
function startHorde() {
  if (mode === "ready") {
    restoredRun = false;
    state("play");
  }
}
function toggleCheat() {
  if (!inHorde || mode === "dead") return;
  const r = horde;
  r.cheat = !r.cheat;
  refreshStats(r);
  if (r.cheat) {
    r.hero.hp = r.stats.health;
    r.charge = 100;
    for (const key in r.cds) r.cds[key] = 0;
    r.hero.cool = 0;
  } else r.hero.hit = 1.2;
  if (mode === "ready" && !restoredRun) r.charge = r.cheat ? 100 : 0;
  if (mode === "play")
    banner(
      r,
      r.cheat ? "无敌 · 火力全开" : "挑战模式 · 注意生命",
      "#ffe68d",
      5,
    );
  tone(r.cheat ? 380 : 720, r.cheat ? 840 : 300, 0.15);
  updateBattleUI();
  saveArena();
}
function chooseWeapon(i) {
  if (mode === "dead" || horde.weapon === i) return;
  horde.weapon = i;
  horde.fire = Math.min(horde.fire, 0.075);
  tone(460, 750 + i * 115, 0.12, 0.093);
  updateBattleUI();
  saveArena();
}
function action(key) {
  if (!inHorde) return;
  startHorde();
  if (mode !== "play") return;
  castHorde(horde, key);
  updateBattleUI();
}
function hordeKey(e) {
  const key = e.code;
  if (inventoryKey(e)) return;
  if (
    !controls.includes(key) &&
    !key.startsWith("Arrow") &&
    !/^(Digit[123]|Enter|KeyG|KeyF)$/.test(key)
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if (key === "Escape") return togglePause();
  if (key === "Enter")
    return get("modal").hidden ? startHorde() : get("resume").click();
  if (key === "KeyG") return toggleCheat();
  if (key.startsWith("Digit")) return chooseWeapon(Number(key.slice(-1)) - 1);
  if (mode !== "play" && mode !== "ready") return;
  keys.add(key);
  action(key);
}
function resetPointer() {
  steerPointer = null;
  pointerSlash = false;
}
function steerHorde() {
  if (!steerPointer) return direction();
  const { x, y } = steerPointer;
  const d = Math.hypot(x, y);
  if (d < 7) return [0, 0];
  const size = Math.max(d, 36);
  return [x / size, y / size];
}
function setupOverdrive() {
  setupInventory();
  setupCharacter();
  get("hordeTab").onclick = () => swapMode(true);
  get("expeditionTab").onclick = () => swapMode(false);
  get("cheat").onclick = toggleCheat;
  get("launch").onclick = startHorde;
  get("nova").onclick = () => action("KeyQ");
  get("tally").getContext("2d").drawImage(bitmap(skull), 0, 0);
  weaponButtons = weapons.map((w, i) => {
    const b = document.createElement("button");
    b.style.setProperty("--accent", elements[i]);
    b.innerHTML =
      '<canvas width="13" height="13"></canvas><div><b>' +
      w.name +
      "</b><div>" +
      w.detail +
      "</div></div><output>自动</output><kbd>" +
      (i + 1) +
      "</kbd>";
    b.querySelector("canvas").getContext("2d").drawImage(bitmap(w.icon), 0, 0);
    b.onclick = () => chooseWeapon(i);
    b.title = "按 " + (i + 1) + " 切换至" + w.name;
    get("arsenal").append(b);
    return b;
  });
  actionButtons = Array.from(get("actions").querySelectorAll("button"));
  for (const b of actionButtons) {
    const key = b.dataset.key;
    b.onclick = () => action(key);
    if (key === "KeyJ") {
      b.onpointerdown = (e) => {
        if (mode !== "ready" && mode !== "play") return;
        unlockAudio();
        b.setPointerCapture(e.pointerId);
        pointerSlash = true;
        action(key);
      };
      b.onlostpointercapture = () => {
        pointerSlash = false;
      };
    }
  }
  // Anchor the virtual stick where the finger first lands. A tap alone starts auto-fire.
  canvas.onpointerdown = (e) => {
    if (
      !inHorde ||
      e.button !== 0 ||
      steerPointer ||
      !["ready", "play"].includes(mode)
    )
      return;
    unlockAudio();
    startHorde();
    canvas.setPointerCapture(e.pointerId);
    const bounds = canvas.getBoundingClientRect();
    steerPointer = {
      id: e.pointerId,
      atX: e.clientX,
      atY: e.clientY,
      baseX: ((e.clientX - bounds.left) * 640) / bounds.width - 320,
      baseY: ((e.clientY - bounds.top) * 360) / bounds.height - 180,
      scale: 640 / bounds.width,
      x: 0,
      y: 0,
    };
  };
  canvas.onpointermove = (e) => {
    const p = steerPointer;
    if (!p || p.id !== e.pointerId) return;
    p.x = (e.clientX - p.atX) * p.scale;
    p.y = (e.clientY - p.atY) * p.scale;
  };
  canvas.onlostpointercapture = () => {
    steerPointer = null;
  };
  swapMode(true);
}
function setLabel(el, label) {
  const text = String(label);
  if (el.textContent !== text) el.textContent = text;
}
function meter(id, value) {
  const property =
    "scaleX(" + Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000 + ")";
  const el = get(id);
  if (el.style.transform !== property) el.style.transform = property;
}
function updateBattleUI() {
  const r = horde;
  r.nextHud = r.age + 0.05;
  const ready = mode === "ready",
    ended = mode === "dead";
  if (!ready && mode !== "play") resetPointer();
  get("launchChoices").hidden = get("opening").hidden = !ready;
  get("newRun").hidden = !restoredRun;
  if (ready) {
    setLabel(
      get("launch").firstElementChild,
      restoredRun ? "继续游戏" : "开始割草",
    );
    setLabel(
      get("opening"),
      restoredRun
        ? "Lv." + r.level + " · 第 " + r.wave + " 波 · 击败 " + r.kills + " 只"
        : "移动即开战 · 自动攻击 · 捡装备变强",
    );
  }
  get("cheat").disabled = ended;
  const enabled = String(r.cheat);
  if (get("cheat").getAttribute("aria-pressed") !== enabled)
    get("cheat").setAttribute("aria-pressed", enabled);
  setLabel(get("cheat").querySelector("b"), r.cheat ? "作弊开启" : "作弊关闭");
  setLabel(get("rank"), "LV. " + r.level);
  setLabel(
    get("condition"),
    (r.cheat ? "∞ " : "♥ ") + Math.ceil(r.hero.hp) + " / " + r.stats.health,
  );
  meter("blood", r.hero.hp / r.stats.health);
  updateLootUI(r);
  updateCharacter(r);
  meter("xp", r.xp / r.need);
  const companion = get("companion");
  companion.hidden = !r.drake;
  if (r.drake) {
    companion.style.color = fronts[r.drake.kind].color;
    setLabel(
      companion,
      companions[r.drake.kind].name + " · " + Math.ceil(r.drake.life) + "s",
    );
  }
  setLabel(get("clock"), hordeClock());
  setLabel(get("realmName"), "第 " + r.wave + " 波 · " + fronts[r.biome].name);
  setLabel(get("kills"), r.kills.toLocaleString("en-US"));
  setLabel(get("crowd"), "在场 " + r.mobs.length);
  get("combo").hidden = r.combo < 2;
  if (r.combo >= 2) {
    setLabel(get("combo").firstElementChild, r.combo);
    meter("chain", r.streak / comboTime);
  }
  get("notice").hidden = ready || (r.noticeTime <= 0 && r.fury <= 0);
  if (!get("notice").hidden) {
    const combo = r.noticeTime <= 0;
    setLabel(
      get("notice"),
      combo ? "狂热 · 三系齐射 " + r.fury.toFixed(1) + "s" : r.notice,
    );
    get("notice").style.color = combo ? "#ffdc78" : r.noticeColor;
  }
  const b = r.boss;
  get("hordeBoss").hidden = !b;
  if (b) {
    setLabel(get("hordeBoss").firstElementChild, b.name);
    meter("bossLife", b.hp / b.max);
  }
  get("nova").classList.toggle("charged", r.charge >= 100);
  get("nova").disabled = !(ready || mode === "play") || r.charge < 100;
  meter("charge", r.charge / 100);
  setLabel(
    get("nova").querySelector("output"),
    r.charge >= 100 ? "就绪" : Math.floor(r.charge) + "%",
  );
  weaponButtons.forEach((b, i) => {
    const active = String(i === r.weapon);
    if (b.getAttribute("aria-pressed") !== active)
      b.setAttribute("aria-pressed", active);
    b.disabled = ended;
    b.classList.toggle("frenzy", r.fury > 0);
  });
  for (const b of actionButtons) {
    const key = b.dataset.key,
      cd = r.cds[key];
    b.disabled = !ready && mode !== "play";
    b.classList.toggle("cooling", cd > 0);
    setLabel(
      b.firstElementChild,
      cd > 0.05 ? cd.toFixed(1) : key.replace("Key", ""),
    );
  }
}
