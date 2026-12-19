// Small handmade pixel plates are animated at their joints, independent of
// hitboxes. Keep each plate at a stable identity for the bitmap cache.
Object.assign(palette, {
  a: "#a7fff5",
  n: "#1b2352",
  f: "#136555",
  e: "#26bc88",
  h: "#adf271",
  i: "#4574dc",
  c: "#ff6a36",
  z: "#d62f39",
  x: "#821e3a",
  q: "#552238",
  j: "#ffe2b3",
});
const capHead = [
  ".......kkk.......",
  ".....kkhhhkk.....",
  "...kkhhwwhhhk....",
  "..khhhehhheeekk..",
  ".kheeheeeeehheek.",
  ".kewweeeeehwwhek.",
  "kehheeeffeehheefk",
  "keeeefffffefeeefk",
  "kffffhhhhhhfffffk",
  ".kkhhyyhyyhhhkk..",
  "...kkkkkkkkkk....",
];
const sprout = [
  "..kkkkkkk..",
  "..kjyyjjk..",
  ".kjkkkkkjk.",
  ".kkhhehhkk.",
  ".kkhhehhkk.",
  ".kojkkkjok.",
  "..kojjjok..",
  ".kfeedefek.",
  "kfffeeefffk",
  ".kkk...kkk.",
];
const frogBody = [
  "..kkk.....kkk..",
  ".kehhk...khhek.",
  ".khwykkkkhywhk.",
  ".kykkyhhhykkyk.",
  ".khkyheeeykyhk.",
  "kkheeeeeeeefekk",
  "keefkkkkkkkfeek",
  "kefejyyyyyjefek",
  ".kfeejjjjjeefk.",
  "..kkffffffekk..",
  "....kkkkkkk....",
];
const leg = ["..kkk..", ".kheek.", "kfefk..", ".kkfgkk", "..kkekk"];
const rhino = [
  "....kkk...k..k....",
  "...ksbk..kskksk...",
  "..ksdbkkkkbkbdbk..",
  ".kbbdggggggggggk..",
  "kbsdokbdddsbbdook.",
  "kbdbokssbbssbddokk",
  "kdddkbgbkkkbgkkkdk",
  ".kbdobgkrykrkggbdk",
  ".kddkobkkkkkkogbok",
  "..kkdkkobrbbboggk.",
  "....kkkgggggggkk..",
  "......kkkkkkkk....",
];
const horn = [
  ".....k",
  "....kw",
  "...kww",
  "..kwws",
  ".kwsbk",
  "kssbk.",
  "kbkk..",
  "kk....",
];
const brazier = [
  "......g......",
  ".....ggy.....",
  "...ggyyg..g..",
  "..gywwyggyg..",
  "..gywwwyyyg..",
  "kgwwyyyyywygk",
  "kgkyygggggkgk",
  "kokkkkkkkkkok",
  "kogykkmkkygok",
  ".kgkkyrykkgk.",
  ".kookkykkook.",
  "..koggoggok..",
  "...kkogokk...",
  ".....kkk.....",
];
const coreBase = [
  "......kkk......",
  "...kkkoookkk...",
  "..koggoyoggok..",
  ".kogkdgggdkgok.",
  ".kgdkbkkkbkdgk.",
  "kogdkdkokdkdgok",
  "kgygdgggggdgygk",
  "kookkkkkkkkkook",
  "kkkk.......kkkk",
];
const coreGem = [
  "....kyk....",
  "...kywyk...",
  "..kywyygk..",
  ".kywygggok.",
  "kywyggggook",
  "kyygggggoqk",
  ".kggggooqk.",
  "..kgggoqk..",
  "...kgoqk...",
  "....kok....",
  ".....k.....",
];
const bee = [
  ".....kkk.....",
  "..kkkgygkkk..",
  ".kyyggggggyk.",
  "kyggkkkkkggyk",
  "kggkktwtkkggk",
  "kogkktatkkgok",
  ".kokkkkkkkok.",
  "..kyyyyyyyk..",
  "...kbbbdkk...",
  "....kgok.....",
  ".....kk......",
];
const beeWing = ["..kkkkkk", ".kawwwwk", "kaaaatkk", "ktttkk..", "kkkk...."];
const frostWing = [
  "..............kk",
  "..........kkkkak",
  ".......kkkaaatuk",
  "....kkkaawwttuk.",
  "..kkaataaattuk..",
  ".katttaatiituk..",
  "kattutiauiuiuk..",
  "katuuiatniiuuk..",
  "ktuituankkiuk...",
  "kuuiianklpkuk...",
  ".kiianklwpkuk...",
  ".kiuknklvkiuk...",
  ".kkkiknnkiiuk...",
  "..kutikiiituk...",
  "..katutiuutk....",
  "...kuatutuk.....",
  "....kttitk......",
  "...ktiiuk.......",
  "...kniuk........",
  "..kuiuk.........",
  "..ktuk..........",
  ".kauk...........",
  ".kkk............",
];
const mirrorWing = frostWing.map((line) =>
  line
    .replaceAll("a", "i")
    .replaceAll("t", "u")
    .replaceAll("w", "s")
    .replaceAll("l", "t")
    .replaceAll("p", "t"),
);
const mothBody = [
  ".k.........k.",
  ".ktk.....ktk.",
  "..ktkkkkktk..",
  "...kswwwsk...",
  "..kswwwwwsk..",
  "..kanukknak..",
  "..knktnktnk..",
  "..knktnktnk..",
  "...kbwwwbk...",
  "..ksawwwask..",
  ".ktknpppnktk.",
  ".kkknwtwnkkk.",
  "....ktttk....",
  "....ksask....",
  ".....ktk.....",
  ".....kkk.....",
];
const dragonWing = [
  "..........kkk......",
  "........kkjjk......",
  "......kkzckk.......",
  "....kkzcxqkkkk.....",
  "...kzczqqzzzzxkk...",
  "..kzxxkkxxxxzzczk..",
  ".kzxkkxxkkxxxzzczk.",
  ".kxkczqccxkkxxzzzk.",
  "kzkzcqzccczckqxxzzk",
  "kxkxqzccccczcxkqxzk",
  "kxkqzcczzcccxcckqzk",
  "kkqzcczxzzzcxzckqxk",
  "kqzcczxqxxzcxzzkqkk",
  "kqzczxqkkqxzxqxkk.k",
  "kqxzxqk..kkxqkk...k",
  ".kxqkk....kkk......",
  ".kqk...............",
  "..k................",
];
const dragonChest = [
  ".....kkkkkkk.....",
  "...kkzxxqxxzkk...",
  "..kzcxyyyyyxczk..",
  ".kcxqgggggggqxck.",
  "kzxqkgjjjjjgkqxzk",
  "kxxkkoggogggkkxxk",
  "kzqkxoyyyyyoqkqzk",
  ".kkqkogggggokqkk.",
  "..kzxkoyyyokxzk..",
  ".kzxqkgggggkqxzk.",
  ".kxqkkxoooxkkqxk.",
  "kqswsdkkkkkdswsqk",
  "kkk.kk.....kk.kkk",
];
const dragonHead = [
  ".kk.............kk.",
  ".kjk...........kjk.",
  ".kyjk.........kjyk.",
  ".kgyjkk.kkk.kkjygk.",
  "..kggykkzczkkyggk..",
  "k..koxzccccczzokk.k",
  "kkkkzcczyyyzccczzkk",
  ".kzxzcxzgggzxczxzk.",
  "..kzzqqxxxxxqqzzk..",
  "..kxxkykxxxkykxxk..",
  ".kzxqkyykkkyykqxzk.",
  ".kxqkxxxxzxxxxkqxk.",
  "..kkzzqzzzzzqzzkk..",
  "...kzxkxzzzxkxzk...",
  "...kqxzzccczzxqk...",
  "....kjkkkkkkkjk....",
  "....kkjzyyyzjkk....",
  ".....kkqqqqqkk.....",
  ".......kkkkk.......",
];
function leapHeight(f) {
  return f.action ? Math.sin(f.action.progress * Math.PI) * 30 : 0;
}
function drawCreature(f, recoil) {
  const t = f.motion,
    bob = Math.sin(t * 4);
  const warm = f.timer < 0.5 && !f.action;
  const facing = f.face > 0 ? 1 : -1;
  const beat = f.action ? Math.sin(f.action.progress * Math.PI) : 0;
  switch (f.kind) {
    case "cap":
      c.scale(1 + recoil * 0.12, 1 - recoil * 0.17);
      sprite(sprout, 0, 0, 2);
      sprite(capHead, bob, -13 + Math.sin(t * 3) * (warm ? 2 : 1), 2);
      if (warm) glow(0, -25, 19, "177,255,64", 0.6);
      break;
    case "frog":
      c.translate(0, -leapHeight(f));
      c.scale(1, f.action?.delay > 0 ? 0.72 : 1 + beat * 0.18);
      for (const side of [-1, 1])
        sprite(leg, side * (12 + beat * 4), -2 + beat * 5, 2, side === 1);
      sprite(frogBody, 0, -1 + bob, 2);
      break;
    case "boar":
      c.scale(facing, 1);
      for (const side of [-1, 1]) {
        const kick = Math.sin(t * (beat ? 36 : 9)) * 2;
        sprite(foot, side * (10 + kick), -1 - Math.max(0, kick * side), 2);
      }
      c.rotate(f.action?.delay > 0 ? 0.13 : 0);
      sprite(rhino, 0, -4 + bob + recoil * 3, 2);
      sprite(horn, 21, -6 + bob, 2);
      if (f.action) glow(11, -11, 21, "255,85,23", 0.5);
      break;
    case "ember":
      c.translate(0, -6 + bob * 2);
      glow(0, -16, 27, "255,90,15", 0.45);
      sprite(brazier, 0, 0, 2);
      for (let i = 0; i < 5; i++)
        box(
          Math.sin(t * 5 + i * 7) * 8,
          -24 - ((t * 18 + i * 3) % 12),
          2,
          3,
          "#ffc043",
        );
      break;
    case "drone":
      c.translate(0, -6 + Math.sin(t * 7) * 3);
      for (let d of [-1, 1]) {
        c.save();
        c.scale(d, 1);
        c.translate(-9, -14);
        c.rotate(Math.sin(t * 29) * 0.46);
        sprite(beeWing, -6, 2, 2);
        c.restore();
      }
      sprite(bee, 0, 0, 2);
      break;
    case "core":
      sprite(coreBase, 0, 2, 2);
      glow(0, -21, 29, "255,165,31", 0.44);
      sprite(coreGem, 0, -11 + bob * 2, 2);
      for (const d of [-1, 1])
        ring(0, -20, 15, "#ffe586", 1, t + d * 1.57, t + d * 1.57 + 1.8);
      break;
    case "mirage":
    case "moth": {
      const real = f.boss;
      const wingBeat = Math.sin(t * 7);
      c.translate(0, -4 + bob * 2 + recoil * 3);
      if (!real) c.scale(0.7, 0.7);
      glow(0, -14, 48, "63,214,255", real ? 0.46 : 0.28);
      for (const d of [-1, 1]) {
        c.save();
        c.scale(d, 1);
        c.translate(6, -13);
        c.rotate(wingBeat * 0.16);
        c.scale(0.86 + 0.16 * wingBeat, 1);
        sprite(real ? frostWing : mirrorWing, 16, 26, 2);
        c.restore();
      }
      sprite(mothBody, 0, 1, 2);
      if (real) {
        glow(0, -33, 15, "255,181,43", 0.5);
        sprite(crown, 0, -26, 2);
      }
      break;
    }
    case "dragon": {
      const rage = f.hp <= f.max / 2;
      const flap = Math.sin(t * (beat ? 10 : 5));
      c.translate(0, -3 + flap * 2 + recoil * 3 - 6 * beat);
      glow(0, -18, 56, "255,49,25", rage ? 0.6 : 0.34);
      for (let side of [1, -1]) {
        c.save();
        c.scale(side, 1);
        c.translate(11, -14);
        c.rotate(0.12 + flap * 0.26);
        c.scale(1, 1 + flap * 0.1);
        sprite(dragonWing, 18, 12, 2);
        c.restore();
      }
      sprite(dragonChest, 0, 2, 2);
      c.translate(facing * 3, -13 + Math.sin(t * 3) * 2);
      sprite(dragonHead, 0, 0, 2);
      if (warm || rage) glow(0, -5, 19, "255,82,15", 0.55);
      break;
    }
  }
}

