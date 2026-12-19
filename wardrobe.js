// Extra pixel plates follow the original hand, shoulder and foot transforms.
// Reuse static palettes and radii even while the glows breathe.
const gearLight = ["92,255,169", "89,187,255", "199,114,255", "255,180,49"];
const forged = [
  [
    "....k....",
    "...kwk...",
    "...kyk...",
    "..kwygk..",
    "..kwwgk..",
    "..kwygk..",
    "..kwygk..",
    "..kwygk..",
    "..kwygk..",
    "..kwygk..",
    "..kgyok..",
    "kgkygokgk",
    "kyggtggyk",
    ".kggyggk.",
    "...kgk...",
    "...kok...",
    "...kgk...",
    "...kyk...",
  ],
  [
    ".....k.",
    "....kwk",
    "...kwtk",
    "..kwtak",
    "..kwtuk",
    "..kwtuk",
    "..kwtuk",
    "..kwtuk",
    "..ktuk.",
    "kgkauk.",
    ".kgigkk",
    "..kgkgk",
    "..kok..",
    "..kgk..",
  ],
  [
    ".kk...k...kk.",
    "kck..kgk..kck",
    "krgkkgygkkgck",
    "kcgyggwggygck",
    "kywwygzgywwyk",
    "kyggogwgoggyk",
    "kcgkkgygkkgck",
    "kck..kgk..kck",
    ".k...kok...k.",
    ".....kgk.....",
    ".....kok.....",
    ".....kgk.....",
    ".....kok.....",
    ".....kgk.....",
    ".....kok.....",
    ".....kgk.....",
    ".....kyk.....",
  ],
];
const suits = [
  { t: "y", u: "g", s: "s", b: "i", d: "n" },
  { t: "c", u: "z", s: "r", b: "m", d: "x", w: "j" },
  { t: "l", u: "p", s: "l", b: "v", d: "n", w: "w" },
].map((tint) => tintSprite(knight.slice(0, -2), tint));
const shoulder = [
  [
    "..kk....kk..",
    ".kygkkkkgyk.",
    "kwswsggswswk",
    "kbsbkyykbsbk",
    "kkgkbswbkgkk",
    "..kkdggdkk..",
  ],
  [
    "k..k....k..k",
    "kykk....kkyk",
    "kcygk..kgyck",
    "kzrcgyygcrzk",
    ".kxkgyygkxk.",
    "..kkzrzzkk..",
  ],
  [
    "..kk....kk..",
    ".klpkkkkplk.",
    "klpvggggvplk",
    "kpvklwwlkvpk",
    "kvklpgtgplvk",
    "k.klpvvvplk.",
  ],
];
const boots = [
  ["keekk.", "khgk..", "kfeek.", "khhhhk"],
  ["kstkk.", "kigk..", "kdbsk.", "kttttk"],
  ["kppkk.", "klgk..", "kvppk.", "kllllk"],
];
const armorTrim = [
  ["#4056b9", "#ffcd56"],
  ["#951e44", "#ff7446"],
  ["#632799", "#efafff"],
];
function weaponPlate(item, clock) {
  const i = item.variant,
    glint = (Math.sin(clock * 4) + 1) * 0.12;
  glow(0, -17, 23, gearLight[item.quality], 0.52 + glint + item.rank * 0.04);
  sprite(forged[i], 0, 5, 2);
  const color = rarities[item.quality].color;
  box(-1, -20, 2, 7, color);
  if (i === 2) box(-2, -20, 4, 4, color);
  // Light travels up the sharpened edge. Extra sparks mark enhancements.
  const y = -8 - ((clock * 22) % 18);
  box(-4, y, 2, 3, "#ffffff");
  for (let j = 0; j < item.rank; j++) {
    const phase = (clock * 1.3 + j * 0.21) % 1;
    box(j % 2 ? -6 : 6, -5 - phase * 25, 2, 2, color);
  }
}
function drawCharm(item, clock) {
  const x = -23 + Math.sin(clock * 2) * 3,
    y = -12 + Math.sin(clock * 4) * 3;
  const color = rarities[item.quality].color;
  glow(x, y, 16, gearLight[item.quality], 0.73);
  sprite(iconFor(item), x, y + 6);
  ring(x, y, 9, color, 1.5, clock * 3, clock * 3 + 2.55);
  box(x - 1, y - 1, 2, 2, "#fff");
}
function drawSuit(item, dash, clock) {
  const n = item.variant;
  const colors = armorTrim[n];
  for (let j = 0; j < 8; j++) {
    const wave = Math.sin(clock * 6 - j / 2);
    box(-10 - j, -9 + j * 2 - dash * j * 2 + wave, 8, 3, colors[0]);
    box(-11 - j, -9 + j * 2 - dash * j * 2 + wave, 2, 3, colors[1]);
  }
  sprite(suits[n], 0, 3, 2);
  sprite(shoulder[n], 0, 2, 2);
  const color = rarities[item.quality].color;
  box(-2, -4, 4, 4, color);
  box(-1, -4, 2, 2, "#fff");
  if (item.rank >= 3) {
    box(-9, -24, 15, 2, color);
    box(-6, -26, 4, 2, "#fff9bb");
  }
}
function drawBoot(item, x, y, step, clock) {
  const color = rarities[item.quality].color;
  glow(x, y - 1, 11, gearLight[item.quality], 0.51);
  sprite(boots[item.variant], x, y, 2);
  box(x - 4, y - 2, 6, 1, color);
  if (step > 0.22) {
    for (let j = 0; j < 3; j++) {
      const t = (clock * 4 + j / 3) % 1;
      box(x - 4 - 13 * t, y + 3 * t, 3, 1, color);
    }
  }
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
  sky.addColorStop(0, "#0e1638");
  sky.addColorStop(0.6, "#335c82");
  sky.addColorStop(1, "#0c1d33");
  box(0, 0, 152, 80, sky);
  glow(74, 34, 50, "56,207,239", 0.42);
  for (let i = 0; i < 55; i++)
    box((i * 67) % 152, (i * i * 3) % 48, 1, 1, "#a6dbff99");
  // Far mountain ridges, castle spires and moonlit window piers.
  for (let i = 0; i < 76; i++) {
    const y = 43 + Math.round(6 * Math.sin(i * 0.22) + 3 * Math.sin(i * 0.65));
    box(i * 2, y, 2, 80 - y, "#223358");
    const near = 51 + Math.round(4 * Math.cos(i * 0.35));
    box(i * 2, near, 2, 80 - near, "#152544");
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
      box(x, y, 6, 65 - y, "#142040");
      for (let n = 0; n < 4; n++)
        box(x - 1 + n, y - 2 - 2 * n, 8 - 2 * n, 2, "#20294c");
      box(x + 1, y + 5, 1, 3, "#ffdc93");
      box(x + 4, y + 9, 1, 3, "#f8b561");
    }
    box(57, 0, 19, 80, "#0b152d");
    for (let y = 0; y < 60; y += 9) {
      box(58, y, 7, 8, "#243854");
      box(57, y, 2, 8, "#365a75");
      box(66, y, 6, 8, "#182841");
    }
    for (let j = 0; j < 5; j++)
      box(36 + j * 4, j * 2, 23 - 4 * j, 3, "#111b36");
    box(55, 6, 15, 5, "#334663");
    box(54, 7, 17, 1, "#537b90");
    box(54, 53, 17, 11, "#162840");
    box(54, 53, 17, 2, "#385974");
    box(51, 51, 8, 3, "#9a6455");
    glow(55, 46, 16, "255,130,43", 0.55);
    box(53, 45, 4, 6, "#ff8334");
    box(54, 42, 2, 7, "#ffc14d");
    box(54, 47, 2, 4, "#ffeda1");
    c.restore();
  }
  box(0, 64, 152, 16, "#0e1b30");
  for (let j = 0; j < 3; j++) {
    const x = 30 + j * 5,
      y = 73 - j * 5;
    box(x, y, 152 - x * 2, 4, "#1e3652");
    box(x, y, 152 - x * 2, 1, "#466787");
  }
  disc(76, 63, 32, 5, "#1b7492");
  disc(76, 63, 30, 4, "#19374a");
  ring(76, 38, 29, "#93fcfe49", 1);
  ring(76, 38, 31, "#93fcfe33", 1);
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
    node.replaceChildren(smallIcon(worn ? iconFor(worn) : gearIcons[i]));
    if (worn?.rank) {
      const badge = document.createElement("b");
      badge.textContent = "+" + worn.rank;
      node.append(badge);
    }
  });
}
