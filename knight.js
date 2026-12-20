// Jointed plate, greaves, cloak and weapon. Both the small campaign sprite
// and the larger duellists use the same pose, proportions and attack arc.
function paintKnight(g, h, t, gear = null, bannerColor = null) {
  const weapon = gear?.[0].worn ?? h.uniform?.weapon;
  const armor = gear?.[1].worn ?? h.uniform?.armor;
  const shoes = gear?.[2].worn;
  const face = h.swing > 0.08 ? h.attackFace : h.face;
  const dash = Math.max(0, h.dash / 0.16),
    stride = Math.sin(h.stride) * h.run;
  const steel = armor ? ["#80939d", "#876665", "#74668c"][armor.variant] : "#6b7983";
  const edge = bannerColor ?? (armor ? rarities[armor.quality].color : "#f2c789");
  const cloak = bannerColor ?? (armor ? ["#305f89", "#972e33", "#614180"][armor.variant] : "#94241f");
  const black = "#0d1016",
    light = "#d4dadd",
    shadow = "#252931",
    gold = "#ba8a55";
  function plate(color, ...points) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let j = 2; j < points.length; j += 2) g.lineTo(points[j], points[j + 1]);
    g.closePath();
    g.fill();
  }
  g.save();
  g.translate(h.x, h.y);
  g.scale(face, 1);
  if (h.hit > 0 && !dash) g.globalAlpha *= 0.8 + 0.18 * Math.cos(h.hit * 34);
  const drag = h.run * 5 + 9 * dash;
  const wind = Math.sin(t * 5) * 1.6 + drag * 0.24;
  // A trailing split cloak, with folds driven by stride and dash speed.
  const hem = -19 - drag,
    folds = 12 - wind;
  plate(
    black,
    -6,
    -18,
    -15,
    -11,
    hem - 5,
    folds - 8,
    hem - 1,
    folds - 8,
    hem - 3,
    folds + 1,
    hem + 5,
    folds - 2,
    hem + 4,
    folds + 3,
    -6,
    10,
    6,
    6,
  );
  plate(
    cloak,
    -7,
    -17,
    -14,
    -10,
    hem - 3,
    folds - 9,
    hem + 1,
    folds - 10,
    hem - 1,
    folds,
    hem + 6,
    folds - 4,
    hem + 5,
    folds + 1,
    -2,
    7,
  );
  plate("#070813aa", -6, -14, hem + 3, folds - 3, hem + 11, folds - 10, hem + 7, folds, -3, 6);
  plate("#f995616e", -10, -14, -15, -9, hem - 2, folds - 9, hem + 6, folds - 14);
  plate("#f8aa775c", -10, -12, hem + 1, folds - 3, hem + 4, folds - 4);
  for (const side of [-1, 1]) {
    const step = side * stride;
    g.save();
    g.translate(side * 4 + step * 4 - dash * 3, 0);
    g.rotate(-step * 0.19 + dash * 0.18);
    const boot = shoes ? ["#ac8251", "#579fab", "#9b76be"][shoes.variant] : steel;
    const foot = 16 - Math.max(0, step) * 5;
    const knee = 5 - Math.max(0, step) * 2;
    plate(black, -4, -3, 3, -3, 4, knee, 2, foot - 4, 6, foot - 1, 6, foot + 1, -4, foot + 1);
    plate(shadow, -3, -1, 2, -2, 3, knee, 1, foot - 4, -3, foot - 2);
    plate(boot, -3, knee + 2, 2, knee + 1, 0, foot - 4, -2, foot - 2);
    plate("#15191f", -3, knee + 2, 3, knee + 1, 2, knee + 2, -3, knee + 4);
    plate(steel, -3, knee - 1, 1, knee - 3, 3, knee, 1, knee + 2, -2, knee + 1);
    plate(light, -2, knee - 1, 1, knee - 3, 3, knee, 1, knee - 1);
    plate(steel, -3, foot - 2, 1, foot - 3, 5, foot, -3, foot);
    plate(light, -3, foot - 2, 1, foot - 3, 4, foot - 1);
    if (shoes) {
      g.fillStyle = rarities[shoes.quality].color;
      g.fillRect(-3, foot - 6, 6, 1.5);
      plate(boot, -3, foot - 6, -7 - shoes.variant, foot - 10, -3, foot - 9);
    }
    g.restore();
  }
  g.translate(0, Math.sin(t * 3) * 0.55 * (1 - h.run) - Math.abs(stride) * 1.55 + dash * 2);
  g.rotate(0.1 * h.lean * face + 0.22 * dash);
  // Overlapping tassets, engraved breastplate, gorget, and shoulder guards.
  plate(
    black,
    0,
    -18,
    8,
    -19,
    13,
    -15,
    10,
    -10,
    7,
    -9,
    6,
    -2,
    10,
    4,
    4,
    3,
    1,
    10,
    -3,
    5,
    -10,
    6,
    -7,
    -3,
    -9,
    -14,
  );
  plate(steel, 3, -17, 8, -18, 12, -15, 9, -12, 5, -12);
  plate(light, 5, -17, 8, -18, 12, -15, 8, -16);
  plate(shadow, -7, -16, 1, -15, 7, -16, 6, -6, 2, -2, -6, -5);
  plate(steel, -7, -14, 2, -12, 8, -15, 5, -9, 2, -8, -5, -10);
  plate(light, 2, -12, 8, -15, 6, -12, 2, -9);
  plate(gold, -6, -11, 2, -8, 6, -11, 2, -6);
  plate(steel, -5, -8, 2, -6, 6, -8, 3, -5);
  plate("#623c27", -7, -5, 6, -4, 7, -2, -7, -3);
  plate(edge, 0, -5, 4, -4, 3, -2, 0, -2);
  plate(cloak, -3, -2, 5, -2, 1, 8);
  plate("#050a1077", -2, -1, 1, 1, 1, 8);
  plate(steel, -6, -2, -2, -2, -4, 3, -9, 4);
  plate(shadow, -7, 0, -3, -1, -4, 1, -8, 2);
  plate(steel, 4, -2, 7, -1, 9, 3, 5, 2);
  plate(cloak, -10, -17, -1, -14, 7, -17, 5, -13, 0, -12);
  plate(black, -13, -15, -8, -20, -2, -16, -5, -11, -12, -7, -14, -11);
  plate(steel, -13, -15, -8, -19, -3, -16, -6, -12, -13, -11);
  plate(light, -13, -15, -8, -19, -3, -16, -9, -17);
  plate(shadow, -13, -14, -6, -14, -8, -12, -13, -11);
  plate(edge, -13, -12, -7, -13, -6, -12, -13, -11);
  plate(steel, -12, -10, -6, -11, -7, -9, -12, -8);
  plate(black, -12, -8, -6, -9, -7, -1, -11, 1, -13, -3);
  plate(steel, -12, -6, -7, -7, -9, -2, -12, -3);
  plate(gold, -12, -3, -8, -4, -8, -3, -11, -2);
  plate(shadow, -11, -2, -8, -3, -8, 0, -11, 0);
  if (armor) {
    const high = armor.variant === 1 ? 7 : 3;
    plate(edge, -13, -12, -16, -14 - high, -9, -15);
    plate(edge, 7, -13, 11, -16 - high, 10, -10);
    if (armor.variant === 2) plate(cloak, -7, -3, 4, 1, 2, 12, -2, 7, -6, 10);
    if (armor.rank >= 3) plate("#fff6d0", 0, -13, 4, -9, 1, -6, -1, -10);
  }
  // A fluted great helm. The visor stays bright at native sprite size.
  plate(black, -5, -23, -1, -28, 4, -28, 7, -24, 6, -17, 3, -14, -4, -16);
  plate(steel, -4, -23, 0, -27, 4, -27, 6, -24, 5, -22, -3, -21);
  plate(shadow, -4, -23, 0, -27, 1, -22, -3, -19);
  plate(light, 2, -27, 4, -27, 6, -24, 4, -25);
  plate(black, -4, -19, -7, -29, -2, -25, 0, -21);
  plate(steel, -4, -21, -6, -27, -3, -25, -1, -22);
  plate(gold, -6, -27, -2, -24, -1, -22);
  plate(black, 1, -22, 1, -32, 4, -27, 5, -23);
  plate(steel, 2, -22, 2, -30, 4, -25);
  plate(edge, 2, -23, 2, -29, 3, -26);
  plate(steel, -2, -19, 6, -20, 5, -17, 3, -15);
  plate(shadow, -2, -18, 2, -19, 3, -15, -2, -17);
  plate(light, 4, -19, 6, -20, 5, -17, 3, -15);
  plate(black, -3, -20, 6, -23, 7, -21, 0, -19);
  plate("#ff700f", -1, -20, 7, -22, 5, -20, 1, -19);
  plate("#fff5ba", 1, -20, 6, -21, 4, -20);
  plate(gold, -4, -21, 7, -24, 6, -23, -3, -20);
  // Rise into a swing, cut across the facing direction, settle to guard.
  const k = 1 - Math.min(1, Math.max(0, h.swing) / 0.29);
  const sweep = 1 - (1 - Math.min(1, k / 0.65)) ** 2;
  const recovery = Math.max(0, (k - 0.65) / 0.35);
  const turn = h.slash * (sweep - 0.5) * 2.85;
  const blend = recovery * recovery * (3 - 2 * recovery);
  const grip = 12 + 4 * Math.sin(sweep * Math.PI);
  plate(black, 6, -13, 10, -13, grip + 2, -4, grip - 1, 0, 7, -4);
  plate(steel, 7, -12, 10, -12, grip, -5, 10, -4);
  plate(light, 10, -10, grip, -6, 10, -6);
  const gem = weapon?.tint ?? (weapon ? rarities[weapon.quality].color : bannerColor || "#b1ecff");
  function sword(a) {
    const axe = weapon?.variant === 2;
    g.save();
    g.rotate(a);
    if (axe) {
      plate(black, -2, 3, -2, -30, 2, -30, 2, 4);
      plate(gold, -1, 3, -1, -29, 1, -30, 1, 4);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        plate(black, 0, -25, 9, -30, 12, -24, 10, -15, 6, -19, 0, -20);
        plate(steel, 0, -24, 9, -29, 11, -23, 10, -17, 6, -20, 0, -21);
        plate(gem, 8, -28, 11, -23, 10, -17, 8, -22);
        g.restore();
      }
    } else {
      const length = weapon?.variant === 1 ? 21 : 29;
      plate(black, -3, -4, -2, -length + 2, 1, -length - 3, 3, -length + 2, 3, -4);
      plate("#a0b7c5", -2, -5, -1, -length, 1, -length - 2, 2, -length + 1, 2, -5);
      plate(gem, 0, -5, 1, -length - 2, 2, -length + 1, 2, -5);
      plate("#fff", -2, -5, -1, -length, 0, -length + 1, -1, -5);
      plate(gold, -6, -7, 0, -5, 6, -7, 4, -4, 0, -3, -5, -4);
      plate(black, -1, -3, 1, -3, 1, 5, -1, 5);
      plate(edge, -2, 4, 0, 2, 2, 4, 0, 6);
    }
    if (weapon?.rank !== undefined) {
      g.fillStyle = gem;
      for (let n = 0; n <= weapon.rank; n++)
        g.fillRect(-4 + (n % 2) * 7, -6 - ((t * 21 + n * 7) % 18), 1.5, 1.5);
    }
    g.restore();
  }
  if (weapon?.variant === 1) {
    g.save();
    g.translate(-10, 0);
    sword(-0.76);
    g.restore();
  }
  g.save();
  g.translate(grip, -2 + Math.sin(turn) * 6 * (1 - blend));
  sword((turn + Math.PI / 2) * (1 - blend) + 0.56 * blend);
  plate(steel, -3, -3, 1, -3, 3, -1, 1, 2, -3, 1);
  g.restore();
  if (k < 0.8) {
    g.save();
    g.scale(1, h.slash);
    g.translate(7, 0);
    g.globalAlpha *= Math.min(1, (0.8 - k) * 4);
    const tip = (sweep - 0.5) * 2.85;
    for (const [r, w, color] of [
      [32, 8, gem + "66"],
      [35, 3, gem],
      [37, 1, "#fff"],
    ]) {
      g.beginPath();
      g.arc(0, 0, r, tip - Math.min(1.9, sweep * 2.85), tip);
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
    }
    g.restore();
  }
  g.restore();
}

