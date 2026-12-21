const stepTime = 1 / 120;
function simulate(seconds) {
  if (action.mode === "wardrobe" || action.mode === "armory") {
    const w = action.preview;
    w.time += seconds;
    if (action.mode === "armory" && audioFX.active && audioFX.music && !audioFX.muted)
      audioFX.score?.tick(action);
    w.angle = damp(w.angle, w.goal, 11, seconds);
    w.zoom = damp(w.zoom, w.close ? 1 : 0, 9, seconds);
    return;
  }
  if (action.mode !== "play") return;
  if (action.online) action.interpolate(seconds);
  stepDebt += seconds;
  while (stepDebt >= stepTime - 1e-9 && action.mode === "play") {
    movement(stepTime);
    action.step(stepTime);
    stepDebt -= stepTime;
  }
  audioFX.tick(seconds, action.player, action);
}
function renderFrame() {
  if (!scene || action.mode === "squad" || !innerWidth || !innerHeight) return;
  if (!aspectCache || scene.r.viewportWidth !== innerWidth || scene.r.viewportHeight !== innerHeight) {
    const studio = action.mode === "wardrobe" || action.mode === "armory";
    const reserve = !studio && config.quality === "auto" ? (touchMode ? 0.87 : 1) : undefined;
    scene.r.resize(innerWidth, innerHeight, studio ? 1 : scale, reserve);
    aspectCache = scene.r.aspect;
  }
  const frame = scene.draw(action, config.quality !== "low" && scale > 0.68);
  if (action.mode === "play") {
    updateHUD(action, frame);
    if (action.online) squad.hud(action, frame);
  }
}
function adjustQuality(speed) {
  // A short gap between groups of enemies shouldn't turn shadows back on.
  const before = scale;
  fastSpans = speed >= 57 ? fastSpans + 1 : 0;
  if (speed < 32) scale = scale > 0.78 ? 0.67 : 0.55;
  else if (speed < 43) scale = Math.max(0.55, scale - 0.11);
  else if (fastSpans >= 2) {
    scale = Math.min(touchMode ? 0.87 : 1, scale + 0.06);
    fastSpans = 0;
  }
  if (scale !== before) aspectCache = 0;
}
function animate(t) {
  frameRequest = 0;
  if (!["play", "wardrobe", "armory"].includes(action.mode) || manual) return;
  const delta = prevTick ? Math.max(0, (t - prevTick) / 1000) : 0;
  prevTick = t;
  if (
    action.mode === "play" &&
    config.quality === "auto" &&
    t - transition > 1200 &&
    delta > 0 &&
    delta < 0.25
  ) {
    perfSpan += delta;
    perfSamples++;
    if (perfSpan > 1.7) {
      adjustQuality(perfSamples / perfSpan);
      perfSpan = 0;
      perfSamples = 0;
    }
  }
  simulate(Math.min(0.115, delta));
  renderFrame();
  runLoop();
}
function runLoop() {
  if (!frameRequest && ["play", "wardrobe", "armory"].includes(action.mode) && !manual)
    frameRequest = requestAnimationFrame(animate);
}
// Deterministic frame stepping for replay tools. Return to real time with null.
window.advanceTime = (ms) => {
  if (ms === null) {
    manual = false;
    prevTick = 0;
    runLoop();
    return;
  }
  if (!Number.isFinite(ms) || ms < 0) return;
  manual = true;
  simulate(Math.min(60, ms / 1000));
  if (action.mode !== "title") renderFrame();
};
const round2 = (n) => Math.round(n * 100) / 100;
window.render_game_to_text = () => {
  const g = action,
    p = g.player,
    v = g.frame();
  return JSON.stringify({
    mode: g.mode,
    ready: !!scene,
    squad: squad.status(),
    agent: roster[g.mode === "wardrobe" ? g.preview.hero : config.hero].name,
    outfit: (g.mode === "wardrobe" ? g.preview.outfit : config.outfit) ? "战术夹克" : "海岛特勤",
    preview: ["wardrobe", "armory"].includes(g.mode)
      ? { angle: round2(g.preview.angle), zoom: round2(g.preview.zoom), gun: guns[g.preview.gun].name }
      : undefined,
    perspective: config.shoulder ? "shoulder" : "first",
    map: "北区检查站 07",
    axis: "metres. +X east, +Z north, Y up. yaw 0 north, positive right. pitch positive up; radians",
    wave: g.wave,
    waveTotal: g.waveTotal,
    teamSize: g.teamSize || 1,
    goal: g.goal,
    difficulty: g.difficulty,
    bossCount: g.bossCount,
    bossKills: g.bossKills,
    bosses: g.bosses?.map((b) => ({
      id: b.id,
      slot: b.bossSlot,
      name: bossNames[b.bossSlot],
      stage: b.stage,
      hp: b.hp,
      max: b.max,
      plate: b.plate,
      plateMax: b.plateMax,
      x: round2(b.x),
      z: round2(b.z),
    })),
    boss:
      g.boss?.hp > 0
        ? { stage: g.boss.stage || g.chiefStage || 1, hp: g.boss.hp, max: g.boss.max, plate: g.boss.plate }
        : null,
    limit: g.endless ? null : g.waveLimit,
    surge: !!g.surge,
    live: g.remaining - g.queued,
    armorBreaks: g.shatters,
    crates: g.crates,
    dodges: g.evades,
    beacon: g.beacon?.active ? [g.beacon.x, g.beacon.z] : null,
    danger: g.danger
      ? {
          x: round2(g.danger.x),
          z: round2(g.danger.z),
          radius: g.danger.r,
          time: round2(g.danger.t),
          spots: strikePoints(g.danger).map(({ x, z }) => [round2(x), round2(z)]),
        }
      : null,
    remaining: g.remaining,
    queued: g.queued,
    score: g.score,
    kills: g.kills,
    headshots: g.heads,
    streak: g.combo,
    bestChain: g.bestChain,
    time: round2(g.clock),
    player: {
      x: round2(p.x),
      z: round2(p.z),
      eye: v.eye.map(round2),
      yaw: round2(v.yaw),
      pitch: round2(v.pitch),
      hp: p.hp,
      max: p.maxHp,
      gun: guns[p.gun].model,
      arcCells: p.gun === 1 && g.surge ? g.ionCells : undefined,
      ammo: p.ammo,
      mag: g.capacity(),
      aim: round2(p.aim),
      reload: round2(p.reload),
      dash: round2(p.dodgeCd),
      pulse: round2(p.pulseCd),
      charge: p.charge,
      rage: round2(p.frenzy),
      equip: round2(p.equip),
      firing: g.input.fire,
      shots: g.bullets,
      hits: g.hits,
      kick: Math.round(p.kick * 1000) / 1000,
      kickX: Math.round(p.kickX * 1000) / 1000,
      burst: p.burst,
      spool: round2(p.spool),
      rotor: round2(p.rotor),
      flash: round2(p.flash),
      inspecting: round2(p.inspect),
      skin: guns[p.gun].skin,
    },
    targeting: {
      mode: g.lockMode,
      auto: g.autoFire,
      assisted: !!g.assisted,
      target: g.target ? { id: g.target.e.id, zone: g.target.zone, aligned: !!g.target.ready } : null,
    },
    camera: scene?.r.last?.third ? "shoulder" : "first",
    locked: captured(),
    touch: touchMode,
    muted: config.silence,
    music: config.music,
    volume: config.volume,
    quality: config.quality,
    scale: round2(scale),
    enemies: g.enemies
      .filter((e) => !e.dead)
      .map((e) => ({
        id: e.id,
        kind: types[e.type].name,
        x: round2(e.x),
        z: round2(e.z),
        head: point(e.pose.head, 0, 0.027, -0.014).map(round2),
        hp: e.hp,
        plate: e.plate,
        attack: round2(e.wind),
        recoil: e.reel > 0 ? [round2(e.vx), round2(e.vz)] : undefined,
        pounce: e.type === 5 ? { warning: round2(e.prime), air: round2(e.lunge) } : undefined,
        ice: round2(e.frozen),
      })),
    projectiles: g.shots.map((s) => s.pos.map(round2)),
    heals: g.pickups.map((s) => [round2(s.x), round2(s.z)]),
    barrels: g.barrels.filter((b) => b.hp > 0).map((b) => [b.x, b.z]),
    bounds: [borderX, borderZ],
    obstacles: objects.map((o) => [o.type, o.x, o.z, o.w, o.d, o.h]),
    effects: {
      marker: g.hitTime > 0 ? g.marker : null,
      hitStop: g.freeze > 0,
      particles: g.particles.length,
      shells: g.shells.length,
      marks: g.marks.length,
      impacts: g.impacts.length,
      burst: g.multiTimer ? g.lastBurst : 0,
      dead: g.enemies.filter((e) => e.dead).length,
    },
    options: g.mode === "upgrade" ? g.options.map((k) => k.name) : [],
    perks: Array.from(g.perks),
  });
};
async function init() {
  el("armory").disabled = el("agent").disabled = el("start").disabled = true;
  try {
    const images = [
      "materials",
      "actors",
      "armoryMap",
      "districtMap",
      "strainMap",
      "operatorsMap",
      "atelierMap",
      "regaliaMap",
      "mutantMap",
      "skylineMap",
      "gearMap",
    ].map(el);
    await Promise.all(images.map((im) => im.decode()));
    scene = sceneRenderer(canvas, images);
    renderFrame();
    el("armory").disabled = el("agent").disabled = el("start").disabled = false;
    show("notice", false);
    squad.available();
  } catch (error) {
    scene = null;
    show("notice", true);
    label(
      el("notice"),
      error.message === "WebGL 2"
        ? "需要 WebGL 2，请开启浏览器图形加速后重试。"
        : "场景加载失败，请刷新页面或重新下载完整文件。",
    );
    if (error.message !== "WebGL 2") console.error(error);
  } finally {
    document.body.removeAttribute("data-loading");
  }
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  pauseGame();
  scene = null;
  el("armory").disabled = el("agent").disabled = el("start").disabled = true;
  el("squadOpen").disabled = el("resume").disabled = true;
  label(el("pausedStats"), "正在恢复图形设备…");
});
canvas.addEventListener("webglcontextrestored", async () => {
  aspectCache = 0;
  await init();
  el("resume").disabled = !scene;
  if (scene) label(el("pausedStats"), "画面已恢复，可以继续行动。");
});
bind();
init();
