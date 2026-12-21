const el = (id) => document.getElementById(id);
const icons = {
  team: "M3 20v-2a6 5 0 0 1 12 0v2ZM12.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 2q5 0 5 5v2h-4",
  copy: "M9 8h12v13H9zM5 16H3V3h12v2",
  ready: "m4 12 5 5 11-11",
  add: "M4 12h16M12 4v16",
  crown: "M4 17 2 6l6 5 4-8 4 8 6-5-2 11ZM5 21h14",
  door: "M13 4H3v16h10M10 12h12m-5-5 5 5-5 5",
  link: "M8 16h-1a5 5 0 0 1 0-10h3M14 6h3a5 5 0 0 1 0 10h-3m-6-5h8",
  camera: "M2 6h5l2-3h6l2 3h5v14H2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  user: "M5 21v-3a7 5 0 0 1 14 0v3zm11-14a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  zoom: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M7 10h6M10 7v6",
  left: "m14 6-6 6 6 6m7-12-6 6 6 6",
  jacket: "M8 4 4 6 1 16l4 1 2-6v10h10V11l2 6 4-1-3-10-4-2-4 4ZM12 8v13",
  swim: "M7 2 2 11h20l-5-9m-9 4 4 5 4-5M3 15l7 6h4l7-6-9 2Z",
  mute: "M3 8h4l5-4v16l-5-4H3zM16 9l6 6m-6 0 6-6",
  audio: "M3 8h4l5-4v16l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  settings:
    "M10 2h4l.8 2.8 2 .9 2.6-1.1 2 3.6-2.1 2v3.6l2.1 2-2 3.6-2.6-1.1-2 .9L14 22h-4l-.8-2.8-2-.9-2.6 1.1-2-3.6 2.1-2v-3.6l-2.1-2 2-3.6 2.6 1.1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  shield: "M12 2 3.8 5v6.3q0 6.3 8.2 10.7 8.2-4.4 8.2-10.7V5zM8.3 11.7l2.6 2.6 5.1-5.1",
  infinite: "M12 12C8 5 2 5 2 12s6 7 10 0 10-7 10 0-6 7-10 0Z",
  go: "m5 5 7 7-7 7M13 5l7 7-7 7",
  swap: "M3 8h17l-4-4M21 16H4l4 4",
  keyboard: "M2 5h20v14H2ZM5 9h1m3 0h1m3 0h1m3 0h1M6 12h1m3 0h1m3 0h3m-9 3h8",
  trophy: "M6 3h12v5q0 8-6 8T6 8ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10",
  pause: "M8 5v14M16 5v14",
  close: "M5 5l14 14M19 5 5 19",
  skull:
    "M8 21v-4l-4-2V9a8 7 0 0 1 16 0v6l-4 2v4zm3-2v2m2-2v2M7 10l3 1.5-1 2-2-1zm10 0-3 1.5 1 2 2-1zm-5 4v1",
  plus: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  dash: "M2 8h6M1 12h4m-2 4h6m-3-3 7-10-1 8h6l-9 10 2-8zm10-7h5m-4 12h5",
  pulse: "M3 12h4l3-7 4 14 3-7h4M6 4a10 10 0 0 0 0 16M18 4a10 10 0 0 1 0 16",
  fire: "M10 2c1 5-6 7-6 13a8 7 0 1 0 16-1q0-4-3-6l-1 4q-1-7-6-10Zm2 12q-5 6 0 8 5-2 0-8Z",
  aim: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m9-11v6m0 10v6M1 12h6m10 0h6m-11 0h.1",
  cross:
    "M12 2v6m0 8v6M2 12h6m8 0h6M5 8a8 8 0 0 1 3-3m8 0a8 8 0 0 1 3 3m0 8a8 8 0 0 1-3 3m-8 0a8 8 0 0 1-3-3",
  reload: "M4 7a9 9 0 1 1-.4 9M4 2v6h6",
  bolt: "M14 2 4 14h7l-1 8 10-13h-7z",
  heart: "M12 21 3.8 13c-6-6 2-15 8.2-7 6.2-8 14.2 1 8.2 7Z",
  ammo: "M4 21h6V8L7 3 4 8zm10 0h6V8l-3-5-3 5zM4 10h6m4 0h6M4 18h6m4 0h6",
  pierce: "M9 4v5m0 6v5m6-16v5m0 6v5M2 12h20l-4-4m0 8 4-4",
};
function icon(k) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' +
    (k === "pause" ? 3.4 : 1.85) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[k] +
    '"/></svg>'
  );
}
function weaponIcon(i) {
  const path = [
    "M1 13h19l5-4h12V6h7v3h26l6 2h7l6-6h2v6h5v-1h7v4h-12v1h-9v-1h-7l-4 3H53q2 5 10 8l-5 5q-10-6-13-12h-8l-3 9h-6l2-11h-8L4 23H1Zm37 3v3h5l-1-3ZM58 11v2h5v-2Zm8 0v2h5v-2Z",
    "M1 10h13l2 1h11l2-3h5V6h-1V2h15v4h-2v2h30v3h3l4-6h2v6h9v-1h9v5h-9v-1H76v2H57l-3 2 3 9-8 2-3-10h-9l-2 8h-6l3-11h-4l-2-2H16L4 23H1Zm4 6v3l6-4v-1H5Zm33 0v2h6v-2Zm21-5v2h3v-2Zm6 0v2h3v-2Zm6 0v2h3v-2Z",
    "M1 13h29v-2h7V8h-8V3h9l1 1h5V2h6v2h8l5-2v7h-8l-4-1h-4v3h22v2h26v-1h8v5h-8v-1H68v2h-6l6 9h-3l-7-9h-7v8h-9v-7h-8l-2 7h-7l2-10h-6L4 24H1Zm35 3v3h4v-3Z",
    "M2 10h18l4-4h12l2 3h5V5h7l3 4h4v1h13V8h4v2h17V8h5v2h6v2H57v1h45v2H57v1h45v2h-6v2h-5v-2H74v2h-4v-2H57l-3 4H42a9 9 0 1 1-17-4h-9l-4 9H7l2-11H2Zm25 10a6 6 0 1 0 12 0 6 6 0 1 0-12 0Zm3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z",
  ][i];
  return (
    '<svg viewBox="0 0 104 30" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path d="' +
    path +
    '"/></svg>'
  );
}
document.querySelectorAll("[data-icon]").forEach((node) => (node.innerHTML = icon(node.dataset.icon)));
const touchMode = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1;
document.body.classList.toggle("touch", touchMode);
const settingKey = "frostfire.zone07.v1";
const config = {
  volume: 65,
  music: 55,
  shake: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 72,
  sensitivity: 100,
  quality: "auto",
  digits: true,
  assist: touchMode,
  silence: false,
  gun: 0,
  hero: 0,
  outfit: 0,
  shoulder: true,
  endless: false,
  surge: true,
  surgeBest: 0,
  aidedSurgeBest: 0,
  hordeRecord: 0,
  aidedHordeRecord: 0,
  lockMode: "off",
  autoFire: false,
  aidedBest: 0,
  aidedRecord: 0,
  best: 0,
  record: 0,
};
try {
  const previous = JSON.parse(localStorage.getItem(settingKey) || "{}");
  for (const k in config) if (typeof config[k] === typeof previous[k]) config[k] = previous[k];
} catch {}
for (const k of ["hero", "outfit"]) if (config[k] !== 1) config[k] = 0;
if (!Number.isInteger(config.gun) || !guns[config.gun]) config.gun = 0;
if (!["off", "head", "body"].includes(config.lockMode)) config.lockMode = "off";
if (config.lockMode === "off") config.autoFire = false;
if (config.endless) config.surge = true;
const scores = [
  "record",
  "best",
  "aidedBest",
  "aidedRecord",
  "surgeBest",
  "aidedSurgeBest",
  "aidedHordeRecord",
  "hordeRecord",
];
for (const k of ["shake", "volume", "music", "sensitivity", ...scores])
  config[k] = clamp(
    config[k],
    k === "sensitivity" ? 30 : 0,
    k === "sensitivity" ? 220 : scores.includes(k) ? 999999999 : 100,
  );
