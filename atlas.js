// Browsing previews must not advance enemy timers or touch the current arena.
let mapIndex = 1,
  previousMode,
  practice = false;
const mapButton = document.getElementById("mapToggle");
function setupAtlas() {
  floors.forEach((info, i) => {
    const node = document.createElement("i");
    if (info.boss) node.className = "crown";
    get("progress").append(node);
    const item = document.createElement("button");
    item.innerHTML =
      "<b>0" +
      (i + 1) +
      "</b>" +
      info.name +
      (info.boss ? "<em>首领</em>" : "");
    item.onclick = () => showPreview(i + 1);
    get("route").append(item);
  });
  mapButton.onclick = () => (get("atlas").hidden ? openMap() : closeMap());
  get("closeMap").onclick = closeMap;
  get("train").onclick = () => {
    if (!canPractice()) return;
    closeMap(false);
    practice = true;
    room(mapIndex);
  };
}
function setRoute(n) {
  document
    .querySelector("main")
    .style.setProperty("--realm", floors[n - 1].color);
  Array.from(get("progress").children).forEach((node, i) => {
    node.classList.toggle("complete", !practice && i + 1 < n);
    node.classList.toggle("here", i + 1 === n);
  });
}
function canPractice() {
  return (
    practice ||
    (previousMode === "ready" && level === 1) ||
    previousMode === "won"
  );
}
function openMap() {
  previousMode = mode;
  if (mode === "ready" || mode === "play") togglePause();
  get("atlas").hidden = false;
  get("modal").inert = true;
  get("pause").disabled = true;
  mapButton.setAttribute("aria-expanded", "true");
  showPreview(level);
}
function closeMap(resume = true) {
  get("atlas").hidden = true;
  get("modal").inert = false;
  mapButton.setAttribute("aria-expanded", "false");
  get("pause").disabled = !["pause", "play", "ready"].includes(previousMode);
  if (
    resume &&
    foreground &&
    (previousMode === "ready" || previousMode === "play")
  )
    togglePause();
}
function showPreview(n) {
  mapIndex = n;
  const info = floors[n - 1];
  const atlas = get("atlas");
  atlas.style.setProperty("--preview", info.color);
  get("train").hidden = !canPractice();
  Array.from(get("route").children).forEach((b, i) =>
    b.setAttribute("aria-current", String(i + 1 === n)),
  );
  const kinds = new Set(
    info.waves.flat().map(([kind]) => creatures[kind].name),
  );
  if (info.boss === "moth") kinds.add(creatures.mirage.name);
  get("monsters").textContent = Array.from(kinds).join("　·　");
  get("advice").textContent = info.guide;
  setScenery(n);
  const target = c;
  c = get("preview").getContext("2d");
  c.imageSmoothingEnabled = false;
  drawArena(n, 1);
  for (const f of waveEnemies(n)) drawFoe(f);
  c = target;
}
function mapKey(e) {
  if (e.code === "KeyM") {
    e.preventDefault();
    if (!e.repeat) mapButton.click();
    return true;
  }
  if (get("atlas").hidden) return false;
  if (e.code === "Escape") {
    if (!e.repeat) closeMap();
  } else if (e.code.startsWith("Arrow")) {
    const forward = ["ArrowDown", "ArrowRight"].includes(e.code);
    showPreview(
      ((mapIndex - 1 + (forward ? 1 : -1) + floors.length) % floors.length) + 1,
    );
  } else if (/^Digit[1-7]$/.test(e.code)) showPreview(+e.code.slice(-1));
  else if (e.code === "Enter" || e.code === "Tab") return true;
  e.preventDefault();
  return true;
}