// Forecast and damage use the same ends and radii. Warnings are dashed,
// live attacks have continuous edges and a bright core.
function lane(a, b, r, color, progress, active) {
  const length = distance(a, b);
  c.save();
  c.translate(a.x, a.y);
  c.rotate(aimAt(a, b));
  c.fillStyle = color;
  c.globalAlpha = active ? 0.48 : 0.12 + progress * 0.16;
  c.fillRect(0, -r, length, 2 * r);
  c.strokeStyle = color;
  c.lineWidth = active ? 2 : 1;
  c.globalAlpha = 1;
  if (!active) c.setLineDash([4, 3]);
  for (const y of [-r, r])
    path(
      color,
      [
        [0, y],
        [length, y],
      ],
      active ? 2 : 1,
    );
  c.setLineDash([]);
  if (!active) {
    box(0, -1, Math.floor(length * progress), 2, color);
    for (let x = 11; x < length - 2; x += 22)
      path(
        "#ffcd9c",
        [
          [x - 4, -4],
          [x, 0],
          [x - 4, 4],
        ],
        1,
      );
  } else {
    path(
      "#fff5bb",
      [
        [0, 0],
        [length, 0],
      ],
      3,
    );
    for (let j = 0; j < 18; j++) {
      const x = (time * 115 + j * 29) % length;
      const y = Math.sin(j * 8 + time * 14) * r * 0.74;
      box(x, y, 6, 2, "#ffdd65");
    }
  }
  c.restore();
}
function targetRing(p, r, progress, color) {
  c.save();
  c.globalAlpha = 0.19;
  c.fillStyle = color;
  c.beginPath();
  c.arc(p.x, p.y, r, 0, tau);
  c.fill();
  c.globalAlpha = 1;
  c.setLineDash([4, 3]);
  ring(p.x, p.y, r, color, 1.5);
  c.setLineDash([]);
  ring(p.x, p.y, r * progress, color, 2);
  box(p.x - 4, p.y, 9, 1, "#fffbe0");
  box(p.x, p.y - 4, 1, 9, "#fffbe0");
  c.restore();
}
function drawFields() {
  c.save();
  c.beginPath();
  c.rect(20, 64, 440, 188);
  c.clip();
  if (stage.breakTime > 0) {
    const incoming = stage.info.waves[stage.wave + 1];
    for (const [, x, y] of incoming)
      targetRing({ x, y }, 17, 1 - stage.breakTime / 1.65, "#ffd177");
  }
  for (const h of stage.hazards) {
    const { type, x, y, radius: r } = h;
    const progress = 1 - Math.max(h.delay, 0) / h.warning;
    if (h.end) {
      const color =
        type === "arc" ? "#ffde4f" : type === "vent" ? "#ff832f" : "#ff4452";
      lane(h, h.end, r, color, progress, h.delay <= 0);
      if (h.delay <= 0 && type === "arc") {
        const points = [[x, y]];
        for (let k = 1; k < 16; k++)
          points.push([
            x + ((h.end.x - x) * k) / 16 + 6 * Math.cos(k * 7 + time * 45),
            y + ((h.end.y - y) * k) / 16 + 6 * Math.sin(k * 11 + time * 45),
          ]);
        points.push([h.end.x, h.end.y]);
        path("#fff", points, 2);
      }
      if (type === "vent" && h.delay <= 0) drawFurnace(h);
      if (type === "breath" && h.delay <= 0) drawFireJet(h);
    } else if (type === "wave") {
      if (h.delay > 0)
        for (let i = 0; i < 3; i++)
          ring(x, y, 12 + (1 - progress) * (32 + 8 * i), "#ff996e", 1);
      else {
        const radius = waveRadius(h);
        ring(x, y, radius, "#ff353e96", 16);
        ring(x, y, radius, "#ffe573", 2);
        ring(x, y, radius + 7, "#ff9331", 2);
      }
    } else if (h.delay > 0) {
      targetRing(h, r, progress, type === "spore" ? "#c7f536" : "#ff646a");
      if (type === "spore") {
        const u = h.owner.x + (x - h.owner.x) * progress;
        const v =
          h.owner.y +
          (y - h.owner.y) * progress -
          45 * Math.sin(progress * Math.PI);
        glow(u, v, 13, "140,255,20", 0.78);
        box(u - 3, v - 3, 7, 7, "#64bf35");
        box(u - 2, v - 2, 4, 4, "#e4ff7e");
      }
      if (type === "meteor" && progress > 0.55) {
        const u = x + (1 - progress) * 150;
        const v = y - (1 - progress) * 300;
        path(
          "#ff84269c",
          [
            [u + 14, v - 29],
            [u, v],
          ],
          6,
        );
        glow(u, v, 25, "255,85,18", 0.9);
        disc(u, v, 7, 7, "#ff8527");
        disc(u, v, 4, 4, "#fff39b");
      }
    } else if (type === "spore") {
      glow(x, y, 36, "117,224,16", 0.77);
      ring(x, y, r, "#c8f646", 1.5);
      for (let i = 0; i < 16; i++) {
        const a = time * 0.4 + i * 1.1;
        const xx = x + Math.cos(a) * (10 + i),
          yy = y + Math.sin(a) * (10 + i);
        ring(xx, yy, 1 + ((time * 3 + i) % 3), "#ddfb70ac");
      }
    } else {
      const ice = type === "ice";
      const color = ice ? "#91ecff" : type === "pulse" ? "#ffce4b" : "#ff5739";
      glow(x, y, r, ice ? "90,218,255" : "255,96,7", 0.78);
      ring(x, y, r, color, 2);
      const t = h.life / h.duration;
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10;
        const xx = x + Math.cos(a) * r * 0.73,
          yy = y + Math.sin(a) * r * 0.73;
        if (ice) {
          facet(color, [
            [xx - 4, yy],
            [xx, yy - 22 * t],
            [xx + 5, yy],
          ]);
          facet("#e4ffff", [
            [xx - 3, yy],
            [xx, yy - 22 * t],
            [xx, yy - 3],
          ]);
        } else if (type === "meteor")
          sprite(cinders[(i + Math.floor(time * 12)) % 3], xx, yy, 2);
        else box(xx - 2, yy - 2, 4, 4, color);
      }
    }
  }
  for (const f of foes) {
    const a = f.action;
    if (!a) continue;
    const progress = 1 - Math.max(a.delay, 0) / a.warning;
    if (f.kind === "frog") targetRing(a.end, 30, progress, "#ff7850");
    else if (f.kind === "boar")
      lane(f, a.end, 19, "#ff5946", progress, a.delay <= 0);
    else ring(a.end.x, a.end.y, 20 - progress * 5, "#cfe9ffa8");
  }
  c.restore();
}