if (!["auto", "high", "low"].includes(config.quality)) config.quality = "auto";
const persist = () => {
  try {
    localStorage.setItem(settingKey, JSON.stringify(config));
  } catch {}
};
const num = (v, count = 2) => String(v).padStart(count, "0");
const elapsed = (seconds) => num(Math.floor(seconds / 60)) + ":" + num(Math.floor(seconds % 60));
const show = (id, ok) => {
  const n = el(id);
  if (n.hidden === !!ok) n.hidden = !ok;
};
function label(target, text) {
  if (target.textContent !== String(text)) target.textContent = text;
}
function setMode(mode) {
  document.body.dataset.screen = mode;
  for (const [key, id] of [
    ["play", "hud"],
    ["paused", "break"],
    ["wardrobe", "wardrobe"],
    ["armory", "armoryRoom"],
    ["upgrade", "supply"],
    ["squad", "squad"],
  ])
    show(id, mode === key);
  show("result", mode === "won" || mode === "dead");
}
function homeInfo() {
  reflectKit();
  const w = guns[config.gun],
    end = config.endless;
  el("gunOutline").innerHTML = weaponIcon(config.gun);
  label(el("loadName"), w.model);
  el("armory").setAttribute("aria-label", "当前武器 " + w.name + "，更换武器");
  el("survive").setAttribute("aria-pressed", String(!end && !config.surge));
  el("surge").setAttribute("aria-pressed", String(!end && config.surge));
  el("endless").setAttribute("aria-pressed", String(end));
  label(
    el("brief"),
    end
      ? "尸潮无上限，每 3 波迎战一次破城者。"
      : config.surge
        ? el("squadOpen").hidden
          ? "6 波共 1,000 名感染者。抢补给，躲开红圈。"
          : "6 波迎战，单人 1,000 只，组队最多 4,000 只。"
        : "守住北区检查站，挺过 5 波感染者的围攻。",
  );
  const aided = config.lockMode !== "off";
  const score = config[scoreKey(end, aided, config.surge)];
  label(el("recordName"), aided ? "解压最高分" : "最高得分");
  label(el("recordValue"), score ? score.toLocaleString("zh-CN") : "—");
}
function openDialog(id, title, en) {
  const m = el("modal");
  m.className = "";
  for (const k of ["controls", "preferences"]) show(k, k === id);
  label(el("modalTitle"), title);
  el("modalSub").innerHTML = "<i></i>" + en;
  if (!m.open) m.showModal();
  m.querySelector(".panel").scrollTop = 0;
  el("close").focus({ preventScroll: true });
}
function showSupply(g) {
  label(el("supplyTitle"), "第 " + g.wave + " 波肃清");
  el("cards").replaceChildren(
    ...g.options.map((opt, i) => {
      const b = document.createElement("button");
      b.innerHTML =
        icon(opt.icon) + "<kbd>" + (i + 1) + "</kbd><b>" + opt.name + "</b><small>" + opt.desc + "</small>";
      b.onclick = () => acceptSupply(i);
      return b;
    }),
  );
}
function showResults(g) {
  show("continueWave", g.surge && !g.endless && g.mode === "won");
  el("again").classList.toggle("primary", el("continueWave").hidden);
  const key = scoreKey(g.endless, g.assisted, g.surge);
  const best = g.score > config[key];
  if (best) {
    config[key] = g.score;
    persist();
  }
  label(el("verdict"), g.mode === "won" ? (g.surge ? "千人狂潮 · 肃清" : "封锁解除") : "防线失守");
  label(
    el("report"),
    (g.assisted ? "解压模式　" : "") +
      (best ? "新纪录　" : "") +
      "第 " +
      g.wave +
      " 波　 · 　" +
      elapsed(g.clock) +
      "　 · 　得分 " +
      g.score.toLocaleString("zh-CN"),
  );
  el("stats").innerHTML = [
    ["击杀", g.kills],
    ["爆头", g.heads],
    ["最高连杀", g.bestChain],
  ]
    .map(([k, v]) => "<span>" + k + "<b>" + v + "</b></span>")
    .join("");
}
function sizePool(root, n, tag) {
  while (root.childElementCount < n) root.append(document.createElement(tag));
  for (let i = n; i < root.childElementCount; i++) root.children[i].hidden = true;
}
const bossNames = bossProfiles.map((b) => b.name);
function drawPack(g) {
  const box = el("pack");
  // Keep slots stable after a kill, including when resuming a dropped connection.
  if (box.childElementCount !== g.bossCount) {
    box.replaceChildren(
      ...bossNames.slice(0, g.bossCount).map((name, slot) => {
        const row = document.createElement("div");
        row.className = "chief" + slot;
        row.innerHTML =
          "<b></b><em></em><div><div class='line'><i></i></div><div class='line'><i></i></div></div><span></span>";
        label(row.firstChild, name);
        return row;
      }),
    );
  }
  for (let i = 0; i < g.bossCount; i++) {
    const b = g.bosses.find((v) => v.bossSlot === i);
    const row = box.children[i];
    row.classList.toggle("fallen", !b);
    row.classList.toggle("tracked", !!b && b === g.target?.e);
    row.classList.toggle("winding", b?.wind > 0);
    const health = b ? b.hp / b.max : 0;
    const armor = b?.plate ? b.plate / b.plateMax : 0;
    const [, stage, bars, state] = row.children;
    label(stage, b ? ["", "Ⅰ", "Ⅱ", "Ⅲ"][b.stage] : "");
    bars.firstChild.firstChild.style.transform = "scaleX(" + clamp(health) + ")";
    bars.lastChild.firstChild.style.transform = "scaleX(" + clamp(armor) + ")";
    label(state, !b ? "击破" : b.wind > 0 ? "重击" : Math.ceil(health * 100) + "%");
  }
}
// The crowd and health drops share one small 2D surface. Cache the glows
// once, so an entire wave costs no per-dot style or layout updates. Keep
// the few priority markers in the original layer above the swarm.
function radarBlips(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cells = { "": 0, close: 1, hunter: 2, heal: 3 };
  const atlas = document.createElement("canvas"),
    cell = 52;
  atlas.width = 4 * cell;
  atlas.height = cell;
  const brush = atlas.getContext("2d");
  if (!brush) return null;
  const colors = ["#ff613b", "#ff3624", "#f852ed", "#70ffb3"];
  for (let i = 0; i < colors.length; i++) {
    brush.fillStyle = colors[i];
    brush.shadowColor = ["#ff351b", "#ff351b", "#ff318f", "#1bff8e"][i];
    brush.shadowBlur = i === 2 ? 12 : 10;
    brush.beginPath();
    brush.arc(cell * (i + 0.5), cell / 2, [5, 7, 6, 5][i], 0, TAU);
    brush.fill();
  }
  let width = 0,
    viewWidth = 0,
    viewHeight = 0;
  return {
    clear() {
      if (!width || viewWidth !== innerWidth || viewHeight !== innerHeight) {
        viewWidth = innerWidth;
        viewHeight = innerHeight;
        const span = canvas.clientWidth;
        if (span && span !== width) {
          width = span;
          canvas.width = canvas.height = width * 2;
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    put(kind, u, v) {
      const index = cells[kind];
      if (index === undefined || !width) return false;
      const x = Math.round(u * canvas.width) - cell / 2;
      const y = Math.round(v * canvas.height) - cell / 2;
      ctx.drawImage(atlas, index * cell, 0, cell, cell, x, y, cell, cell);
      return true;
    },
  };
}
let swarmRadar;
function drawRadar(g, frame) {
  const p = g.player,
    cy = Math.cos(frame.yaw),
    sy = Math.sin(frame.yaw),
    box = el("dots");
  if (swarmRadar === undefined) swarmRadar = radarBlips(el("blips"));
  swarmRadar?.clear();
  let i = 0;
  function dotAt(x, z, kind) {
    const scale = 0.45 / Math.max(17, Math.hypot(x, z));
    const u = 0.5 + scale * (x * cy - z * sy),
      v = 0.5 - scale * (x * sy + z * cy);
    if (swarmRadar?.put(kind, u, v)) return;
    if (i >= box.childElementCount) box.append(document.createElement("i"));
    const s = box.children[i++];
    if (s.hidden) s.hidden = false;
    if (s.className !== kind) s.className = kind;
    s.style.left = 100 * u + "%";
    s.style.top = 100 * v + "%";
  }
  for (const e of g.enemies)
    if (!e.dead)
      dotAt(
        e.x - p.x,
        e.z - p.z,
        e.type === 4
          ? g.bossCount > 1
            ? "elite chief" + e.bossSlot
            : "elite"
          : e.type === 5
            ? "hunter"
            : Math.hypot(e.x - p.x, e.z - p.z) < 4
              ? "close"
              : "",
      );
  if (g.beacon?.active) dotAt(g.beacon.x - p.x, g.beacon.z - p.z, "kitDot");
  for (const b of g.pickups) dotAt(b.x - p.x, b.z - p.z, "heal");
  for (const mate of g.allies || [])
    dotAt(mate.p.x - p.x, mate.p.z - p.z, mate.p.hp ? "friend" + mate.id : "rescue");
  for (; i < box.childElementCount; i++) box.children[i].hidden = true;
}
function drawLabels(g, frame) {
  const box = el("labels"),
    lens = innerHeight / 2 / Math.tan(frame.fov * 0.5);
  sizePool(box, config.digits ? g.numbers.length : 0, "i");
  if (!config.digits) return;
  const occupied = [];
  // Keep rising damage numbers clear of the three boss meters and their warnings.
  const pack = g.bossCount > 1 && g.bosses.length;
  const compact = innerHeight <= 600 || innerWidth <= 740;
  const clearTop = Math.max(innerHeight * 0.21, compact ? 108 : 157);
  // Reserve the nearest position for the latest hit. Lift older values
  // clear of nearby hits so fast bursts and piercing shots stay legible.
  for (let i = g.numbers.length - 1; i >= 0; i--) {
    const n = g.numbers[i];
    const a = sub(n.p, frame.eye),
      z = dot(a, frame.z),
      node = box.children[i];
    if (z < 0.28) {
      if (!node.hidden) node.hidden = true;
      continue;
    }
    const x =
      innerWidth * 0.5 + (lens * dot(a, frame.x)) / z + Math.sign(n.bias) * (22 + n.age * 51) + n.bias * 23;
    const anchor = innerHeight * 0.5 - (lens * dot(a, frame.y)) / z - 22 - 66 * n.age;
    // A close hit can project several viewports away after a lock turns.
    // Leave room for the whole glyph and its upward collision adjustment.
    if (x < -100 || x > innerWidth + 100 || anchor < -50 || anchor > innerHeight + 150) {
      if (!node.hidden) node.hidden = true;
      continue;
    }
    let y = anchor;
    for (let j = 0; j < 4; j++) {
      const conflict = occupied.find((value) => Math.abs(x - value.x) < 52 && Math.abs(y - value.y) < 28);
      if (!conflict) break;
      y = conflict.y - 28;
    }
    if (
      (pack && y < clearTop && Math.abs(x - innerWidth / 2) < (compact ? 116 : 173)) ||
      y < anchor - 100 ||
      occupied.some((value) => Math.abs(x - value.x) < 52 && Math.abs(y - value.y) < 28)
    ) {
      if (!node.hidden) node.hidden = true;
      continue;
    }
    if (node.hidden) node.hidden = false;
    occupied.push({ x, y });
    node.style.transform =
      "translate(" +
      x +
      "px," +
      y +
      "px) translate(-50%,-50%) scale(" +
      (1 + 0.4 * Math.exp(-n.age * 11)) +
      ")";
    const kind = n.plate ? "plate" : n.crit ? "crit" : "";
    if (node.className !== kind) node.className = kind;
    node.style.opacity = clamp((0.64 - n.age) * 3.1);
    label(node, n.plate ? "甲 " + n.amount : n.amount);
  }
}
function placeCross(view) {
  let left = "50%",
    top = "50%";
  if (view.reticle) {
    const d = sub(view.reticle, view.eye),
      lens = (0.5 * innerHeight) / Math.tan(view.fov * 0.5);
    const span = lens / Math.max(0.1, dot(d, view.z));
    left = 0.5 * innerWidth + span * dot(d, view.x) + "px";
    top = 0.5 * innerHeight - span * dot(d, view.y) + "px";
  }
  for (const id of ["reticle", "hit"]) {
    el(id).style.left = left;
    el(id).style.top = top;
  }
}
let lastGun = -1,
  lastRadar = -1;
function updateHUD(g, view) {
  placeCross(view);
  const target = g.target;
  const marker = el("tracking");
  marker.hidden = true;
  if (target && !target.e.dead) {
    const d = sub(target.joint, view.eye),
      z = dot(d, view.z);
    if (z > 0.1) {
      const k = (0.5 * innerHeight) / (Math.tan(view.fov * 0.5) * z);
      const size = clamp(k * (target.zone === "head" ? 0.42 : 0.64), 28, 94);
      marker.style.width = marker.style.height = size + "px";
      marker.style.left = 0.5 * innerWidth + k * dot(d, view.x) + "px";
      marker.style.top = 0.5 * innerHeight - k * dot(d, view.y) + "px";
      marker.className = target.ready ? target.zone : "";
      marker.hidden = false;
    }
  }
  const p = g.player;
  const line = (id, x) => (el(id).style.transform = "scaleX(" + clamp(x) + ")");
  const wave = g.online ? difficulties[g.difficulty || "normal"].name + " " : "第 ";
  label(
    el("waveNo"),
    wave +
      num(g.wave) +
      (g.endless ? "" : g.online ? "/" + num(g.waveLimit) : " / " + num(g.waveLimit)) +
      " 波",
  );
  label(el("remain"), "剩余 " + num(g.remaining));
  line("progress", g.remaining / g.waveTotal);
  label(el("score"), num(g.score, 6));
  show("sweepCount", g.surge || !!g.online);
  if (g.surge || g.online)
    label(el("sweepCount"), "击杀 " + g.kills + (g.goal ? " / " + g.goal.toLocaleString("zh-CN") : ""));
  label(el("hp"), p.hp);
  label(el("maxLife"), "/ " + p.maxHp);
  el("life").classList.toggle("danger", p.hp < 0.32 * p.maxHp);
  line("health", p.hp / p.maxHp);
  const pack = g.bossCount > 1 && g.bosses?.length > 0;
  show("pack", pack);
  if (pack) drawPack(g);
  show("boss", !pack && g.boss?.hp > 0);
  if (!pack && g.boss?.hp > 0) {
    const stage = g.chiefStage || 0;
    const panel = el("boss");
    if (panel.dataset.stage !== String(stage)) panel.dataset.stage = stage;
    label(el("bossName"), ["破城者", "破城者 Ⅰ 重甲", "破城者 Ⅱ 猎袭", "破城者 Ⅲ 狂暴"][stage]);
    line("bossLife", g.boss.hp / g.boss.max);
    show("bossArmor", !!stage && g.boss.plate > 0);
    if (stage && g.boss.plate > 0) line("armorLeft", g.boss.plate / g.boss.plateMax);
    label(
      el("bossState"),
      g.boss.plate > 0
        ? "面甲 " + g.boss.plate
        : g.boss.wind > 0
          ? "重击预警"
          : Math.ceil((g.boss.hp / g.boss.max) * 100) + "%",
    );
  }
  const ammo = p.ammo[p.gun];
  show("spinGauge", p.gun === 3 && p.spool > 0);
  if (p.gun === 3) line("spinGauge", p.spool);
  show("dangerZone", !!g.danger);
  if (g.danger) {
    const h = g.danger;
    const safe = strikePoints(h).every(({ x, z }) => (p.x - x) ** 2 + (p.z - z) ** 2 >= h.r ** 2);
    const warning = h.extra?.length ? "多点轰击" : "轰击预警";
    el("dangerZone").classList.toggle("clear", safe);
    label(
      el("dangerZone"),
      (safe ? "已离开轰击区" : touchMode ? "闪避离开红圈" : warning + "　空格闪避") +
        "　" +
        h.t.toFixed(1) +
        "s",
    );
  }
  label(el("ammo"), p.frenzy ? "∞" : num(ammo));
  label(el("magSize"), "/ " + g.capacity());
  el("ammo").classList.toggle("low", !p.frenzy && ammo <= g.capacity() * 0.22);
  if (lastGun !== p.gun) {
    lastGun = p.gun;
    el("weaponShape").innerHTML = weaponIcon(p.gun);
    label(el("weaponLabel"), guns[p.gun].skin + "　" + guns[p.gun].model);
  }
  el("damage").style.opacity = clamp(p.hurt * 3);
  el("direction").style.transform = "rotate(" + (p.hurtAngle - view.yaw) + "rad)";
  el("pulseFlash").style.opacity = clamp((g.shockwave - 0.15) * 2.1);
  el("reticle").style.setProperty(
    "--radius",
    7 + p.spread * 515 + p.walk * 4 + p.slide * 12 + (p.gun === 3 ? 4 : 0) + "px",
  );
  el("reticle").style.opacity = p.inspect ? 0 : 1 - p.aim;
  const hit = el("hit");
  hit.className = g.marker;
  hit.style.opacity = clamp(g.hitTime * 12.5);
  const lethal = g.marker === "kill" || g.marker === "head";
  const punch = clamp(g.hitTime / (lethal ? 0.201 : 0.144));
  hit.style.setProperty("--radius", 5 + 10 * punch ** 3 + "px");
  hit.style.transform =
    "rotate(" + (45 + 8 * punch * punch * g.shake) + "deg) scale(" + (1 + 0.21 * punch) + ")";
  show("chain", g.combo >= 2);
  if (g.combo >= 2) {
    label(el("chain").querySelector("b"), "×" + g.combo);
    el("chain").querySelector("i").style.transform = "scaleX(" + g.chain / 2.63 + ")";
  }
  const award = el("award");
  show("award", g.streakTime > 0);
  if (g.streakTime > 0) {
    const burst = g.multiTimer > 0,
      milestone = g.combo >= 5 && g.combo % 5 === 0;
    award.classList.toggle("clearOptic", p.gun === 1 && p.aim > 0.4);
    award.classList.toggle("gold", g.lastHead);
    award.classList.toggle("multi", burst);
    award.style.opacity = clamp(g.streakTime * 5.4);
    const age = 0.88 - g.streakTime;
    award.style.setProperty("--kick", 1 + 0.298 * Math.cos(age * 42) * Math.exp(-age * 11) * g.shake);
    label(
      award.querySelector("b"),
      burst ? "一击 " + g.lastBurst + " 杀" : milestone ? g.combo + " 连杀" : g.lastHead ? "爆头" : "击杀",
    );
    label(award.querySelector("small"), (g.lastHead && burst ? "爆头  " : "") + "+" + g.lastBonus);
  }
  show("reload", p.reload > 0);
  if (p.reload > 0)
    el("reload").querySelector("i").style.transform = "scaleX(" + (1 - p.reload / p.loadTime) + ")";
  el("gain").style.opacity = clamp(g.rewardTimer * 2.7);
  for (const [id, cd] of [
    ["dodge", p.dodgeCd],
    ["pulse", p.pulseCd],
    ["rage", p.frenzy],
  ]) {
    const b = el(id),
      rage = id === "rage";
    b.classList.toggle("cool", cd > 0 || (rage && p.charge < 100));
    b.classList.toggle("ready", rage && p.charge === 100);
    label(b.querySelector("b"), cd > 0 ? cd.toFixed(1) : Math.floor(p.charge) + "%");
  }
  let text = "";
  if (p.inspect) text = guns[p.gun].skin + "　" + guns[p.gun].model;
  else if (g.remaining === 0) text = "区域肃清";
  else if (g.chiefStage && g.clock - g.breachAt < 1.4) text = "破甲震爆　全队回血";
  else if (pack && g.clock - g.phaseAt < 1.4)
    text =
      g.phaseStage === 1
        ? g.bossCount + " 名首领同时来袭"
        : bossNames[g.phaseSlot] + (g.phaseStage === 2 ? "猎袭　注意两翼" : "狂暴　分散闪避");
  else if (g.boss?.hp > 0 && g.chiefStage && g.clock - g.phaseAt < 1.4)
    text = ["", "警告　破城者现身", "猎袭　注意两翼", "狂暴　分散闪避"][g.chiefStage];
  else if (g.intro > 0.38) text = g.boss ? "警告　破城者现身" : "第 " + num(g.wave) + " 波";
  else if (g.surge && g.reinforce > 0) text = "补给到手　狂热充满";
  else if (g.surge && g.flank > 0) text = "注意侧翼";
  else if (g.breakTime > 0) text = "击碎头甲";
  else if (p.frenzy) text = "狂热　" + p.frenzy.toFixed(1) + "s";
  else if (p.hp <= 30) text = "生命垂危　寻找急救包";
  else if (p.charge >= 100) text = touchMode ? "狂热就绪" : "按 Q 开启狂热";
  else if (g.autoFire && g.clock < 5) text = "自动开火";
  else if (g.lockMode !== "off" && !g.autoFire && g.clock < 5 && !g.target) text = "按住射击锁定目标";
  else if (!g.autoFire && !captured() && !touchMode && g.clock < 8) text = "拖动瞄准　按住左键射击";
  label(el("callout"), g.danger ? "" : text);
  el("aim").classList.toggle("active", g.input.ads);
  if (g.clock < lastRadar || g.clock - lastRadar > 1 / 30 || lastRadar < 0) {
    lastRadar = g.clock;
    drawRadar(g, view);
  }
  drawLabels(g, view);
}
