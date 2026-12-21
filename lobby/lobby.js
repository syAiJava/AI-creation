const games = [document.getElementById("dungeon"), document.getElementById("siege")];
document.getElementById("partySize").textContent = localGames ? "单人解压" : "1–4 人";
document.getElementById("squadLink").hidden = localGames;
if (localGames) {
  games[0].href = "./Frostfire-Save.html";
  games[1].href = "./Frostfire-3D.html";
}
const root = document.documentElement;
const full = document.getElementById("full");
const canExpand = document.fullscreenEnabled || document.webkitFullscreenEnabled;
const expanded = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function update() {
  const label = expanded() ? "退出全屏" : "全屏";
  full.title = label + " (F)";
  full.setAttribute("aria-label", label);
  full.querySelector("span").textContent = label;
  full
    .querySelector("path")
    .setAttribute(
      "d",
      expanded() ? "M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5" : "M9 4H4v5m16 0V4h-5M4 15v5h5m6 0h5v-5",
    );
}
async function expand() {
  if (!canExpand) return;
  try {
    if (expanded()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch {
    update();
  }
}
full.hidden = !canExpand;
full.addEventListener("click", expand);
for (const e of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(e, update);
window.addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return;
  if (e.key === "1" || e.key === "2") games[Number(e.key) - 1].click();
  if (e.code === "KeyF") expand();
  if (["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].includes(e.code)) {
    e.preventDefault();
    const selected = games.indexOf(document.activeElement);
    games[selected < 0 ? Number(e.key === "ArrowRight" || e.key === "ArrowDown") : 1 - selected].focus();
  }
});
window.render_game_to_text = () =>
  JSON.stringify({
    mode: "lobby",
    games: games.map((a) => a.id),
    selected: document.activeElement?.id || null,
    fullscreen: expanded(),
  });