// Give attacks a silhouette as well as a color. All glows use fixed sizes
// and a small set of colors so the cache cannot grow over a long run.
const cinders = [
  [
    "....c...",
    "...cc...",
    "...gc.c.",
    ".c.yg.g.",
    ".cgygygc",
    "cgwywygc",
    "cgyyyygc",
    "zgggggcz",
    "xzcczczx",
  ],
  [
    "..c.....",
    "..gg..c.",
    "..yg..c.",
    "c.ygg.gc",
    "cggyyggc",
    "cgywgygc",
    "cgyyyygc",
    "zgggggcz",
    "xzcczczx",
  ],
  [
    ".....c..",
    ".c..gg..",
    ".gc.yy..",
    ".gggygc.",
    "cgygyygc",
    "cgywwygc",
    "cgyyyygc",
    "zgggggcz",
    "xzcczczx",
  ],
];
function drawShot(s) {
  const { x, y, color, kind, vx, vy } = s;
  if (kind === "moth" || kind === "mirage") {
    glow(x, y, 14, kind === "moth" ? "34,200,255" : "178,105,255", 0.88);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(vy, vx));
    facet("#152646", [
      [-8, 0],
      [0, -5],
      [7, 0],
      [0, 5],
    ]);
    facet(color, [
      [-7, 0],
      [0, -4],
      [6, 0],
      [0, 4],
    ]);
    facet("#fff", [
      [-2, 0],
      [0, -2],
      [5, 0],
      [0, 2],
    ]);
    c.restore();
  } else if (kind === "ember" || kind === "dragon") {
    glow(x, y, 16, "255,80,18", 0.82);
    box(x - vx * 0.11 - 1, y - vy * 0.11 - 1, 3, 3, "#ffb04c");
    box(x - vx * 0.065 - 2, y - vy * 0.065 - 2, 5, 5, color);
    box(x - 4, y - 4, 8, 8, "#ff602b");
    box(x - 3, y - 3, 6, 6, "#ffe049");
    box(x - 2, y - 2, 4, 4, "#fffad9");
  } else if (kind === "core" || kind === "drone") {
    glow(x, y, 14, "255,163,46", 0.92);
    box(x - 3, y - 5, 6, 10, "#db4e2a");
    box(x - 5, y - 3, 10, 6, color);
    box(x - 2, y - 4, 4, 8, "#fffcc2");
    box(x - 4, y - 1, 8, 2, "#fffcc2");
  } else {
    glow(x, y, 14, "255,48,89", 0.8);
    box(x - 4, y - 4, 8, 8, color);
    box(x - 2, y - 2, 4, 4, "#fff58f");
  }
}
function drawFireJet(h) {
  c.save();
  c.translate(h.x, h.y);
  c.rotate(aimAt(h, h.end));
  const t = stage.clock;
  for (let j = 0; j < 26; j++) {
    const x = (t * 240 + j * 19) % 490;
    const edge = 6 + 10 * Math.sin(x * 0.12 + t * 11) ** 2;
    for (const side of [-1, 1]) {
      facet("#ff6c20b0", [
        [x - 12, 2 * side],
        [x + 13, edge * side],
        [x + 3, 1 * side],
      ]);
    }
  }
  box(0, -1, 490, 3, "#fffaa9");
  c.restore();
}

// Prepaint a short loop for the full column instead of issuing a separate
// rotated sprite draw for every flame in both lanes on every frame.
const furnaceFrames = [];
function drawFurnace(h) {
  const index = (Math.floor(time * 18) + Math.floor(h.x / 36)) % 12;
  let frame = furnaceFrames[index];
  if (!frame) {
    frame = surface(40, 188);
    const g = frame.getContext("2d");
    g.imageSmoothingEnabled = false;
    for (let row = 0; row < 12; row++) {
      const y = row * 16;
      for (let col = 0; col < 2; col++) {
        const angle = ((index + col * 3) * tau) / 12 + row * 1.6;
        const x = 3 + col * 17 + Math.round(2 * Math.sin(angle));
        const height = 17 + Math.round(5 * Math.cos(angle));
        g.drawImage(
          bitmap(cinders[(row + index + col) % 3]),
          x,
          y + 14 - height,
          16,
          height,
        );
      }
    }
    furnaceFrames[index] = frame;
  }
  c.drawImage(frame, h.x - 20, 64);
}
