// The dressing area renders the exact same rig and gun as the combat camera.
function fittingRoom(r, body, weapon, fx) {
  const s = new Shape();
  s.profile(
    base,
    [
      [-0.11, 0.79],
      [-0.057, 0.82],
      [-0.026, 0.806],
      [-0.003, 0.74],
    ],
    72,
    "222a30",
    mat.graphite,
  );
  s.profile(
    base,
    [
      [-0.007, 0.72],
      [-0.001, 0.718],
    ],
    72,
    "333e45",
    mat.carbon,
  );
  for (let i = 0; i < 80; i++) {
    const a = (i / 80) * TAU,
      m = at(base, 0, 0, 0, 0, a);
    s.box(m, 0, 0.002, -0.677, 0.009, 0.003, i % 5 ? 0.02 : 0.044, i % 5 ? "76828b" : "fcb45c", 10);
  }
  const deck = r.mesh(s);
  return (game) => {
    const w = game.preview,
      portrait = r.aspect < 0.88,
      z = w.zoom;
    const fov = portrait ? 0.55 : 0.515,
      depth = mix(portrait ? 4.32 : 3.93, portrait ? 1.56 : 1.27, z);
    const center = portrait ? 0.618 : 0.66;
    const shift = 2 * (center - 0.5) * depth * r.aspect * Math.tan(fov * 0.5);
    const height = mix(portrait ? 1.002 : 0.921, 1.5, z);
    const v = {
      studio: true,
      eye: [-shift, height, -depth],
      x: [1, 0, 0],
      y: [0, 1, 0],
      z: [0, 0, 1],
      fov,
      time: w.time,
      flash: 0,
    };
    fx.frame = v;
    const pose = agentPose(at(base, 0, 0, 0, 0, w.angle), w.time);
    body(w.hero, pose, w.outfit, w.time);
    weapon(game, v, pose.gun, fx);
    r.put(deck);
    fx.ground(16, 0, 0, 1.59, 1.59, w.hero ? "72ddff" : "ff8833", 0.84, 0.006);
    fx.ground(13, 0, 0, 1.12, 0.78, "06080a", 0.83, 0.012);
    for (const { foot } of pose.legs) {
      const [x, , z] = point(foot, 0, 0, -0.048);
      fx.ground(13, x, z, 0.4, 0.44, "01050a", 0.91, 0.013);
    }
    fx.sprite(11, [0.14, 1.28, 0.47], 2.45, 2.86, w.hero ? "3190dc" : "c87134", 0.23);
    fx.sprite(11, [-0.41, 1.62, 0.37], 1.11, 1.17, "c0e3ff", 0.18);
    r.paint(v, false);
    return v;
  };
}
function scoreKey(endless, assisted, surge = false) {
  if (surge)
    return endless
      ? assisted
        ? "aidedHordeRecord"
        : "hordeRecord"
      : assisted
        ? "aidedSurgeBest"
        : "surgeBest";
  return assisted ? (endless ? "aidedRecord" : "aidedBest") : endless ? "record" : "best";
}
function changeLock(mode, automatic) {
  config.lockMode = mode;
  config.autoFire = automatic && mode !== "off";
  action.setLock(mode, config.autoFire);
  homeInfo();
  persist();
}
function cycleLock() {
  changeLock({ off: "head", head: "body", body: "off" }[config.lockMode], config.autoFire);
}
function toggleAuto() {
  changeLock(config.lockMode === "off" ? "head" : config.lockMode, !config.autoFire);
}
function reflectKit() {
  for (const n of document.querySelectorAll("[data-lock]"))
    n.setAttribute("aria-pressed", String(n.dataset.lock === config.lockMode));
  for (const id of ["autoFire", "cycleAuto"]) el(id).setAttribute("aria-pressed", String(config.autoFire));
  el("cycleLock").setAttribute("aria-pressed", String(config.lockMode !== "off"));
  label(el("cycleLock").querySelector("b"), { off: "手动", head: "锁头", body: "锁身体" }[config.lockMode]);
  label(el("cycleCam").querySelector("b"), config.shoulder ? "越肩" : "第一人称");
  action.hero = config.hero;
  action.outfit = config.outfit;
  action.shoulder = config.shoulder;
  label(el("agentName"), roster[config.hero].name);
  label(el("clothName"), config.outfit ? "战术夹克" : "海岛特勤");
  label(el("camName"), config.shoulder ? "越肩" : "第一人称");
  el("perspective").setAttribute("aria-pressed", String(config.shoulder));
}
function toggleCamera() {
  config.shoulder = !config.shoulder;
  reflectKit();
  persist();
}
function stylePreview() {
  const w = action.preview,
    hero = roster[w.hero];
  el("wardrobe").style.setProperty("--accent", hero.color);
  label(el("chosenName"), hero.name);
  label(el("codename"), hero.code);
  label(el("bio"), "第七行动组　/　" + hero.age + " 岁　/　" + guns[w.gun].model);
  label(el("wardrobeCaption"), hero.suit + " · " + (w.outfit ? "皮质短夹克" : "比基尼") + "　 /　蕾丝长袜");
  for (const n of document.querySelectorAll("[data-hero]"))
    n.setAttribute("aria-pressed", String(+n.dataset.hero === w.hero));
  for (const n of document.querySelectorAll("[data-clothes]"))
    n.setAttribute("aria-pressed", String(+n.dataset.clothes === w.outfit));
  el("zoomIn").setAttribute("aria-pressed", String(w.close));
  el("zoomIn").setAttribute("aria-label", w.close ? "查看全身" : "查看特写");
  renderFrame();
}
function selectHero(id) {
  action.preview.hero = id;
  stylePreview();
}
function enterWardrobe() {
  if (!scene) return;
  action.mode = "wardrobe";
  action.preview = {
    time: 0,
    hero: config.hero,
    outfit: config.outfit,
    gun: config.gun,
    angle: -0.28,
    goal: -0.12,
    zoom: 0,
    close: false,
  };
  setMode("wardrobe");
  aspectCache = prevTick = 0;
  stylePreview();
  runLoop();
}
function saveKit() {
  config.hero = action.preview.hero;
  config.outfit = action.preview.outfit;
  reflectKit();
  persist();
  aspectCache = 0;
  menu();
}
function turnPreview(side) {
  action.preview.goal += side * PI * 0.5;
}
function bindWardrobe() {
  el("agent").onclick = enterWardrobe;
  el("perspective").onclick = toggleCamera;
  el("acceptAgent").onclick = saveKit;
  el("exitAgent").onclick = menu;
  for (const n of document.querySelectorAll("[data-hero]")) n.onclick = () => selectHero(+n.dataset.hero);
  for (const n of document.querySelectorAll("[data-clothes]"))
    n.onclick = () => {
      action.preview.outfit = +n.dataset.clothes;
      stylePreview();
    };
  el("leftTurn").onclick = () => turnPreview(-1);
  el("rightTurn").onclick = () => turnPreview(1);
  const board = el("turntable");
  board.ondblclick = el("zoomIn").onclick = () => {
    action.preview.close = !action.preview.close;
    stylePreview();
  };
  let drag = null;
  board.onpointerdown = (e) => {
    drag = { id: e.pointerId, x: e.clientX };
    board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    const w = action.preview;
    w.goal -= ((e.clientX - drag.x) * 6.28) / Math.min(830, innerWidth);
    w.angle = mix(w.angle, w.goal, 0.76);
    drag.x = e.clientX;
    if (manual) renderFrame();
  };
  board.onlostpointercapture = () => {
    drag = null;
  };
}
