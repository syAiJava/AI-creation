// Original small silhouettes for the crowd. Each pose, shadow and crown is
// painted once. Rendering a regular monster costs just one bitmap draw.
const imp = [
  "..k.........k..",
  ".kAk.......kAk.",
  ".kEAk.kkk.kAEk.",
  ".kBAAkBJIkAABk.",
  "..kCBJIJIIACk..",
  ".k.kkIIDIICk.k.",
  "kJkkkkykgykkkJk",
  "kIJIkAkNkAkIJIk",
  "kDIIIkAHAkIIIDk",
  ".kDkkCIkICkkDk.",
  ".kCk.kJIJk.kCk.",
  "kIHkkkGFGkkkHIk",
  "kAk.kICDCIk.kAk",
  "kk..kDkkkDk..kk",
  ".k.kICk.kCIk.k.",
  "...kDCk.kCDk...",
  "..kCDk...kDCk..",
  "..kkk.....kkk..",
];
const boneGuard = [
  ".....kkk........",
  "....kBACk....k..",
  "...kBEAACk..kEk.",
  "...kCGHHGk..kAk.",
  "..kkDkkkDkk.kAk.",
  ".kBAkzczkABkkBk.",
  "kBEACAEBCAAkkBk.",
  "kBCCDkAkDCBkkBk.",
  ".kBGkCECkGBkGk..",
  ".kBCkkBk.kHHHk..",
  "kCAkABGHBkkBk...",
  "kkBkGACABk.kk...",
  ".kAkACDCBk......",
  ".kkkCFkGFk......",
  "..kFBk.kBCk.....",
  "..kBCk.kABk.....",
  ".kDCk...kCDk....",
  ".kDkk...kkDk....",
];
const eyeFiend = [
  "......k...k....",
  "....kkck.kCk...",
  "..kkkAckkcCk.k.",
  ".kCkAcgczRk.kAk",
  ".kCBcggcRGkABk.",
  ".kBCRcycgRBCk..",
  "..kHRCBkBGGk...",
  ".kHgRkkkkkRHk..",
  "kRCGkcykyckRCk.",
  "kCGDkkrrrkkDGk.",
  ".kCDkBECABkCk..",
  ".kGkkkARAkkGk..",
  "..kRkCGGGCGk...",
  "..kkGRRBRRkk...",
  "...kkGDkGkGk...",
  "....kDk.kDkk...",
  "....kk..kk.....",
];
const tintSprite = (sprite, colors) =>
  sprite.map((row) => Array.from(row, (ch) => colors[ch] || ch).join(""));
