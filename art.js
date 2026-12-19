const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d", { alpha: false });
// Keep the 480 × 270 world grid, with half-pixel motion on large displays.
const pixelScale = canvas.clientWidth * devicePixelRatio > 640 ? 2 : 1;
canvas.width *= pixelScale;
canvas.height *= pixelScale;
ctx.scale(pixelScale, pixelScale);
ctx.imageSmoothingEnabled = false;
function surface(w, h) {
  const image = document.createElement("canvas");
  image.width = w;
  image.height = h;
  return image;
}
let c = ctx;
const tau = Math.PI * 2;
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
// Reuse the gradient texture even while its opacity flickers.
const lights = new Map();
function glow(x, y, r, rgb, a) {
  const key = r + "-" + rgb;
  let image = lights.get(key);
  if (!image) {
    image = surface(2 * r, 2 * r);
    const g = image.getContext("2d");
    const gradient = g.createRadialGradient(r, r, 0, r, r, r);
    gradient.addColorStop(0, "rgba(" + rgb + ",1)");
    gradient.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 2 * r, 2 * r);
    lights.set(key, image);
  }
  const alpha = c.globalAlpha;
  c.globalAlpha = alpha * a;
  c.drawImage(image, Math.round(x) - r, Math.round(y) - r);
  c.globalAlpha = alpha;
}
function ring(x, y, r, color, width = 1, start = 0, end = tau) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, start, end);
  c.stroke();
}
const palette = {
  k: "#0a091a",
  w: "#fff9ed",
  s: "#b4cfeb",
  b: "#637ea4",
  d: "#343757",
  t: "#48e3fa",
  u: "#128ab9",
  v: "#7a35bc",
  p: "#bc63fc",
  l: "#ebacff",
  r: "#fe4865",
  m: "#ac214c",
  g: "#ffb733",
  y: "#fff69a",
  o: "#c56227",
};
// One tiny bitmap per pose. Only the first draw interprets the palette.
const bitmaps = new WeakMap();
function bitmap(rows) {
  let image = bitmaps.get(rows);
  if (!image) {
    image = surface(rows[0].length, rows.length);
    const g = image.getContext("2d");
    rows.forEach((row, y) =>
      [...row].forEach((key, x) => {
        if (palette[key]) {
          g.fillStyle = palette[key];
          g.fillRect(x, y, 1, 1);
        }
      }),
    );
    bitmaps.set(rows, image);
  }
  return image;
}
function sprite(rows, x, y, z = 1, flip = false) {
  const image = bitmap(rows);
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(x, y);
  c.scale(flip ? -z : z, z);
  c.drawImage(image, -Math.floor(image.width / 2), -image.height);
  c.restore();
}
const knight = [
  ".....kkkkkkk....",
  "....ktttttttk...",
  "...ktwwttuuutk..",
  "..ktukkttukkkk..",
  "..kuk..ktuk.....",
  "..kk.kkkkkkkk...",
  "....ksswwwwwsk..",
  "...kbswwwwwwssk.",
  "...kbswwwsssssk.",
  "...kbbsskkkkkkk.",
  "...kbbskkttkktk.",
  "...kdbskkttkktk.",
  "...kdbbskkkkkk..",
  "kk..kkbbssbsk...",
  "ktkkutttttttk...",
  ".kttukuuuuukk...",
  "..kkkbsssgsbsk..",
  "...kswbbsbkbwk..",
  "...kbbkggoook...",
  "....kkbdddbbk...",
  "....ksbkkkkbsk..",
  "....kkk...kkkk..",
];
const blade = [
  "...k...",
  "..kwk..",
  "..kwtk.",
  "..kwtk.",
  "..kwtk.",
  "..kwtk.",
  "..kwtk.",
  "..kwtk.",
  "..kwtk.",
  "..kstk.",
  "k.ksbk.",
  "kgkgkgk",
  ".kgygk.",
  "..kok..",
  "..kok..",
  "..kgk..",
];
const slime = [
  "....kkkkkk....",
  "..kkllllppkk..",
  ".kpllpppppppk.",
  ".klppppppppvk.",
  "klppkkkkpppvvk",
  "kppkkrykrkkvvk",
  "kppkkrrkrkkvvk",
  "kvppkkkkkkvvdk",
  "kdvvvvvvvvvddk",
  ".kddvvddvvddk.",
  "..kkkkkkkkkk..",
];
const bat = [
  "k.................k",
  "kk...k.......k...kk",
  "kvkk.kpk...kpk.kkvk",
  "kvppkkppkkkppkkppvk",
  "kvlppkvvvvvvvkpplvk",
  ".kvvvkkkkkkkkkvvvk.",
  ".kvkvkkyykyykkvkvk.",
  "..k.kkkrrkrrkkk.k..",
  "......kvwwwvk......",
  ".......kvdvk.......",
  "........kkk........",
];
const skull = [
  "..kkkkkk..",
  ".kswwwwwk.",
  "kswwwwwwwk",
  "kswwwwwwwk",
  "kbkkkskkkk",
  "kbkrkskrkk",
  ".kssbkssk.",
  "..kbsssk..",
  "..kkkskk..",
];
function hudIcon(id, rows) {
  c = document.getElementById(id).getContext("2d");
  sprite(rows, 6, 12);
  c = ctx;
}
hudIcon("heart", [
  "..kkk...kkk..",
  ".krrrk.krrrk.",
  "krwwrrkrrrrrk",
  "krwrrrrrrrrrk",
  "krrrrrrrrrrmk",
  "krrrrrrrrrrmk",
  ".krrrrrrrrmk.",
  "..kmrrrrrmk..",
  "...kmrrrmk...",
  "....kmrmk....",
  ".....kmk.....",
  "......k......",
]);
hudIcon("coin", [
  "...kkkkk....",
  "..kyyyyyk...",
  ".kyggggggk..",
  "kyggooyggok.",
  "kygogygggok.",
  "kygogygggok.",
  "kygogygggok.",
  "kygogygggok.",
  "kogggggggok.",
  ".kogggggok..",
  "..koooook...",
  "...kkkkk....",
]);
const scene = document.createElement("canvas");
scene.width = 480;
scene.height = 270;
const pillars = [42, 151, 329, 438];
function buildRoom(level) {
  let seed = 987 + level;
  function rand(n) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed / 2147483647) * n);
  }
  c = scene.getContext("2d");
  box(0, 0, 480, 270, "#101225");
  for (let j = 0; j < 14; j++)
    for (let x = (j % 2) * -16; x < 480; x += 32) {
      let y = 53 + j * 16;
      box(
        x,
        y,
        31,
        15,
        ["#282d44", "#262b42", "#232940", "#282e47", "#242a41"][rand(5)],
      );
      box(x + 1, y, 29, 1, "#333950");
      box(x, y + 1, 1, 13, "#30374f");
      for (let i = 0; i < 6; i++)
        box(
          x + rand(26),
          y + rand(14),
          rand(5),
          1,
          rand(2) ? "#20253a" : "#30354e",
        );
      if (!rand(5))
        for (let i = 0; i < 6; i++)
          box(x + 8 + i * 2, y + (Math.floor(i * 1.5) % 6), 3, 1, "#141b30");
    }
  glow(240, 153, 122, "57,155,189", 0.18);
  for (let r of [48, 51, 63, 65]) ring(240, 153, r, "#42718a", 1.3);
  for (let i = 0; i < 32; i++) {
    c.save();
    c.translate(240, 153);
    c.rotate((i * tau) / 32);
    const color = i % 4 ? "#477994" : "#69bbce";
    box(-2, 54, 1, 6, color);
    box(1, 54, 1, 6, color);
    box(-1, 55 + (i % 4), 2, 1, color);
    if (i % 4 === 0) {
      box(-2, 64, 4, 5, color);
      box(-1, 69, 2, 3, color);
    }
    c.restore();
  }
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(240, 153);
    c.rotate((i * tau) / 4);
    c.beginPath();
    c.moveTo(-13, 12);
    c.lineTo(0, 45);
    c.lineTo(13, 12);
    c.strokeStyle = "#38657e";
    c.stroke();
    c.restore();
  }
  function brick(x, y, w, h) {
    box(
      x,
      y,
      w - 1,
      h - 1,
      ["#303551", "#272e48", "#343855", "#242b46"][rand(4)],
    );
    box(x, y, w - 2, 1, "#505674");
    box(x + 1, y + h - 3, w - 3, 2, "#191e35");
    box(x + 1, y + 2, 2, 3, "#404863");
  }
  box(0, 0, 480, 63, "#0c0e20");
  for (let j = 0; j < 6; j++)
    for (let x = (-j % 2) * 12; x < 480; x += 24) brick(x, j * 10, 24, 10);
  for (let x = 0; x < 480; x += 32) {
    brick(x, 58, 32, 6);
    brick(x, 254, 32, 13);
  }
  for (let x of [0, 459]) for (let y = 0; y < 270; y += 16) brick(x, y, 21, 16);
  for (let x of [92, 388]) {
    box(x - 15, 17, 30, 3, "#a77749");
    for (let i = -11; i <= 11; i++) {
      box(
        x + i,
        20,
        1,
        35 - Math.abs(i),
        Math.abs(i) === 10 ? "#53b2bd" : level === 2 ? "#593791" : "#116180",
      );
      box(x + i, 20, 1, 3, "#10193177");
    }
    for (let i = -5; i <= 5; i++)
      box(x + i, 33 + Math.abs(i), 1, 12 - Math.abs(i) * 2, "#69d7df");
    box(x - 1, 36, 3, 6, "#204767");
  }
  for (let x of pillars) {
    box(x - 11, 14, 22, 54, "#0c1020");
    for (let y = 16; y < 60; y += 11) brick(x - 8, y, 17, 11);
    brick(x - 11, 12, 23, 8);
    brick(x - 11, 57, 23, 7);
    brick(x - 13, 63, 27, 6);
  }
  for (let x of [12, 468])
    for (let y of [97, 192]) {
      brick(x - 14, y, 29, 20);
      brick(x - 16, y + 18, 33, 8);
    }
  for (let x of [174, 306])
    for (let i = 0; i < 10; i++) {
      box(x - (i % 2), i * 4, 3 + (i % 2), 5, "#090e20");
      box(x, i * 4, 1, 3, "#474968");
    }
  box(219, 41, 43, 23, "#090919");
  c.fillStyle = "#090919";
  c.beginPath();
  c.arc(240, 43, 21, 0, tau);
  c.fill();
  for (let i = -4; i <= 4; i++) {
    c.save();
    c.translate(240, 44);
    c.rotate(i * 0.38);
    brick(-5, -27, 11, 9);
    c.restore();
  }
  for (let x of [213, 259]) for (let y = 46; y < 64; y += 9) brick(x, y, 10, 9);
  for (let x = 224; x < 260; x += 6) {
    box(x, 34, 3, 29, "#222338");
    box(x, 34, 1, 29, "#515577");
  }
  box(221, 47, 38, 3, "#41415a");
  sprite(
    [
      "..kkk..",
      ".kgkgk.",
      ".kgkgk.",
      "kgggggk",
      "kgykygk",
      "kogkgok",
      ".kkkkk.",
    ],
    240,
    57,
    2,
  );
  for (let i = 0; i < 95; i++) {
    let x = 24 + rand(432),
      y = 68 + rand(185);
    if (x > 65 && x < 415 && y > 83 && y < 233) continue;
    let w = 2 + rand(6);
    box(x, y, w, 3, "#101525");
    box(x, y - 1, w - 1, 2, "#43455a");
  }
  for (let [x, y] of [
    [57, 222],
    [404, 83],
    [194, 243],
    [33, 128],
  ]) {
    box(x - 10, y - 1, 17, 2, "#696578");
    sprite(skull, x, y);
  }
  for (let [x, y] of [
    [56, 91],
    [72, 97],
    [423, 224],
    [405, 228],
    [43, 204],
    [434, 100],
  ]) {
    box(x - 9, y - 17, 19, 19, "#0e1020");
    box(x - 8, y - 16, 16, 16, "#542e2b");
    for (let i = 0; i < 16; i += 4) box(x - 7 + i, y - 15, 2, 14, "#764131");
    for (let i = 0; i < 14; i++) box(x - 7 + i, y - 2 - i, 2, 2, "#995936");
    for (let i of [-16, -3]) {
      box(x - 8, y + i, 16, 3, "#955532");
      box(x - 8, y + i, 16, 1, "#c18148");
    }
  }
  c = ctx;
}
// Animate flames at 18 fps independently of character motion.
const flames = [];
function torch(x, y, t) {
  const frame = Math.floor(t * 18) % 36;
  if (!flames[frame]) {
    const target = c;
    const image = surface(100, 100);
    c = image.getContext("2d");
    paintFlame(50, 50, frame / 18);
    c = target;
    flames[frame] = image;
  }
  c.drawImage(flames[frame], x - 50, y - 50);
}
function paintFlame(x, y, t) {
  box(x - 3, y, 6, 12, "#131220");
  box(x - 1, y, 2, 10, "#9d5939");
  box(x - 5, y, 10, 4, "#121525");
  glow(x, y, 50, "255,110,32", 0.42 + 0.05 * Math.sin(t * 9));
  for (let i = 0; i < 5; i++) {
    let h =
      6 + Math.round(6 * Math.sin(t * 12 + i * 8) ** 2) + (i === 2 ? 5 : 0);
    box(x - 5 + i * 2, y - h, 2, h, "#fc5423");
    box(x - 5 + i * 2, y - h + 4, 2, h - 4, "#ffaf1f");
    box(x - 6 + i * 3, y - ((t * 17 + i * 5) % 24), 1, 2, "#ffb534");
  }
  box(x - 3, y - 5, 6, 5, "#fff898");
  box(x - 1, y - 8, 2, 5, "#fffdec");
  glow(x, y - 5, 19, "255,146,14", 0.35);
}
