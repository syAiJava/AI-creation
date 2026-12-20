const gearLight = ["92,255,169", "89,187,255", "199,114,255", "255,180,49"];
function drawCharm(item, clock) {
  const x = -23 + Math.sin(clock * 2) * 3,
    y = -12 + Math.sin(clock * 4) * 3;
  const color = rarities[item.quality].color;
  glow(x, y, 16, gearLight[item.quality], 0.73);
  sprite(iconFor(item), x, y + 6);
  ring(x, y, 9, color, 1.5, clock * 3, clock * 3 + 2.55);
  box(x - 1, y - 1, 2, 2, "#fff");
}
// The side panel draws the same equipped knight against a cached night sky.
let gallery,
  sheetStats,
  lastPortrait = -1;
const statList = [
  [
    "attack",
    "攻击",
    [
      ".....ww",
      "....wtw",
      "...wtw.",
      ".gwtw..",
      "..yg...",
      ".g..g..",
      "g......",
    ],
  ],
  [
    "armor",
    "减伤",
    [
      "..sss..",
      "stwwwts",
      "sittuis",
      ".situi.",
      ".siui..",
      "..ui...",
      "...u...",
    ],
  ],
  [
    "rate",
    "攻速",
    [
      "...ttta",
      "..t..at",
      "....at.",
      ".t.at..",
      "..at.t.",
      "..t.t..",
      "tt.....",
    ],
  ],
  [
    "crit",
    "暴击",
    [
      "...y...",
      "...y...",
      ".g.y.g.",
      "yywwwyy",
      "..gwg..",
      "..gyg..",
      "...g...",
    ],
  ],
  [
    "critPower",
    "暴伤",
    [
      "....c..",
      ".r..yc.",
      ".yryyc.",
      "cyywyyc",
      "cywwyyc",
      ".cyyrc.",
      "..rrr..",
    ],
  ],
  [
    "haste",
    "冷却",
    [
      "ggggggg",
      ".wpplw.",
      ".klllk.",
      "..klk..",
      ".klllk.",
      ".wpppw.",
      "ggggggg",
    ],
  ],
  [
    "speed",
    "移速",
    [
      "....kee",
      "...khe.",
      ".hhhe..",
      "..hee..",
      "..he...",
      ".ke....",
      "kk.....",
    ],
  ],
  [
    "reach",
    "拾取",
    [
      "..gyg..",
      ".gwwwg.",
      "gywywyg",
      ".gygyg.",
      "..gyg..",
      "...g...",
      ".......",
    ],
  ],
];
function portraitBackground() {
  const bg = surface(152, 80);
  const previous = c;
  c = bg.getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, 80);
  sky.addColorStop(0, "#101419");
  sky.addColorStop(0.6, "#5a656c");
  sky.addColorStop(1, "#1d2428");
  box(0, 0, 152, 80, sky);
  glow(74, 34, 50, "132,189,211", 0.42);
  for (let i = 0; i < 55; i++)
    box((i * 67) % 152, (i * i * 3) % 48, 1, 1, "#a6dbff99");
  // Far mountain ridges, castle spires and moonlit window piers.
  for (let i = 0; i < 76; i++) {
    const y = 43 + Math.round(6 * Math.sin(i * 0.22) + 3 * Math.sin(i * 0.65));
    box(i * 2, y, 2, 80 - y, "#30383b");
    const near = 51 + Math.round(4 * Math.cos(i * 0.35));
    box(i * 2, near, 2, 80 - near, "#262b32");
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(76, 0);
    c.scale(side, 1);
    for (const [x, y] of [
      [33, 30],
      [40, 40],
      [47, 25],
      [55, 34],
    ]) {
      box(x, y, 6, 65 - y, "#1c2229");
      for (let n = 0; n < 4; n++)
        box(x - 1 + n, y - 2 - 2 * n, 8 - 2 * n, 2, "#3b4048");
      box(x + 1, y + 5, 1, 3, "#ffdc93");
      box(x + 4, y + 9, 1, 3, "#f8b561");
    }
    box(57, 0, 19, 80, "#101318");
    for (let y = 0; y < 60; y += 9) {
      box(58, y, 7, 8, "#30373e");
      box(57, y, 2, 8, "#4c5357");
      box(66, y, 6, 8, "#1c2226");
    }
    for (let j = 0; j < 5; j++)
      box(36 + j * 4, j * 2, 23 - 4 * j, 3, "#22272e");
    box(55, 6, 15, 5, "#484d53");
    box(54, 7, 17, 1, "#796c5e");
    box(54, 53, 17, 11, "#25282b");
    box(54, 53, 17, 2, "#5b5350");
    box(51, 51, 8, 3, "#9a6455");
    glow(55, 46, 16, "255,130,43", 0.55);
    box(53, 45, 4, 6, "#ff8334");
    box(54, 42, 2, 7, "#ffc14d");
    box(54, 47, 2, 4, "#ffeda1");
    c.restore();
  }
  box(0, 64, 152, 16, "#13171b");
  for (let j = 0; j < 3; j++) {
    const x = 30 + j * 5,
      y = 73 - j * 5;
    box(x, y, 152 - x * 2, 4, "#292e34");
    box(x, y, 152 - x * 2, 1, "#605f5d");
  }
  disc(76, 63, 32, 5, "#755c39");
  disc(76, 63, 30, 4, "#25282b");
  ring(76, 38, 29, "#f6daaa49", 1);
  ring(76, 38, 31, "#f6daaa33", 1);
  c = previous;
  return bg;
}
function drawPortrait(r) {
  const clock = r.animation;
  if (sheetStats === r.stats && Math.abs(clock - lastPortrait) < 0.095) return;
  lastPortrait = clock;
  const previous = c;
  c = get("portrait").getContext("2d");
  c.save();
  c.scale(3, 3);
  c.imageSmoothingEnabled = false;
  c.drawImage(gallery, 0, 0);
  for (let i = 0; i < 14; i++) {
    c.globalAlpha = 0.57 + 0.38 * Math.sin(clock * 2 + i * 7);
    const x = 28 + ((i * 23) % 99),
      y = 60 - ((i * 13 + clock * 6) % 50);
    box(x, y, i % 4 ? 1 : 2, 2, i % 3 ? "#99ffff" : "#ffcd77");
  }
  c.globalAlpha = 1;
  c.translate(76, 45);
  c.scale(1.2, 1.2);
  drawHero(
    {
      x: 0,
      y: 0,
      dash: 0,
      run: 0,
      stride: 0,
      face: 1,
      lean: 0,
      swing: 0,
      slash: 1,
      trail: [],
    },
    clock,
    r.gear,
  );
  c.restore();
  c = previous;
}
function setupCharacter() {
  gallery = portraitBackground();
  for (const [key, title, icon] of statList) {
    const row = document.createElement("div");
    row.title = attributes[key][0];
    const glyph = surface(7, 7);
    glyph.getContext("2d").drawImage(bitmap(icon), 0, 0);
    const number = document.createElement("b");
    number.id = "stat-" + key;
    row.append(glyph, title, number);
    get("liveStats").append(row);
  }
  for (let i = 0; i < 4; i++) {
    const button = document.createElement("button");
    button.onclick = () => openInventory(i);
    get("quickSlots").append(button);
  }
  get("sheetOpen").onclick = () => openInventory();
}
function updateCharacter(r) {
  drawPortrait(r);
  setLabel(get("liveHealth"), Math.ceil(r.hero.hp) + " / " + r.stats.health);
  setLabel(get("liveXP"), r.xp + " / " + r.need);
  meter("lifeFill", r.hero.hp / r.stats.health);
  meter("expFill", r.xp / r.need);
  setLabel(get("liveShards"), "◆ " + r.shards + " 碎晶");
  const ended = mode === "dead";
  if (get("sheetOpen").disabled !== ended) {
    get("sheetOpen").disabled = ended;
    for (const node of get("quickSlots").children) node.disabled = ended;
  }
  if (sheetStats === r.stats) return;
  const oldLevel = get("heroLevel").textContent;
  setLabel(get("heroLevel"), "LV. " + r.level);
  if (oldLevel && r.statTime > 0 && oldLevel !== get("heroLevel").textContent) {
    get("profileBars").animate?.(
      [{ background: "#8efbc84d" }, { background: "transparent" }],
      { duration: 900 },
    );
  }
  sheetStats = r.stats;
  setLabel(get("powerScore"), "装备评分 " + r.stats.score);
  for (const [key] of statList)
    setLabel(get("stat-" + key), statString(key, r.stats[key]));
  r.gear.forEach(({ worn }, i) => {
    const node = get("quickSlots").children[i];
    const name = worn ? itemName(worn) : gearSlots[i];
    node.title =
      gearSlots[i] +
      (worn ? " · " + rarities[worn.quality].name + " " + name : " · 空位");
    node.setAttribute("aria-label", node.title);
    node.style.setProperty(
      "--item",
      worn ? rarities[worn.quality].color : "#576985",
    );
    node.classList.toggle("empty", !worn);
    node.replaceChildren(gearPortrait(i, worn));
    if (worn?.rank) {
      const badge = document.createElement("b");
      badge.textContent = "+" + worn.rank;
      node.append(badge);
    }
  });
}
