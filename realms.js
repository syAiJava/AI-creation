// Pixel landscapes are painted once per floor. Only the moving details are
// drawn in the frame loop. All geometry uses the same grid as combat.
const landscapes = new Map();
let randomSeed;
function pick(count) {
  randomSeed = (randomSeed * 16807) % 2147483647;
  return Math.floor((randomSeed / 2147483647) * count);
}
function choose(colors) {
  return colors[pick(colors.length)];
}
function disc(x, y, rx, ry, color) {
  for (let j = -ry; j <= ry; j++) {
    const width = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2));
    box(x - width, y + j, 2 * width + 1, 1, color);
  }
}
function path(color, points, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
}
function facet(color, points) {
  c.fillStyle = color;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.fill();
}
function band(y, h, top, bottom) {
  const grad = c.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  box(0, y, 480, h, grad);
}
function stars(amt, color) {
  for (let i = 0; i < amt; i++) {
    const x = pick(480),
      y = pick(63);
    box(x, y, 1, 1, color);
    if (i % 17 === 0) {
      box(x - 1, y, 3, 1, color);
      box(x, y - 2, 1, 5, color);
    }
  }
}
function platform(colors, w = 34, h = 18, offset = true) {
  box(19, 64, 442, 188, colors[0]);
  for (let row = 0; row < Math.ceil(188 / h); row++) {
    const y = 64 + row * h;
    for (let x = 19 - (offset && row % 2 ? w / 2 : 0); x < 461; x += w) {
      box(x + 1, y, w - 1, h - 1, choose(colors.slice(2)));
      box(x + 2, y, w - 3, 1, colors[1]);
      box(x + 1, y + 1, 1, h - 3, colors[1]);
      for (let i = 0; i < 7; i++)
        box(
          x + 2 + pick(w - 8),
          y + 2 + pick(h - 4),
          1 + pick(5),
          1,
          choose(colors.slice(1)),
        );
    }
  }
}
function flora(x, y) {
  const stem = choose(["#2b7660", "#1f5944", "#459368"]);
  for (let i = 0; i < 6; i++) {
    const h = 1 + pick(6),
      u = x + pick(8);
    box(u, y - h, 1, h, stem);
    box(u - 1, y - h, 1, 2, stem);
  }
  if (!pick(4)) {
    const color = choose(["#efb4ec", "#b4e991", "#89e9da"]);
    box(x + 2, y - 6, 2, 2, color);
    box(x + 5, y - 3, 2, 1, color);
  }
}
function mushroom(x, y, size, teal) {
  const [dark, mid, bright, spots] = teal
    ? ["#103a53", "#168886", "#50f6cb", "#e8ffad"]
    : ["#462056", "#a03e9f", "#f48ccc", "#ffe1a3"];
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  box(-3, -12, 7, 13, "#0b232d");
  box(-2, -11, 5, 10, teal ? "#619e96" : "#aa7aa4");
  box(-2, -6, 2, 4, "#a8cec0");
  disc(0, -10, 10, 3, dark);
  box(-9, -10, 19, 2, bright);
  for (let i = -6; i <= 6; i += 3) box(i, -9, 1, 2, spots);
  for (let i = 0; i < 8; i++) {
    const half = Math.floor(Math.sqrt(1 - (i / 8) ** 2) * 10);
    box(-half, -11 - i, half * 2 + 1, 1, i === 0 ? dark : i < 4 ? mid : bright);
  }
  box(-5, -16, 3, 2, spots);
  box(2, -17, 2, 2, spots);
  box(6, -14, 2, 2, spots);
  box(-1, -13, 2, 1, spots);
  c.restore();
}
const falls = [111, 351];
function grove() {
  band(0, 270, "#142f38", "#081b29");
  glow(240, 39, 130, "92,233,178", 0.36);
  for (let i = 0; i < 42; i++) {
    const x = pick(480),
      w = 3 + pick(11);
    box(x, 0, w, 68, "#0d2633");
    box(x, 0, 2, 68, "#144346");
  }
  for (const x of falls) {
    box(x - 19, 10, 53, 55, "#102631");
    for (let k = 0; k < 38; k += 2)
      box(
        x + k - 12,
        8 + pick(12),
        2,
        56,
        choose(["#155267", "#279c97", "#1b797c", "#47cdb0"]),
      );
    glow(x + 5, 48, 41, "76,251,202", 0.38);
  }
  // A hollow willow lit from inside.
  for (const side of [1, -1]) {
    c.save();
    c.translate(240, 0);
    c.scale(side, 1);
    for (let i = 0; i < 22; i++) {
      const k = i * 2;
      path(
        choose(["#1f3036", "#393139", "#413a39", "#4e4441"]),
        [
          [k * 2, -4],
          [k + 11, 20],
          [k * 0.75 + 13, 47],
          [k * 2 + 23, 67],
        ],
        4,
      );
    }
    for (let i = 0; i < 20; i++)
      disc(
        26 + pick(129),
        pick(17),
        13,
        5 + pick(6),
        choose(["#0b2429", "#0d3331", "#124435"]),
      );
    c.restore();
  }
  disc(240, 54, 14, 22, "#102423");
  disc(240, 56, 11, 19, "#a5632d");
  disc(240, 56, 9, 17, "#ffdf76");
  glow(240, 55, 40, "255,184,56", 0.52);
  for (let i = 0; i < 50; i++) {
    const x = pick(480);
    if (Math.abs(x - 240) < 37) continue;
    const h = 12 + pick(32);
    box(x, 0, 1, h, "#287950");
    for (let y = 5; y < h; y += 6)
      box(x + (y % 4 === 1 ? -2 : 0), y, 3, 3, "#31825c");
  }
  // Irregular carpet of moss, stones and pools.
  box(0, 64, 480, 199, "#102e32");
  for (let i = 0; i < 1800; i++) {
    const x = pick(480),
      y = 68 + pick(190);
    disc(
      x,
      y,
      3 + pick(9),
      1 + pick(5),
      choose(["#143539", "#173e39", "#153735", "#1d443a", "#133338"]),
    );
  }
  for (let i = 0; i < 115; i++) {
    const x = pick(480),
      y = 66 + pick(188),
      w = 3 + pick(8);
    disc(x, y, w, 3, "#0f282e");
    disc(x, y - 1, w - 1, 2, choose(["#2a4942", "#214142", "#26474a"]));
    box(x - w + 2, y - 3, w, 1, "#345955");
  }
  for (const x of falls) {
    disc(x + 4, 69, 48, 9, "#144547");
    for (let k = 0; k < 43; k++)
      box(
        x - 26 + pick(57),
        63 + pick(10),
        2 + pick(7),
        1,
        choose(["#56debd", "#248c91", "#99f8ce"]),
      );
  }
  for (let j = 0; j < 6; j++) {
    const y = 66 + j * 8;
    disc(240, y, 18 - pick(5), 4, "#102427");
    disc(240, y - 1, 15 - pick(3), 3, "#345449");
    box(231, y - 4, 12, 1, "#526658");
  }
  for (const x of [0, 465]) {
    for (let y = 66; y < 257; y += 4)
      disc(x + pick(16), y, 13, 7, choose(["#0b2531", "#123931", "#12352b"]));
  }
  for (let j = 0; j < 115; j++) {
    const x = pick(472),
      y = 70 + pick(176);
    if (x < 65 || x > 410 || y > 224 || y < 85 || !pick(6)) flora(x, y);
  }
  for (const [x, y, size] of [
    [36, 77, 2.4],
    [69, 75, 1.4],
    [173, 66, 1.3],
    [303, 71, 1.7],
    [446, 75, 2.4],
    [432, 82, 1.3],
    [10, 146, 1.6],
    [38, 244, 1.7],
    [15, 241, 2.2],
    [464, 179, 1.8],
    [455, 244, 1.5],
  ]) {
    mushroom(x, y, size, x % 3 !== 0);
    glow(x, y - size * 12, 26, x % 3 !== 0 ? "71,255,210" : "255,93,201", 0.24);
  }
  for (const x of [0, 477])
    for (let i = 0; i < 6; i++) {
      const d = x ? -1 : 1,
        y = 60 + pick(173);
      path(
        "#142624",
        [
          [x, y - 27],
          [x + d * 12, y],
          [x + d * 32, y + 12],
          [x + d * 48, y + 10],
        ],
        3,
      );
    }
}
function cathedral() {
  band(0, 80, "#130e26", "#381830");
  for (let i = 0; i < 6; i++)
    for (let x = -12 * (i % 2); x < 480; x += 24) {
      box(x, 10 * i, 23, 9, choose(["#34213b", "#291934", "#211630"]));
      box(x + 1, 10 * i, 21, 1, "#432b48");
    }
  for (const x of [72, 157, 323, 408]) {
    for (let w = 0; w <= 18; w++) {
      const y = 12 + w + Math.floor((w * w) / 55);
      for (const side of [-1, 1]) {
        const u = x + w * side;
        box(u, y, 1, 64 - y, "#0a0b20");
        if (w < 15) {
          const color = w % 6 === 0 ? "#3f1834" : w % 2 ? "#902f62" : "#bf3566";
          box(u, y + 6, 1, 53 - y, color);
          box(u, y + 7, 1, 2, "#fc938e");
        }
      }
    }
    for (const k of [-6, 6]) box(x + k, 27, 1, 31, "#3f193b");
    facet("#ff8086", [
      [x, 24],
      [x + 5, 39],
      [x, 51],
      [x - 5, 39],
    ]);
    facet("#ffdd92", [
      [x, 29],
      [x + 2, 39],
      [x, 45],
      [x - 2, 39],
    ]);
    box(x - 15, 51, 31, 2, "#321933");
    glow(x, 40, 36, "255,27,95", 0.38);
  }
  for (const x of [24, 114, 189, 291, 366, 456]) {
    box(x - 10, 0, 20, 69, "#130f24");
    for (let i = 0; i < 3; i++) {
      box(x - 8 + i * 6, 0, 4, 61, "#392641");
      box(x - 8 + i * 6, 0, 1, 61, "#60405b");
    }
    for (let i = 0; i < 3; i++) {
      box(x - 10 - i, 55 + i * 4, 20 + 2 * i, 4, "#372239");
      box(x - 10 - i, 55 + i * 4, 20 + 2 * i, 1, "#78516a");
    }
  }
  platform(
    ["#130f21", "#413047", "#2e2339", "#292037", "#312339", "#30243a"],
    31,
    16,
  );
  for (let i = 0; i < 4; i++) {
    const w = 37 + i * 7;
    box(240 - w, 59 + 4 * i, w * 2, 5, "#22182c");
    box(240 - w, 59 + 4 * i, w * 2, 2, "#684759");
  }
  // Crown-shaped throne with a skeletal crest.
  for (let i = -3; i <= 3; i++) {
    const h = 32 - Math.abs(i) * 4 + (i % 2 === 0 ? 3 : 0);
    box(237 + i * 8, 58 - h, 7, h, "#553549");
    box(238 + i * 8, 58 - h, 2, h, "#b77645");
    facet("#fec979", [
      [237 + i * 8, 58 - h],
      [240 + i * 8, 52 - h],
      [243 + i * 8, 58 - h],
    ]);
  }
  box(223, 31, 34, 25, "#741032");
  sprite(skull, 240, 53, 2);
  glow(240, 42, 26, "248,75,81", 0.35);
  for (const x of [0, 456])
    for (let y = 62; y < 255; y += 18) {
      box(x, y, 24, 17, "#191227");
      box(x + 3, y + 1, 18, 12, "#49304a");
      box(x + 6, y + 4, 12, 9, "#2a1f34");
    }
  box(190, 73, 100, 181, "#171225");
  box(193, 73, 94, 181, "#571932");
  box(202, 73, 76, 181, "#49172d");
  for (const x of [195, 283]) {
    box(x, 74, 2, 178, "#a46243");
    for (let y = 75; y < 250; y += 9) box(x + 1, y, 1, 4, "#ffd282");
  }
  for (let i = 0; i < 160; i++)
    box(204 + pick(70), 74 + pick(177), 2 + pick(3), 1, "#592039");
  for (const r of [32, 38, 64, 66]) ring(240, 159, r, "#925063");
  for (let i = 0; i < 12; i++) {
    c.save();
    c.translate(240, 159);
    c.rotate((i * tau) / 12);
    path("#a66159", [
      [0, -59],
      [5, -44],
      [0, -40],
      [-5, -44],
      [0, -59],
    ]);
    c.restore();
  }
  for (let i = 0; i < 50; i++) {
    const x = 25 + pick(426),
      y = 76 + pick(168);
    if (x > 150 && x < 330) continue;
    box(x, y, 6, 1, "#211729");
    box(x, y - 1, 3, 1, "#453545");
  }
  for (const [x, y] of [
    [51, 100],
    [431, 94],
    [74, 223],
    [405, 229],
    [165, 87],
    [314, 91],
  ]) {
    for (let i = 0; i < 4; i++)
      path(
        "#79647b",
        [
          [x - 5 + pick(14), y + pick(7)],
          [x + pick(8), y + pick(10)],
        ],
        2,
      );
    sprite(skull, x, y + 2);
  }
  for (const x of [45, 126, 183, 297, 354, 435])
    for (let i = 0; i < 3; i++) {
      const h = 4 + pick(10);
      box(x + 4 * i, 69 - h, 3, h, "#efe2ac");
      box(x + 4 * i, 65 - h, 2, 4, "#ffb955");
    }
}
function metalPlate(x, y, w, h) {
  box(x, y, w, h, "#1b1523");
  box(x + 1, y + 1, w - 2, h - 3, "#493343");
  box(x + 2, y + 1, w - 4, 1, "#805044");
  box(x + 3, y + 4, w - 6, h - 9, "#352836");
  for (const j of [x + 2, x + w - 4])
    for (const k of [y + 2, y + h - 5]) box(j, k, 2, 2, "#a37155");
}
function cog(x, y, r, a, color, trim) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    box(-r / 9, -r, Math.ceil(r / 4), Math.ceil(r / 5), color);
    if (i % 2 === 0) box(-r / 14, -r * 0.8, Math.ceil(r / 6), r * 0.8, color);
  }
  ring(0, 0, r * 0.74, color, r / 5);
  ring(0, 0, r * 0.82, trim, 1);
  disc(0, 0, Math.ceil(r * 0.3), Math.ceil(r * 0.3), color);
  ring(0, 0, r * 0.18, trim, 1);
  c.restore();
}
function forge() {
  band(0, 80, "#220e23", "#f65626");
  for (let j = 0; j < 19; j++) {
    const x = pick(480),
      y = 9 + pick(34);
    box(x, y, 14, 58, "#281828");
    box(x - 2, y, 18, 6, "#4d2530");
    for (let i = 0; i < 3; i++) box(x + i * 4 + 1, y + 9, 2, 9, "#85312a");
  }
  for (const x of [54, 184, 296, 426]) {
    metalPlate(x - 21, 0, 42, 25);
    box(x - 15, 20, 30, 46, "#4a1924");
    for (let i = 0; i < 26; i++) {
      const h = pick(7);
      box(
        x - 13 + i,
        21 + h,
        1,
        46 - h,
        choose(["#fe4318", "#f57123", "#fda524", "#f53d1b"]),
      );
      box(x - 13 + i, 22, 1, 5 + h, "#ffa631");
    }
    glow(x, 49, 36, "255,74,14", 0.58);
  }
  for (const x of [12, 94, 151, 211, 269, 329, 386, 468]) {
    metalPlate(x - 9, 0, 19, 62);
    for (let y = 0; y < 55; y += 8) {
      box(x - 3, y, 7, 8, "#120f1c");
      box(x - 2, y + 1, 5, 5, "#664453");
      box(x, y + 1, 2, 4, "#2a1b25");
    }
  }
  metalPlate(217, 0, 46, 61);
  for (let i = 0; i < 3; i++) {
    box(223, 26 + i * 10, 34, 7, "#1e1422");
    box(224, 28 + i * 10, 32, 3, "#fb7324");
  }
  glow(240, 45, 29, "255,64,11", 0.5);
  platform(
    ["#1f1521", "#57404a", "#322937", "#392c35", "#3c2c32", "#352634"],
    36,
    23,
  );
  for (const x of [0, 456])
    for (let y = 62; y < 259; y += 32) metalPlate(x, y, 24, 32);
  for (const x of vents) {
    box(x - 21, 64, 42, 190, "#21141c");
    for (let j = 0; j < 23; j++) {
      const y = 65 + j * 8;
      box(x - 15, y, 30, 3, "#562524");
      box(x - 8, y, 16, 1, "#9b3625");
      box(x - 17, y + 3, 34, 4, "#403039");
      box(x - 16, y + 3, 32, 1, "#68413c");
    }
    for (const k of [-21, 17]) {
      box(x + k, 64, 4, 190, "#674437");
      for (let i = 0; i < 180; i += 15) {
        box(x + k + 1, 68 + i, 2, 3, "#2e1d29");
        box(x + k + 1, 68 + i, 2, 1, "#c9894e");
      }
    }
  }
  for (let y of [64, 242])
    for (let x of [21, 150, 262, 374]) {
      const w = x === 21 ? 85 : x === 374 ? 84 : 68;
      box(x, y, w, 10, "#241a25");
      for (let j = 0; j < w - 10; j += 10)
        facet("#ac6336", [
          [x + j + 2, y + 7],
          [x + j + 6, y + 2],
          [x + j + 11, y + 2],
          [x + j + 7, y + 7],
        ]);
    }
  for (const x of [42, 181, 299, 438]) {
    const y = x < 100 || x > 400 ? 157 : 105;
    cog(x, y, 17, 0, "#50383c", "#674444");
  }
}
function mountain(x, y, w, rock, slope, snow) {
  facet(rock, [
    [x - w, 69],
    [x, y],
    [x + w, 69],
  ]);
  facet(slope, [
    [x, y],
    [x + 5, y + 22],
    [x + w * 0.52, 69],
    [x + w, 69],
  ]);
  if (snow)
    facet(snow, [
      [x, y],
      [x + w * 0.32, y + (69 - y) * 0.32],
      [x + 3, y + 8],
      [x, y + 13],
      [x - 4, y + 9],
      [x - w * 0.39, y + (69 - y) * 0.39],
    ]);
}
function crystal(x, y, h, colors) {
  const w = Math.ceil(h * 0.23);
  c.save();
  c.translate(x, y);
  c.rotate((pick(8) - 4) * 0.09);
  facet(colors[0], [
    [-w, 0],
    [-w + 1, -h * 0.72],
    [0, -h],
    [w, -h * 0.75],
    [w - 1, 0],
  ]);
  facet(colors[1], [
    [0, -h],
    [-w + 1, -h * 0.72],
    [-w + 1, 0],
    [1, 0],
    [1, -h * 0.59],
  ]);
  facet(colors[2], [
    [0, -h],
    [w, -h * 0.75],
    [1, -h * 0.59],
    [-w + 1, -h * 0.72],
  ]);
  path(colors[3], [
    [1, 0],
    [1, -h * 0.59],
    [-w + 1, -h * 0.72],
    [0, -h],
  ]);
  c.restore();
}
function iceLake() {
  band(0, 69, "#0f1944", "#398eae");
  for (let j = 0; j < 2; j++) {
    for (let x = 0; x < 480; x++) {
      const h = Math.floor(
        18 +
          9 * Math.sin(x * 0.034 + j * 3) +
          6 * Math.sin(x * 0.06 + j) +
          pick(4),
      );
      box(x, 0, 1, h, j ? "#45dece15" : "#b16edf25");
      box(x, h, 1, 2, j ? "#76ffd846" : "#f58fff35");
    }
  }
  stars(109, "#d6faff");
  glow(276, 33, 58, "134,255,255", 0.55);
  disc(276, 33, 18, 18, "#70b5db");
  disc(276, 32, 17, 17, "#dafff9");
  for (let i = 0; i < 24; i++)
    mountain(
      pick(480),
      37 + pick(19),
      24 + pick(24),
      "#396397",
      "#4b86af",
      "#83c7de",
    );
  for (let x = 4; x < 504; x += 47)
    mountain(
      x,
      Math.abs(x - 276) < 42 ? 47 + pick(9) : 27 + pick(27),
      35 + pick(19),
      "#172849",
      "#30577c",
      "#b4ecff",
    );
  for (let i = 0; i < 80; i++) {
    const x = pick(480),
      h = 5 + pick(14);
    for (let j = 0; j < 3; j++) {
      const y = 68 - h + j * 4;
      facet("#10233b", [
        [x, y],
        [x + 5, y + h * 0.5],
        [x - 5, y + h * 0.5],
      ]);
    }
  }
  band(66, 194, "#2c587b", "#132844");
  glow(240, 150, 179, "47,197,221", 0.24);
  for (let i = 0; i < 620; i++) {
    const x = pick(480),
      y = 66 + pick(190);
    box(x, y, pick(19) + 1, 1, choose(["#182e5455", "#63a7c336", "#8df3ff27"]));
  }
  for (let j = 0; j < 37; j++) {
    let x = pick(480),
      y = 66 + pick(180);
    for (let i = 0; i < 4; i++) {
      const nx = x + 7 + pick(25),
        ny = y - 11 + pick(23);
      path(
        "#16396190",
        [
          [x, y],
          [nx, ny],
        ],
        2,
      );
      path("#90deff52", [
        [x, y - 1],
        [nx, ny - 1],
      ]);
      x = nx;
      y = ny;
    }
  }
  for (let i = 0; i < 6; i++) {
    c.save();
    c.translate(240, 159);
    c.rotate((i * tau) / 6);
    box(-1, -73, 2, 73, "#a0dffc59");
    for (const d of [-1, 1]) {
      path(
        "#8ad5f359",
        [
          [d * 15, -62],
          [0, -42],
          [d * 12, -22],
        ],
        2,
      );
      path("#95eaff6b", [
        [d * 8, -67],
        [0, -57],
      ]);
    }
    c.restore();
  }
  for (let side of [0, 1]) {
    const x = side ? 480 : 0;
    for (let y = 65; y < 256; y += 10) {
      const w = 10 + pick(14);
      disc(x, y, w + 3, 11, "#326589");
      disc(x, y, w + 1, 9, "#5fa4c3");
      disc(x, y, w, 8, "#a5d9ed");
      disc(x, y - 3, w - 2, 6, "#d9f6ff");
      box(side ? 466 : 7, y - 5, 5, 2, "#ffffff");
    }
  }
  for (const [x, y, h] of [
    [36, 83, 59],
    [78, 74, 26],
    [160, 75, 17],
    [306, 73, 20],
    [406, 74, 31],
    [444, 79, 51],
    [20, 164, 44],
    [460, 194, 51],
    [442, 253, 31],
    [35, 251, 35],
  ]) {
    for (const d of [-1, 0, 1])
      crystal(x + d * 11, y, Math.floor(h * (d ? 0.52 : 1)), [
        "#175286",
        "#348ac0",
        "#8bfaff",
        "#c1faff",
      ]);
    glow(x, y - 12, 28, "70,229,255", 0.45);
  }
}
function airship(x, y, z) {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  disc(0, 0, 17, 7, "#533554");
  disc(-1, -1, 15, 6, "#db8055");
  for (let i = -10; i <= 10; i += 5) box(i, -6, 2, 12, "#875050");
  box(-14, 1, 29, 2, "#ffd792");
  path("#513044", [
    [-8, 5],
    [-3, 12],
    [5, 12],
    [9, 4],
  ]);
  box(-6, 9, 12, 4, "#533147");
  box(14, -5, 7, 9, "#683452");
  c.restore();
}
function clockwork() {
  band(0, 270, "#344469", "#f8a465");
  band(0, 70, "#525587", "#ffc38d");
  glow(340, 36, 128, "255,219,122", 0.68);
  disc(343, 46, 17, 17, "#fff1af");
  for (let i = 0; i < 124; i++) {
    const x = pick(480),
      y = 26 + pick(59);
    disc(
      x,
      y,
      5 + pick(19),
      2 + pick(4),
      choose(["#e19b83", "#f5b28a", "#ffd49d"]),
    );
  }
  for (let i = 0; i < 28; i++) {
    const x = pick(480),
      y = 39 + pick(25);
    box(x, y, 9, 33, "#65455c");
    facet("#463b58", [
      [x - 1, y],
      [x + 4, y - 8],
      [x + 11, y],
    ]);
    box(x + 2, y + 4, 2, 6, "#f8bd79");
  }
  for (let i = 0; i < 115; i++)
    disc(
      pick(480),
      68 + pick(172),
      9 + pick(21),
      3 + pick(6),
      choose(["#e3ad8a", "#d68a6f", "#996175", "#ffd7a3"]),
    );
  for (const x of [24, 100, 380, 456]) {
    box(x - 6, 12, 12, 74, "#3e3045");
    box(x - 5, 12, 3, 74, "#b47449");
    box(x + 3, 12, 1, 74, "#ffd384");
    disc(x, 16, 9, 7, "#754535");
    box(x - 9, 14, 19, 3, "#c0824a");
    path(
      "#4a3941",
      [
        [x - 52, 74],
        [x, 20],
        [x + 52, 74],
      ],
      2,
    );
    for (const y of [31, 53]) {
      box(x - 8, y, 16, 5, "#d18748");
      box(x - 8, y, 16, 1, "#f0be65");
    }
  }
  // Deck suspended between the clouds.
  box(18, 65, 444, 193, "#251e34");
  for (let i = 0; i < 19; i++) {
    const y = 65 + i * 10;
    for (let x = 24; x < 458;) {
      const w = Math.min(458 - x, 42 + pick(70));
      box(x, y, w - 1, 9, choose(["#463241", "#493842", "#483139", "#503940"]));
      box(x + 2, y, w - 5, 1, "#714b47");
      if (w > 12) {
        box(x + 4, y + 4, 2, 2, "#271e2d");
        box(x + w - 5, y + 4, 2, 2, "#ac7154");
        for (let j = 0; j < 8; j++)
          box(x + pick(w - 9), y + 2 + pick(6), 3 + pick(6), 1, "#38283577");
      }
      x += w;
    }
  }
  for (const x of [20, 109, 366, 455]) {
    box(x - 4, 66, 9, 187, "#281f31");
    box(x - 3, 66, 7, 187, "#705044");
    box(x + 1, 66, 2, 187, "#9f6843");
    for (let y = 69; y < 250; y += 16) box(x - 1, y, 2, 2, "#e2a968");
  }
  for (const y of [64, 244]) {
    box(18, y, 444, 10, "#332532");
    for (let i = 0; i < 22; i++) {
      box(20 + 20 * i, y + 1, 19, 7, "#93613a");
      box(20 + 20 * i, y + 1, 19, 2, "#d99352");
      box(28 + 20 * i, y + 3, 3, 3, "#503134");
    }
  }
  disc(240, 159, 79, 79, "#322534");
  disc(240, 159, 73, 73, "#24303b");
  for (const r of [50, 63, 71, 78]) ring(240, 159, r, "#a57348", 1);
  for (let i = 0; i < 60; i++) {
    c.save();
    c.translate(240, 159);
    c.rotate((tau * i) / 60);
    box(-1, -69, 2, i % 5 ? 3 : 9, "#c48c55");
    if (i % 5 === 0)
      facet("#936046", [
        [-3, -54],
        [0, -43],
        [3, -54],
      ]);
    c.restore();
  }
  cog(240, 159, 40, 0, "#4d3e3f", "#7f5845");
  for (const [x, y] of [
    [86, 203],
    [394, 203],
    [240, 99],
  ]) {
    ring(x, y, 31, "#28233a", 7);
    ring(x, y, 34, "#d49046", 1.5);
    ring(x, y, 29, "#cc8942", 1);
  }
}
function solarTemple() {
  band(0, 120, "#140f31", "#e75a64");
  stars(154, "#ffb68b");
  for (let j = 0; j < 8; j++) {
    const x = pick(370),
      y = pick(50);
    path("#fa9ed958", [
      [x, y],
      [x + 77, y - 18],
    ]);
    box(x, y, 2, 1, "#fff3b5");
  }
  for (const x of [0, 78, 171, 293, 380, 472])
    mountain(x, 22 + pick(25), 70, "#281937", "#4b263e");
  for (let i = 0; i < 27; i++) {
    const x = pick(480),
      y = 23 + pick(38);
    if (Math.abs(x - 240) < 54) continue;
    box(x, y, 6, 47, "#1c162f");
    facet("#1c162f", [
      [x, y],
      [x + 3, y - 18],
      [x + 6, y],
    ]);
    box(x + 2, y + 1, 1, 5, "#db4f71");
  }
  glow(240, 38, 79, "255,68,17", 0.91);
  ring(240, 39, 37, "#fa8c5388", 1);
  ring(240, 39, 30, "#ff734d", 2);
  disc(240, 39, 25, 25, "#ff8b65");
  disc(240, 39, 23, 23, "#ffe2aa");
  disc(240, 38, 22, 22, "#1a1026");
  glow(240, 62, 18, "255,173,42", 0.92);
  for (let i = 0; i < 75; i++)
    box(pick(480), 48 + pick(15), pick(39), 1, "#ff88816b");
  // Carved obsidian plates and radial altar.
  box(0, 65, 480, 203, "#120e24");
  for (let y = 66; y < 260; y += 31)
    for (let x = -22; x < 501; x += 48) {
      const dx = x + (y % 2 ? 22 : 0);
      const corners = [
        [5, 0],
        [42, 0],
        [47, 5],
        [47, 23],
        [41, 30],
        [7, 30],
        [0, 23],
        [0, 5],
      ].map(([a, b]) => [dx + a, y + b]);
      facet(choose(["#241b34", "#2b1d37", "#2a1f37", "#231932"]), corners);
      path("#48304b", corners.slice(0, 3));
      for (let j = 0; j < 4; j++)
        box(dx + 9 + pick(26), y + 6 + pick(20), pick(7), 1, "#1e152a");
    }
  for (const x of [0, 457]) {
    box(x, 65, 23, 187, "#100d20");
    for (let j = 0; j < 67; j++)
      box(x + pick(22), 65 + pick(181), 1, 2, "#bf3a5366");
  }
  for (let j = 0; j < 28; j++) {
    let x = pick(480),
      y = 66 + pick(186);
    if (x > 140 && x < 340) continue;
    for (let k = 0; k < 3; k++) {
      const nx = x + pick(26) - 13,
        ny = y + pick(16);
      path(
        "#0c0d1e",
        [
          [x, y],
          [nx, ny],
        ],
        3,
      );
      path(
        "#b54648",
        [
          [x, y],
          [nx, ny],
        ],
        0.7,
      );
      x = nx;
      y = ny;
    }
  }
  disc(240, 158, 89, 89, "#22172c");
  for (const r of [35, 52, 55, 72, 79, 87]) ring(240, 158, r, "#864153");
  for (let i = 0; i < 16; i++) {
    c.save();
    c.translate(240, 158);
    c.rotate((tau * i) / 16);
    facet(i % 2 ? "#492039" : "#773040", [
      [0, -70],
      [7, -54],
      [0, -32],
      [-7, -54],
    ]);
    path("#c16355", [
      [-5, -59],
      [0, -70],
      [5, -59],
    ]);
    box(-2, -85, 4, 4, "#e48158");
    c.restore();
  }
  for (const x of [34, 124, 356, 446]) {
    const h = x === 34 || x === 446 ? 57 : 42;
    box(x - 12, 57, 24, 13, "#231427");
    box(x - 12, 59, 24, 2, "#aa6049");
    crystal(x, 59, h, ["#250f25", "#55223e", "#ce4649", "#ffac6a"]);
    glow(x, 50, 24, "255,32,27", 0.3);
  }
  for (let x of [25, 455])
    for (let y of [120, 209]) {
      box(x - 11, y - 12, 22, 28, "#120e23");
      box(x - 9, y - 10, 18, 24, "#402038");
      box(x - 7, y - 7, 14, 12, "#26172d");
      box(x - 12, y - 13, 24, 3, "#c87344");
      box(x - 12, y + 13, 24, 3, "#9c443d");
    }
}
const painters = [
  buildHall,
  grove,
  cathedral,
  forge,
  iceLake,
  clockwork,
  solarTemple,
];
function setScenery(n) {
  if (landscapes.has(n)) return;
  const target = c;
  const tile = n === 1 ? scene : surface(480, 270);
  c = tile.getContext("2d");
  box(0, 0, 480, 270, "#0d1025");
  randomSeed = 1031 + n;
  painters[n - 1]();
  landscapes.set(n, tile);
  c = target;
}
const dust = [
  "#74eaff99",
  "#b5ffd8cf",
  "#ff7495b0",
  "#ffc761bc",
  "#e1fffa",
  "#ffda9a88",
  "#fd7669",
];
function drawArena(n, t) {
  c.drawImage(landscapes.get(n), 0, 0);
  switch (n) {
    case 1:
      for (const x of pillars) torch(x, 43, t + x);
      for (const x of [12, 468]) for (const y of [100, 195]) torch(x, y, t + y);
      break;
    case 2:
      for (const x of falls)
        for (let j = 0; j < 9; j++)
          box(x - 11 + j * 4, 20 + ((t * 49 + j * 21) % 38), 1, 6, "#affff778");
      for (const [x, y] of [
        [36, 51],
        [176, 54],
        [301, 49],
        [460, 155],
        [15, 217],
      ])
        glow(x, y, 29, "109,255,180", 0.23 + 0.1 * Math.sin(t * 3 + x));
      break;
    case 3:
      for (const x of [47, 128, 185, 299, 356, 437])
        glow(x, 58, 22, "255,132,23", 0.49 + Math.sin(x + t * 6) * 0.1);
      for (const x of [12, 468])
        for (const y of [114, 211]) torch(x, y, t + x + y);
      break;
    case 4:
      for (const x of [54, 184, 296, 426])
        for (let j = 0; j < 8; j++)
          box(x - 11 + j * 3, 27 + ((t * 42 + 16 * j) % 33), 2, 4, "#ffd06d9e");
      for (const x of [127, 352])
        cog(x, 34, 20, t * (x === 127 ? 0.55 : -0.55), "#733b33", "#ed8744");
      break;
    case 5:
      for (let i = 0; i < 14; i++)
        box(
          250 + ((i * 31) % 48) + 3 * Math.sin(i + t * 2),
          71 + i * 5,
          4 + ((i * 9) % 11),
          1,
          "#c9ffff85",
        );
      break;
    case 6:
      for (const x of [19, 460])
        for (const y of [110, 157, 221])
          cog(x, y, 16, (x === 19 ? 1 : -1) * t * 0.57, "#774236", "#edb162");
      for (const x of [169, 313])
        airship(
          x + 8 * Math.sin(t * 0.48 + x),
          38 + 3 * Math.cos(t + x),
          x < 200 ? 1 : 0.7,
        );
      break;
    case 7:
      for (const x of [25, 455])
        for (const y of [110, 199]) torch(x, y, t + x + y);
      for (let i = 0; i < 3; i++)
        ring(
          240,
          39,
          27,
          "#ffcf8c",
          1.4,
          t + (i * tau) / 3,
          t + (i * tau) / 3 + 0.52,
        );
      break;
  }
  for (let i = 0; i < 40; i++) {
    const x = 24 + ((i * 113) % 430),
      y = (t * (n === 5 ? 20 : 8) + i * 67) % 198;
    box(
      x + Math.sin(i + t) * 4,
      n === 5 ? 51 + y : 244 - y,
      1,
      i % 4 ? 1 : 2,
      dust[n - 1],
    );
  }
}
