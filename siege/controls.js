const canvas = el("view"),
  audioFX = new Soundscape();
const captured = () => document.pointerLockElement === canvas;
const held = new Set();
let scene = null,
  aspectCache = 0,
  locked = false,
  anchor = null,
  stick = null,
  fireTouch = null,
  joyX = 0,
  joyZ = 0;
let freshCapture = false,
  manual = false,
  prevTick = 0,
  frameRequest = 0,
  stepDebt = 0;
let scale = 1,
  perfSamples = 0,
  perfSpan = 0,
  fastSpans = 0,
  transition = 0;
const solo = new Outbreak((name, value) => {
  audioFX.cue(name, value);
  if (name === "upgrade" || name === "won" || name === "dead") {
    release();
    setMode(action.mode);
    if (name === "upgrade") showSupply(action);
    else showResults(action);
  }
});
let action = solo;
function pressTrigger() {
  action.input.fire = true;
  action.input.pull = true;
  if (action.online) action.queue("pull");
}
function release() {
  clearInput();
  locked = false;
  document.body.classList.remove("locked");
  if (captured()) document.exitPointerLock?.();
}
function clearInput() {
  held.clear();
  action.input = freshInput();
  joyX = joyZ = 0;
  anchor = stick = fireTouch = null;
  el("stick").firstElementChild.style.transform = "";
}
function acquire() {
  if (touchMode || captured() || !canvas.requestPointerLock) return;
  try {
    const req = canvas.requestPointerLock();
    req?.catch(() => {}); // Embedded browsers can deny capture. Drag aiming still works.
  } catch {}
}
function chooseQuality() {
  scale = config.quality === "high" ? 1 : config.quality === "low" ? 0.67 : touchMode ? 0.82 : 1;
  aspectCache = 0;
  perfSamples = 0;
  perfSpan = 0;
  fastSpans = 0;
}
function optionChanged() {
  action.assist = config.assist;
  action.shake = config.shake / 100;
  audioFX.volume = config.volume / 100;
  audioFX.music = config.music / 100;
  audioFX.muted = config.silence;
  audioFX.sync();
  el("mute").innerHTML = icon(config.silence ? "mute" : "audio");
  el("mute").setAttribute("aria-label", config.silence ? "开启声音" : "关闭声音");
  el("silence").checked = config.silence;
}
function pauseGame() {
  if (action.mode !== "play" && !(action.online && action.mode === "upgrade")) return;
  action.mode = "paused";
  action.target = null;
  release();
  setMode("paused");
  if (action.online) squad.send();
  audioFX.active = false;
  audioFX.sync();
  label(
    el("pausedStats"),
    "第 " + action.wave + " 波　 · 　" + action.kills + " 击杀　 · 　" + elapsed(action.clock),
  );
}
function enterPlay(automatic = false) {
  if (!scene) return;
  if (action.online && action.phase === "upgrade") {
    action.mode = "upgrade";
    setMode("upgrade");
    audioFX.activate();
    return;
  }
  clearInput();
  setMode("play");
  action.mode = "play";
  audioFX.activate();
  if (automatic !== true) acquire();
  document.activeElement?.blur();
  transition = performance.now();
  stepDebt = 0;
  prevTick = 0;
  runLoop();
}
function launch() {
  if (!scene || action.online) return;
  audioFX.activate();
  action.seed = Math.floor(Math.random() * 4294967296);
  audioFX.score?.reset();
  action.start(config.gun, config.endless, config.surge);
  reflectKit();
  enterPlay();
}
function acceptSupply(i) {
  if (action.mode !== "upgrade" || !action.options[i]) return;
  if (action.online) return squad.vote(i);
  action.choose(i);
  enterPlay();
}
function menu() {
  if (action.online) return squad.leave();
  aspectCache = 0;
  release();
  action.mode = "title";
  audioFX.active = false;
  audioFX.sync();
  setMode("title");
  homeInfo();
}
function changeMode(endless, surge = true) {
  config.surge = surge;
  config.endless = endless;
  persist();
  homeInfo();
}
function fullScreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch(() => {});
    } else {
      const doc = document.documentElement;
      (doc.requestFullscreen || doc.webkitRequestFullscreen)?.call(doc)?.catch(() => {});
    }
  } catch {}
}
function mute() {
  config.silence = !config.silence;
  optionChanged();
  persist();
}
function openSettings() {
  openDialog("preferences", "操作设置", "SETTINGS");
}
function openHelp() {
  openDialog("controls", "操作指南", "CONTROLS");
}
function onKey(e) {
  if (e.metaKey || e.altKey || e.ctrlKey || el("modal").open) return;
  if (action.mode === "squad" || e.target.matches?.("input,select,textarea")) return;
  const c = e.code;
  if (c === "KeyF" || c === "KeyM") {
    if (!e.repeat) (c === "KeyF" ? fullScreen : mute)();
    e.preventDefault();
    return;
  }
  if (action.mode === "armory") {
    if (c === "Escape") menu();
    if (/^Digit[1234]$/.test(c)) selectGun(+c.slice(-1) - 1);
    if (c === "ArrowLeft" || c === "ArrowRight")
      selectGun((action.preview.gun + (c === "ArrowLeft" ? guns.length - 1 : 1)) % guns.length);
    if (c === "Enter" && !e.repeat && document.activeElement === document.body) saveGun();
    return;
  }
  if (action.mode === "wardrobe") {
    if (c === "Escape") menu();
    if (c === "ArrowLeft" || c === "ArrowRight") turnPreview(c === "ArrowLeft" ? -1 : 1);
    if (c === "Digit1" || c === "Digit2") selectHero(Number(c.slice(-1)) - 1);
    if (c === "Enter" && !e.repeat && document.activeElement === document.body) saveKit();
    return;
  }
  if ((action.mode === "title" || action.mode === "play") && !e.repeat) {
    if (c === "KeyV") toggleCamera();
    if (c === "KeyG") cycleLock();
    if (c === "KeyH") toggleAuto();
  }
  if (action.mode === "title") {
    if (c === "Enter" && !e.repeat && document.activeElement === document.body) launch();
    return;
  }
  if (action.mode === "upgrade") {
    if (action.online && (c === "KeyP" || c === "Escape") && !e.repeat) {
      pauseGame();
      e.preventDefault();
      return;
    }
    if (/^Digit[123]$/.test(c) && !e.repeat) acceptSupply(+c.slice(-1) - 1);
    return;
  }
  if (c === "Escape" || c === "KeyP") {
    if (!e.repeat) {
      if (action.mode === "play") pauseGame();
      else if (action.mode === "paused" && c === "KeyP") enterPlay();
    }
    e.preventDefault();
    return;
  }
  if (action.mode !== "play" || e.repeat) return;
  held.add(c);
  if (c === "KeyE") action.pulse();
  if (c === "KeyQ") action.rage();
  if (c === "Space") {
    movement(0);
    action.dash();
  }
  if (c === "KeyT") action.inspect();
  if (c === "KeyR") action.reload();
  if (c === "Enter") {
    pressTrigger();
  }
  if (/^Digit[1234]$/.test(c)) action.swap(+c.slice(-1) - 1);
  if (c === "Space" || c === "Enter" || c.startsWith("Arrow")) e.preventDefault();
}
function movement(dt) {
  const u = action.input;
  const yes = (...keys) => (keys.some((k) => held.has(k)) ? 1 : 0);
  u.x = clamp(joyX + yes("KeyD") - yes("KeyA"), -1, 1);
  u.z = clamp(joyZ + yes("KeyW", "ArrowUp") - yes("KeyS", "ArrowDown"), -1, 1);
  u.sprint = held.has("ShiftLeft") || held.has("ShiftRight");
  const dx = yes("KeyL", "ArrowRight") - yes("KeyJ", "ArrowLeft"),
    dy = yes("KeyI") - yes("KeyK");
  if (dx || dy) action.look(dx * dt * 2.24, dy * dt * 1.5);
}
function mouseLook(e) {
  if (action.mode !== "play" || touchMode || (!captured() && !(e.buttons & 3))) return;
  // Some browser shells deliver a recenter delta from the menu button.
  if (freshCapture) {
    freshCapture = false;
    if (Math.hypot(e.movementX, e.movementY) > 120) return;
  }
  if (Math.abs(e.movementX) > innerWidth * 0.49 || Math.abs(e.movementY) > innerHeight * 0.49) return;
  const f = config.sensitivity * 0.0000235;
  action.look(e.movementX * f, -e.movementY * f);
}
function touchAim(e) {
  anchor = { id: e.pointerId, x: e.clientX, y: e.clientY };
  e.currentTarget.setPointerCapture?.(e.pointerId);
  e.preventDefault();
}
function moveStick(e) {
  const box = el("stick").getBoundingClientRect(),
    max = box.width * 0.35;
  const x = e.clientX - box.left - box.width / 2,
    y = e.clientY - box.top - box.height / 2;
  const len = Math.max(max, Math.hypot(x, y));
  joyX = x / len;
  joyZ = -y / len;
  el("stick").firstElementChild.style.transform = "translate(" + joyX * max + "px," + -joyZ * max + "px)";
}
function bind() {
  bindWardrobe();
  bindArmory();
  squad.bind();
  show("hallLink", location.protocol !== "file:" && location.pathname.indexOf("/siege/") !== 0);
  for (const n of document.querySelectorAll("[data-lock]"))
    n.onclick = () => changeLock(n.dataset.lock, config.autoFire);
  el("cycleLock").onclick = cycleLock;
  el("cycleCam").onclick = toggleCamera;
  el("cycleAuto").onclick = el("autoFire").onclick = toggleAuto;
  action.setLock(config.lockMode, config.autoFire);
  for (const [id, handler] of Object.entries({
    start: launch,
    resume: enterPlay,
    again: launch,
    continueWave: () => {
      if (action.mode !== "won" || !action.surge || action.endless) return;
      action.endless = true;
      action.offerSupply();
    },
    retry: launch,
    back: menu,
    exit: menu,
    pause: pauseGame,
    supplyMenu: pauseGame,
    pauseSettings: openSettings,
    settings: openSettings,
    help: openHelp,
    showHelp: openHelp,
    mute,
    armory: openArmory,
    fullscreen: fullScreen,
    close: () => el("modal").close(),
    survive: () => changeMode(false, false),
    surge: () => changeMode(false),
    endless: () => changeMode(true),
    aim: () => (action.input.ads = !action.input.ads),
    load: () => action.reload(),
    pulse: () => action.pulse(),
    dodge: () => action.dash(),
    rage: () => action.rage(),
    ammoView: () => action.swap((action.player.gun + 1) % guns.length),
  }))
    el(id).onclick = handler;
  el("modal").addEventListener("click", (e) => {
    if (e.target === el("modal")) el("modal").close();
  });
  if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) show("fullscreen", false);
  for (const id of ["sensitivity", "volume", "music", "shake", "quality", "digits", "assist", "silence"]) {
    const n = el(id);
    if (n.type === "checkbox") n.checked = config[id];
    else n.value = config[id];
    if (n.type === "range") n.nextElementSibling.value = n.value + "%";
    n.oninput = () => {
      if (n.type === "range") {
        config[id] = n.valueAsNumber;
        n.nextElementSibling.value = n.value + "%";
      } else config[id] = n.type === "checkbox" ? n.checked : n.value;
      if (id === "quality") chooseQuality();
      optionChanged();
      persist();
    };
  }
  document.addEventListener("pointerlockchange", () => {
    const active = captured();
    document.body.classList.toggle("locked", active);
    if (!active && locked) pauseGame();
    locked = active;
    freshCapture = active;
    if (active && action.mode !== "play") release();
  });
  document.addEventListener("keydown", onKey);
  document.addEventListener("keyup", (e) => {
    held.delete(e.code);
    if (e.code === "Enter") action.input.fire = false;
  });
  window.addEventListener("blur", pauseGame);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGame();
    if (action.mode === "armory") {
      audioFX.active = !document.hidden;
      audioFX.sync();
    }
  });
  window.addEventListener("pagehide", pauseGame);
  window.addEventListener("resize", () => {
    aspectCache = 0;
    if (action.mode === "paused" || (manual && action.mode !== "title")) renderFrame();
  });
  document.addEventListener("contextmenu", (e) => {
    if (action.mode === "play") e.preventDefault();
  });
  canvas.addEventListener("mousedown", (e) => {
    if (action.mode !== "play" || e.sourceCapabilities?.firesTouchEvents) return;
    acquire();
    if (e.button === 0) {
      pressTrigger();
    }
    if (e.button === 2) action.input.ads = true;
    e.preventDefault();
  });
  document.addEventListener("mousemove", mouseLook);
  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) action.input.fire = false;
    if (e.button === 2) action.input.ads = false;
  });
  let scrollReady = 0;
  document.addEventListener(
    "wheel",
    (e) => {
      if (action.mode !== "play") return;
      e.preventDefault();
      if (!e.deltaY || performance.now() < scrollReady) return;
      action.swap((action.player.gun + (e.deltaY > 0 ? 1 : guns.length - 1)) % guns.length);
      scrollReady = performance.now() + 235;
    },
    { passive: false },
  );
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || action.mode !== "play") return;
    document.body.classList.add("touch");
    touchAim(e);
  });
  el("stick").onpointerdown = (e) => {
    if (action.mode !== "play") return;
    e.preventDefault();
    stick = e.pointerId;
    el("stick").setPointerCapture(e.pointerId);
    moveStick(e);
  };
  el("fire").onpointerdown = (e) => {
    if (action.mode !== "play") return;
    fireTouch = e.pointerId;
    touchAim(e);
    pressTrigger();
  };
  document.addEventListener("pointermove", (e) => {
    if (action.mode !== "play") return;
    if (e.pointerId === stick) moveStick(e);
    if (e.pointerId === anchor?.id) {
      const speed = 0.000042 * config.sensitivity;
      action.look((e.clientX - anchor.x) * speed, (anchor.y - e.clientY) * speed);
      anchor.x = e.clientX;
      anchor.y = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerId === anchor?.id) anchor = null;
    if (e.pointerId === stick) {
      stick = null;
      joyX = joyZ = 0;
      el("stick").firstElementChild.style.transform = "";
    }
    if (e.pointerId === fireTouch) {
      fireTouch = null;
      action.input.fire = false;
    }
  };
  for (const key of ["pointerup", "pointercancel", "lostpointercapture"]) document.addEventListener(key, up);
  homeInfo();
  optionChanged();
  chooseQuality();
}