const mobRows = [
  slime,
  imp,
  bat,
  boneGuard,
  tintSprite(imp, { I: "P", J: "O", H: "s", g: "t", y: "w", A: "O" }),
  tintSprite(slime, { M: "i", L: "Q", N: "n", r: "u", c: "s", g: "t", G: "P" }),
  eyeFiend,
  tintSprite(boneGuard, {
    A: "H",
    B: "R",
    C: "G",
    E: "j",
    H: "c",
    c: "y",
    z: "g",
  }),
];
const mobFrames = [];
function mobFrame(type, elite, pose, lit) {
  const id = type * 16 + (elite ? 8 : 0) + (lit ? 4 : 0) + pose;
  if (mobFrames[id]) return mobFrames[id];
  const rows = mobRows[type];
  const scale = elite ? 1.65 : 1.18;
  const w = Math.round(rows[0].length * scale),
    h = Math.round(rows.length * scale);
  const flap = type === 2;
  const lift = (flap ? [0, 2, 3, 1] : [0, 1, 0, 1])[pose];
  const top = 34 - h - lift - (flap ? 3 : 0);
  const image = elite ? surface(50, 50) : surface(32, 32);
  const p = image.getContext("2d");
  if (!elite) p.translate(-9, -9);
  p.imageSmoothingEnabled = false;
  if (flap) {
    const batMap = bitmap(rows);
    const wingY = top + [0, 3, 5, 3][pose];
    p.drawImage(
      batMap,
      0,
      0,
      5,
      11,
      25 - Math.floor(w / 2),
      wingY,
      Math.ceil(5 * scale),
      h,
    );
    p.drawImage(
      batMap,
      14,
      0,
      5,
      11,
      25 + Math.floor(4.5 * scale),
      wingY,
      Math.ceil(5 * scale),
      h,
    );
    p.drawImage(
      batMap,
      5,
      0,
      9,
      11,
      25 - Math.floor(4.5 * scale),
      top,
      Math.ceil(9 * scale),
      h,
    );
  } else {
    // Offset shoulders and feet in opposite directions while advancing.
    const wobble = (type === 0 || type === 5) && pose === 0 ? 1 : 0;
    const stride = [0, 1, 0, -1][pose];
    p.save();
    p.transform(1, 0, -0.09 * stride, 1, 3 * stride, 0);
    p.drawImage(
      bitmap(rows),
      25 - Math.floor(w / 2) - wobble,
      top + wobble,
      w + 2 * wobble,
      h - wobble,
    );
    p.restore();
  }
  if (lit) {
    p.globalCompositeOperation = "source-atop";
    p.fillStyle = "#fff4d0cc";
    p.fillRect(0, 0, 50, 50);
  }
  if (elite) {
    p.globalCompositeOperation = "source-over";
    // A smouldering rune identifies elites even in a dense wave.
    p.fillStyle = "#df672e";
    p.beginPath();
    p.moveTo(25, top - 5);
    p.lineTo(31, top);
    p.lineTo(25, top + 4);
    p.lineTo(19, top);
    p.closePath();
    p.fill();
    p.fillStyle = "#ffe79e";
    p.fillRect(23, top - 2, 4, 4);
  }
  p.globalCompositeOperation = "destination-over";
  p.beginPath();
  p.ellipse(25, 34, w * 0.51, 4, 0, 0, tau);
  p.fillStyle = "#02031690";
  p.fill();
  return (mobFrames[id] = image);
}
const fields = [];
const fieldColors = [
  [
    "#14191b",
    "#252b30",
    "#282f32",
    "#2c3334",
    "#394043",
    "#416258",
    "#98c8b1",
    "106,211,164",
  ],
  [
    "#131c29",
    "#202d3c",
    "#243242",
    "#283747",
    "#394956",
    "#53768b",
    "#a2e7fb",
    "55,193,255",
  ],
  [
    "#1e161c",
    "#32282a",
    "#38292b",
    "#3a2d2e",
    "#4a3c3a",
    "#a54844",
    "#ffa662",
    "255,89,26",
  ],
];
function seal(x, y, colors) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.89);
  const ink = colors[6];
  c.globalAlpha = 0.6;
  for (const r of [54, 61, 89, 94]) ring(0, 0, r, colors[0], 3);
  c.globalAlpha = 0.34;
  for (const r of [53, 92]) ring(0, 0, r, ink);
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24);
    box(-1, 62, 2, i % 3 === 0 ? 23 : 5, ink);
    box(-1, 82, 2, 6, ink);
    if (i % 3 === 0) {
      facet(ink, [
        [0, 57],
        [-5, 71],
        [0, 88],
        [5, 71],
      ]);
      facet(colors[0], [
        [0, 64],
        [-2, 71],
        [0, 80],
        [2, 71],
      ]);
      path(
        ink,
        [
          [-38, 38],
          [0, 47],
          [38, 38],
        ],
        1.4,
      );
    } else {
      path(
        ink,
        [
          [-4, 76],
          [-4, 70],
          [4, 78],
          [4, 70],
        ],
        1.5,
      );
    }
  }
  c.restore();
}
function terrain(id) {
  if (fields[id]) return fields[id];
  const saved = c,
    seed = randomSeed;
  randomSeed = 24783 + id * 141;
  const ground = surface(640, 360);
  c = ground.getContext("2d");
  c.imageSmoothingEnabled = false;
  const colors = fieldColors[id];
  box(0, 0, 640, 360, colors[0]);
  // The tile dimensions also repeat the stagger of the cobblestone rows.
  for (let j = 0; j < 12; j++) {
    for (let i = 0; i < 16; i++) {
      const tile = choose(colors.slice(1, 4)),
        x = i * 40 - (j % 2 ? 20 : 0),
        y = j * 30;
      for (const u of x < 0 ? [x, x + 640] : [x]) {
        box(u + 1, y + 1, 39, 29, tile);
        box(u + 2, y + 1, 37, 1, colors[4]);
        box(u + 1, y + 2, 1, 26, colors[4]);
        box(u + 2, y + 28, 37, 2, "#060e1d38");
        box(u + 37, y + 26, 3, 4, colors[0]);
        box(u + 1, y + 1, 2, 2, colors[0]);
      }
      if (!pick(4)) {
        const v = x + 9 + pick(15);
        path(
          colors[0],
          [
            [v, y],
            [v + 5, y + 7],
            [v + 1, y + 10],
            [v + 6, y + 15],
          ],
          1.4,
        );
      }
    }
  }
  for (let i = 0; i < 2300; i++) {
    box(
      pick(640),
      pick(360),
      1 + pick(5),
      1 + pick(2),
      pick(2) ? "#000a1b26" : "#ffffff0a",
    );
  }
  for (let i = 0; i < 18; i++) {
    const x = 32 + pick(576),
      y = 20 + pick(320);
    if (Math.hypot(x - 320, y - 180) < 100) continue;
    if (id === 0) {
      for (let j = 0; j < 12; j++) {
        const a = x + pick(46) - 23,
          b = y + pick(28) - 14;
        disc(
          a,
          b,
          4 + pick(13),
          2 + pick(6),
          choose(["#202f2d", "#243831", "#273c33"]),
        );
        flora(a, b);
      }
      if (i % 2 === 0) mushroom(x, y, 0.7, pick(2));
    } else if (id === 1) {
      for (let j = 0; j < 4; j++) {
        path("#63c7e758", [
          [x - 13, y + j],
          [x + 5, y - 12 + j],
          [x + 27, y - 11 + j],
          [x + 44, y - 21 + j],
        ]);
      }
      crystal(x, y, 15 + pick(12), [
        "#294788",
        "#378dbc",
        "#65dfee",
        "#9df6ff",
      ]);
    } else {
      const pts = [
        [x - 20, y - 9],
        [x - 7, y - 11],
        [x - 3, y - 5],
        [x + 8, y],
        [x + 15, y + 9],
        [x + 21, y + 10],
      ];
      for (const [color, width] of [
        ["#230f25", 8],
        ["#ad2e22", 4],
        ["#ff9447", 1.5],
      ])
        path(color, pts, width);
      glow(x, y, 34, colors[7], 0.39);
    }
  }
  for (const [x, y] of [
    [120, 79],
    [520, 79],
    [120, 280],
    [520, 280],
  ]) {
    disc(x, y, 23, 9, "#060d1d8a");
    for (let j = 0; j < 3; j++) {
      const s = 18 - j * 4;
      box(x - s, y - 5 - j * 6, 2 * s, 8, colors[0]);
      box(x - s + 1, y - 6 - j * 6, 2 * s - 2, 4, colors[4]);
      box(x - s + 3, y - 6 - j * 6, s, 1, colors[5]);
    }
    glow(x, y - 27, 47, colors[7], 0.37);
    crystal(x, y - 18, 24, [colors[5], colors[6], "#e8ffff", "#f4fffd"]);
  }
  seal(320, 180, colors);
  c = saved;
  randomSeed = seed;
  return (fields[id] = ground);
}
function drawFront(r) {
  const tile = terrain(r.biome);
  const x = (((Math.round(-r.x) % 640) + 640) % 640) - 320;
  const y = (((Math.round(-r.y) % 360) + 360) % 360) - 180;
  for (const a of [x, x - 640])
    for (const b of [y, y - 360]) c.drawImage(tile, a, b);
  const colors = fieldColors[r.biome];
  for (let i = 0; i < 39; i++) {
    const ax = i * 239 - r.x * 0.78 + 6 * Math.sin(i + r.animation);
    const ay = i * 281 - r.y * 0.78 - r.animation * (4 + (i % 16));
    const u = (((ax % 640) + 640) % 640) - 320,
      v = (((ay % 360) + 360) % 360) - 180;
    c.globalAlpha = 0.41 + 0.35 * Math.sin(i + r.animation * 2);
    box(u, v, 2, 2, colors[6]);
    if (i % 6 === 0) glow(u, v, 9, colors[7], 0.54);
  }
  c.globalAlpha = 1;
}
function drawMobGroup(r) {
  const t = r.animation;
  for (const f of r.mobs) {
    if (f.boss || f.hp <= 0 || Math.abs(f.x) > 343 || Math.abs(f.y) > 204)
      continue;
    const still = f.freeze > 0;
    const pose = still
      ? 0
      : Math.floor(t * (f.rush ? 16 : f.type === 2 ? 12 : 7.5) + f.seed * 4) &
        3;
    if (f.elite) {
      glow(f.x, f.y, 29, "255,172,32", 0.45);
      if (f.shot < 0.4) ring(f.x, f.y, 16 + f.shot * 11, "#ff6551", 1.5);
    }
    const img = mobFrame(f.type, f.elite, pose, f.hit > 0);
    const offset = img.width / 2;
    c.drawImage(img, Math.round(f.x) - offset, Math.round(f.y) - offset);
    if (still) {
      box(f.x - 9, f.y - 10, 18, 19, "#64f6ff66");
      box(f.x - 9, f.y - 10, 18, 2, "#bcffff");
    }
  }
  const b = r.boss;
  if (!b) return;
  ring(
    b.x,
    b.y,
    37,
    b.freeze > 0 ? "#88efff" : "#ff7464",
    1.5,
    t,
    t + tau * 0.75,
  );
  drawFoe(b);
}
function drawKnives(r) {
  const n = orbitCount(r),
    radius = orbitRadius(r),
    color = r.fury > 0 ? "#ffe173" : elements[r.weapon];
  ring(0, 0, radius, color + "38", 1);
  for (let i = 0; i < n; i++) {
    const a = r.orbit + (i * tau) / n;
    const x = Math.cos(a) * radius,
      y = Math.sin(a) * radius;
    ring(0, 0, radius, color + "47", 5, a - 0.47, a);
    ring(0, 0, radius, color, 2, a - 0.32, a);
    glow(x, y, 17, r.fury > 0 ? "255,181,40" : "41,224,251", 0.47);
    c.save();
    c.translate(x, y);
    c.rotate(a + Math.PI - 0.6);
    sprite(blade, 0, 9, 1.28);
    c.restore();
  }
}
function drawMissiles(r) {
  for (const m of r.meteors) {
    ring(m.x, m.y, m.radius, "#ffb456b0", 1.4);
    ring(m.x, m.y, m.radius * Math.min(1, m.life * 2.5), "#ff914489", 4);
    const x = m.x + 110 * m.life,
      y = m.y - 340 * m.life;
    glow(x, y, 23, "255,90,21", 0.94);
    facet("#ff752d", [
      [x - 8, y],
      [x + 15, y - 31],
      [x + 7, y + 2],
    ]);
    disc(x, y, 7, 7, "#ffaf39");
    disc(x - 1, y, 4, 4, "#fffac1");
  }
  for (const s of r.blades) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.a);
    facet("#4ed9ffaa", [
      [-40, 0],
      [-5, -3],
      [10, 0],
      [-5, 3],
    ]);
    box(-12, -1, 16, 2, "#deffff");
    facet("#fff", [
      [0, -2],
      [12, 0],
      [0, 2],
    ]);
    box(-5, -4, 2, 8, "#ffe085");
    c.restore();
  }
  for (const d of r.dangers) {
    ring(d.x, d.y, d.radius, "#fd5253", 2);
    ring(d.x, d.y, Math.max(0, d.life) * d.radius, "#ff454a9c", 3);
    box(d.x - 6, d.y - 1, 12, 2, "#ff6871");
    box(d.x - 1, d.y - 6, 2, 12, "#ff6871");
  }
  for (const b of r.bolts) {
    if (Math.abs(b.x) > 333 || Math.abs(b.y) > 193) continue;
    glow(b.x, b.y, 13, "255,38,72", 0.88);
    c.drawImage(enemyOrb, Math.round(b.x) - 5, Math.round(b.y) - 5);
  }
}
// Reuse the same short burst animations across hundreds of impacts. Only
// small fixed-radius effects enter the cache. Large spells stay procedural.
const burstFrames = new Map();
function drawBattleEffect(e) {
  if (e.kind !== "burst" || e.radius > 46) return paintEffect(e);
  if (Math.abs(e.x) > 373 || Math.abs(e.y) > 233) return;
  const frame = Math.min(15, Math.floor(16 * (1 - e.life / e.duration)));
  const key = e.color + "-" + e.radius + "-" + frame;
  let image = burstFrames.get(key);
  if (!image) {
    image = surface(106, 106);
    const prev = c;
    c = image.getContext("2d");
    paintEffect({
      ...e,
      x: 53,
      y: 53,
      life: 1 - (frame + 0.5) / 16,
      duration: 1,
    });
    c = prev;
    burstFrames.set(key, image);
  }
  c.drawImage(image, Math.round(e.x) - 53, Math.round(e.y) - 53);
}
function paintEffect(e) {
  const t = 1 - e.life / e.duration,
    q = 1 - (1 - t) ** 2;
  const radius = (e.radius || 0) * q;
  c.save();
  c.translate(e.x, e.y);
  c.globalAlpha = Math.min(1, (1 - t) * 1.75);
  if (e.kind === "vortex" || e.kind === "ray") drawDragonSpell(e, t);
  else if (e.kind === "arc") {
    c.beginPath();
    for (let i = 1; i < e.points.length; i++) {
      const from = e.points[i - 1],
        to = e.points[i];
      c.moveTo(from.x, from.y);
      const dx = to.x - from.x,
        dy = to.y - from.y;
      c.lineTo(from.x + 0.4 * dx + 0.12 * dy, from.y + 0.4 * dy - 0.12 * dx);
      c.lineTo(from.x + 0.55 * dx - 0.09 * dy, from.y + 0.55 * dy + 0.09 * dx);
      c.lineTo(to.x, to.y);
    }
    c.strokeStyle = e.color + "75";
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = e.color;
    c.lineWidth = 3.5;
    c.stroke();
    c.strokeStyle = "#fffde3";
    c.lineWidth = 1.4;
    c.stroke();
  } else if (e.kind === "slash") {
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI + q * 5.3;
      ring(0, 0, radius, e.color + "52", 13, a - 2.6, a);
      ring(0, 0, radius + 3, e.color, 5, a - 2.15, a);
      ring(0, 0, radius + 5, "#f0ffff", 2, a - 1.35, a);
    }
  } else {
    const big = e.kind === "nova";
    const burst = e.kind === "burst";
    const frost = e.kind === "frost";
    ring(0, 0, radius, e.color + "58", big ? 25 : 7);
    ring(0, 0, radius, e.color, big ? 10 : 2.5);
    ring(0, 0, radius * 0.95, "#fffff5", big ? 4 : 1.5);
    if (burst) glow(0, 0, 50, "255,112,20", 0.54);
    if (big || frost || burst) {
      const n = big ? 42 : frost ? 20 : 10;
      for (let i = 0; i < n; i++) {
        c.rotate(tau / n);
        const end = radius * (i % 2 === 0 ? 1.1 : 0.93);
        const length = big ? 117 : frost ? 27 : 13;
        facet(e.color + "d0", [
          [end, 0],
          [end - length, -3],
          [end - length * 0.68, 0],
          [end - length, 3],
        ]);
      }
    }
  }
  c.restore();
}
const enemyOrb = bitmap([
  "...xxxxx...",
  "..xrrrrrx..",
  ".xrrrrrrrx.",
  "xrrryyyrrrx",
  "xrrywwwyrrx",
  "xrrywwwyrrx",
  "xrrywwwyrrx",
  "xrrryyyrrrx",
  ".xrrrrrrrx.",
  "..xrrrrrx..",
  "...xxxxx...",
]);
const smallGem = bitmap([
  "..h..",
  ".eah.",
  ".aww.",
  "eaaee",
  ".eee.",
  ".efe.",
  "..f..",
]);
const bigGem = bitmap([
  "....y....",
  "...yyg...",
  "..ywwyg..",
  ".yywwygg.",
  "gyyyyyggo",
  ".gyyyggo.",
  "..gyggo..",
  "...ggo...",
  "....o....",
]);
function drawHorde(r) {
  c.save();
  c.scale(0.75, 0.75);
  c.translate(320, 180);
  drawFront(r);
  if (r.quake > 0)
    c.translate(
      Math.sin(r.age * 100) * r.quake * 9,
      Math.cos(r.age * 144) * r.quake * 7,
    );
  for (const g of r.gems) {
    if (Math.abs(g.x) > 325 || Math.abs(g.y) > 187) continue;
    const gem = g.value > 1 ? bigGem : smallGem;
    c.drawImage(
      gem,
      Math.round(g.x) - Math.floor(gem.width / 2),
      Math.round(g.y) - Math.floor(gem.height / 2),
    );
  }
  drawMobGroup(r);
  for (const o of r.particles) {
    if (Math.abs(o.x) > 323 || Math.abs(o.y) > 183) continue;
    box(o.x, o.y, o.life > 0.14 ? 3 : 1, o.life > 0.14 ? 3 : 1, o.color);
  }
  for (const e of r.effects) drawBattleEffect(e);
  drawMissiles(r);
  drawSigils(r);
  if (r.fury > 0) glow(0, 0, 81, "255,172,31", 0.52);
  drawKnives(r);
  if (r.hero.shield > 0) {
    glow(0, 0, 33, "186,128,255", 0.52);
    ring(0, 0, 31, "#e8afff", 2);
    ring(0, 0, 33, "#ffffff", 2, r.animation * 4, r.animation * 4 + 1);
  }
  drawLoot(r);
  drawCompanion(r);
  drawHero(r.hero, r.animation, r.gear);
  if (r.flash > 0)
    box(-324, -184, 648, 368, "rgba(255,224,117," + r.flash * 1.28 + ")");
  drawStick();
  c.restore();
}
function drawStick() {
  if (steerPointer && (steerPointer.x || steerPointer.y)) {
    const p = steerPointer;
    const [dx, dy] = moveDirection();
    ring(p.baseX, p.baseY, 36, "#ffffff73", 2);
    disc(p.baseX + dx * 28, p.baseY + dy * 28, 11, 11, "#c4f9ffad");
  }
}