function drawHero(h = hero, clock = time, gear = null) {
  const { x, y } = h,
    armor = gear?.[1].worn,
    charm = gear?.[3].worn,
    shoes = gear?.[2].worn;
  shadow(x, y + 15, 18);
  for (const echo of h.trail) {
    glow(echo.x, echo.y, 22, shoes ? gearLight[shoes.quality] : "111,174,204", echo.life * 4);
    c.globalAlpha = (0.24 * echo.life) / 0.135;
    c.drawImage(knightEcho, echo.x - 32, echo.y - 33);
  }
  c.globalAlpha = 1;
  glow(x, y, 40, armor ? gearLight[armor.quality] : "115,186,221", armor ? 0.45 + armor.rank * 0.04 : 0.21);
  if (h.cool > 0) ring(x, y, 24, "#91dcff", 2, 0, tau * (1 - h.cool / (h.coolMax || 1.1)));
  paintKnight(c, h, clock, gear);
  if (charm) {
    c.save();
    c.translate(x, y);
    drawCharm(charm, clock);
    c.restore();
  }
  if (h.castTime > 0) {
    c.save();
    c.globalAlpha = h.castTime / 0.28;
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + clock * 4,
        r = 20 + (0.28 - h.castTime) * 70;
      box(x + r * Math.cos(a), y + r * Math.sin(a), 3, 3, h.castColor);
    }
    c.restore();
  }
}
const knightEcho = surface(68, 56);
paintKnight(
  knightEcho.getContext("2d"),
  { x: 32, y: 33, run: 0, dash: 0.13, lean: 0, stride: 0, face: 1, slash: 1, swing: 0 },
  0,
);

