// The display mount uses the same meshes and animated parts as a live round.
const fieldNotes = [
  "穿透三人，爆头加速破甲。短点射更稳。",
  "命中击退，瞄镜下方六格亮满时放电。",
  "重弹贯穿一列敌人，命中引发震爆。",
  "开镜预转六管，按住开火持续扫射。",
];
function showGun(r, weapon, fx, game, shadows) {
  const w = game.preview,
    id = w.gun,
    item = guns[id],
    portrait = r.aspect < 0.93;
  const stock = [0.241, 0.254, 0.241, 0.195][id];
  const center = (item.barrel - stock) / 2;
  const fov = 0.42;
  const width = (item.barrel + stock + 0.01) / (portrait ? 0.84 : 0.71);
  const height = Math.max(id === 2 ? 0.878 : 0.825, width / r.aspect) * mix(1, 0.66, w.zoom);
  const depth = height / (2 * Math.tan(fov * 0.5));
  const v = {
    studio: true,
    eye: [0, -height * (portrait ? 0.043 : 0.065), -depth],
    x: [1, 0, 0],
    y: [0, 1, 0],
    z: [0, 0, 1],
    fov,
    time: w.time,
    flash: 0,
  };
  const yaw = w.angle + 0.066 * Math.sin(w.time * 1.08);
  const roll = w.pitch - 0.17 + 0.04 * Math.sin(w.time * 1.36);
  const mount = at(
    at(base, 0, 0.008 * Math.sin(w.time * 2), 0, roll, yaw, 0),
    0,
    id === 2 ? 0.019 : 0.061,
    -center,
    0.056,
    0,
    0,
  );
  fx.frame = v;
  weapon(game, v, mount, fx);
  fx.sprite(11, [0, 0, 0.47], 1.7, 0.93, item.color, 0.19);
  fx.sprite(11, [-0.26, 0.1, 0.37], 0.66, 0.28, item.color, 0.2);
  r.paint(v, shadows);
  return v;
}
function selectGun(id) {
  const w = action.preview,
    g = guns[id];
  if (w.gun !== id) audioFX.cue("swap", id);
  w.gun = id;
  w.pitch = 0;
  w.angle = w.goal = -1.23;
  w.zoom = 0;
  w.close = false;
  el("armoryRoom").style.setProperty("--tone", "#" + g.color);
  label(el("gunTitle"), g.name);
  label(el("gunType"), g.brief);
  label(el("skinTitle"), g.skin);
  const note =
    !config.surge && (id === 1 || id === 2)
      ? id === 1
        ? "射速快、后坐力小，点射可击退敌人。"
        : "高倍率瞄镜与重弹，能贯穿整排敌人。"
      : fieldNotes[id];
  label(el("armHint"), note);
  el("gunStats").innerHTML = [
    ["弹匣", g.mag],
    ["单发伤害", g.damage],
    ["理论射速", Math.round(60 / g.rate)],
    ["后坐力", ["中", "轻", "强", "轻"][id]],
  ]
    .map(([k, n]) => "<span>" + k + "<b>" + n + "</b></span>")
    .join("");
  for (const b of el("loadouts").children) b.setAttribute("aria-pressed", String(+b.dataset.gun === id));
  renderFrame();
}
function openArmory() {
  if (!scene) return;
  action.mode = "armory";
  audioFX.activate();
  audioFX.score?.reset();
  action.preview = { time: 0 };
  aspectCache = prevTick = 0;
  setMode("armory");
  document.activeElement?.blur();
  selectGun(config.gun);
  runLoop();
}
function saveGun() {
  config.gun = action.preview.gun;
  persist();
  menu();
}
function bindArmory() {
  el("acceptGun").onclick = saveGun;
  el("exitArmory").onclick = menu;
  el("loadouts").replaceChildren(
    ...guns.map((w, i) => {
      const b = document.createElement("button");
      b.dataset.gun = i;
      b.style.setProperty("--aura", "#" + w.color);
      b.innerHTML =
        "<kbd>0" + (i + 1) + "</kbd>" + weaponIcon(i) + "<b>" + w.name + "</b><small>" + w.skin + "</small>";
      b.onclick = () => selectGun(i);
      return b;
    }),
  );
  const board = el("spinWeapon");
  board.ondblclick = () => {
    action.preview.close = !action.preview.close;
  };
  let drag = null;
  board.onpointerdown = (e) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    const w = action.preview;
    w.goal -= ((e.clientX - drag.x) * TAU) / Math.min(innerWidth, 1060);
    w.pitch = clamp(w.pitch - (e.clientY - drag.y) * 0.008, -1.17, 1.17);
    w.angle = mix(w.angle, w.goal, 0.72);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (manual) renderFrame();
  };
  board.onlostpointercapture = () => {
    drag = null;
  };
}