function paintBolt(g, x, y, tx, ty, color, width, pieces) {
  const d = Math.hypot(tx - x, ty - y) || 1;
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 1; i < pieces; i++) {
    const v = Math.sin(i * 12.7 + x * 0.4) * Math.min(d * 0.08, 9) * (i % 2 ? -1 : 1);
    g.lineTo(
      x + ((tx - x) * i) / pieces + ((ty - y) * v) / d,
      y + ((ty - y) * i) / pieces - ((tx - x) * v) / d,
    );
  }
  g.lineTo(tx, ty);
  g.lineJoin = "round";
  for (const [w, s] of [
    [width * 2, color + "42"],
    [width, color],
    [width * 0.32, "#fff6e2"],
  ]) {
    g.lineWidth = w;
    g.strokeStyle = s;
    g.stroke();
  }
}
// A warm crescent travels along the hit line. Its origin remains in world
// space if the player starts walking before the trail fades out.
function paintBladeWave(g, x, y, dx, dy, progress) {
  const reach = Math.hypot(dx, dy);
  const t = Math.min(1, progress * 1.9);
  const head = reach * (1 - (1 - t) ** 2);
  const radius = 40 * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(progress, 0.5)));
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(dy, dx));
  g.globalCompositeOperation = "lighter";
  const tail = Math.max(0, head - reach * (1 - progress));
  const streak = g.createLinearGradient(tail, 0, head + 1, 0);
  streak.addColorStop(0, "#ee411000");
  streak.addColorStop(1, "#ff672ca8");
  g.fillStyle = streak;
  g.beginPath();
  g.moveTo(tail, 0);
  g.lineTo(head - 5, -12);
  g.lineTo(head - 5, 12);
  g.fill();
  g.translate(head, 0);
  for (const [width, color] of [[23, "#fc391060"], [13, "#fe692eaf"], [5, "#fff0ad"]]) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-26, -radius);
    g.quadraticCurveTo(26, 0, -26, radius);
    g.quadraticCurveTo(26 - 2 * width, 0, -26, -radius);
    g.fill();
  }
  g.restore();
}
function paintSeal(g, r, color, progress) {
  g.save();
  const size = r * (0.34 + 0.66 * Math.sqrt(progress));
  g.fillStyle = color + "1c";
  g.beginPath();
  g.arc(0, 0, size, 0, tau);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.stroke();
  g.rotate(progress * 0.94);
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i * tau * 3) / 8;
    g.lineTo(size * Math.cos(a), size * Math.sin(a));
  }
  g.globalAlpha *= 0.65;
  g.lineWidth = 1.35;
  g.stroke();
  g.restore();
}
