// Two banks of cinders or snow. Motion stays independent of network ticks.
function raidAir(g, stage, t) {
  const snow = stage === 1;
  const intensity = stage === 2 ? 58 : 34;
  g.save();
  for (let i = 0; i < intensity; i++) {
    const y = (i * 151 + t * (19 + (i % 5) * 7)) % 548;
    const x = ((i * 293) % 966) + Math.sin(i + t) * 9;
    const size = i % 4 === 0 ? 2 : 1.4;
    g.globalAlpha = 0.33 + 0.26 * Math.sin(i + t * 3);
    g.fillStyle = snow ? "#b8f5ff" : i % 3 ? "#ffa23e" : "#ffe3b4";
    g.fillRect(x, snow ? y : 540 - y, size, snow ? size : 2 * size);
  }
  g.restore();
}

// Shapes use the server's 960 x 540 arena coordinates. Keep the warning
// edge at the true hit radius, with the inner fill showing the time left.
function raidArea(g, z, f, burst = false) {
  const sweep = z.kind === "sweep";
  const half = sweep ? Math.acos(-0.25) : Math.PI;
  function path(r) {
    g.beginPath();
    if (sweep) g.moveTo(0, 0);
    g.arc(0, 0, r, -half, half);
    g.closePath();
  }
  g.save();
  g.translate(z.x, z.y);
  g.rotate(z.a);
  path(z.r);
  g.fillStyle = burst ? "#ff612079" : "#b510274a";
  g.fill();
  g.lineWidth = burst ? 5 : 2;
  g.strokeStyle = burst ? "#ffe593" : "#ff6a57";
  g.stroke();
  path(z.r * f);
  g.fillStyle = burst ? "#ffce7066" : "#ff462b47";
  g.fill();
  g.setLineDash([9, 7]);
  g.lineDashOffset = 60 * f;
  g.strokeStyle = "#ffbf76";
  g.lineWidth = 1.8;
  g.stroke();
  if (sweep || z.kind === "ring") {
    g.setLineDash([]);
    const n = sweep ? 6 : 10;
    g.fillStyle = burst ? "#fff5d3" : "#ff9e72";
    for (let j = 0; j < n; j++) {
      const a = ((2 * (j + 0.5)) / n - 1) * half;
      g.save();
      g.rotate(a);
      g.beginPath();
      g.moveTo(z.r - 16, 0);
      g.lineTo(z.r - 5, -4);
      g.lineTo(z.r - 5, 4);
      g.fill();
      g.restore();
    }
  }
  g.restore();
}
function raidEvent(g, e, f, circle) {
  if (e.kind === "eruption") raidArea(g, { ...e, kind: e.type }, 1 - f, true);
  else if (e.kind === "ward" || e.kind === "rage" || e.kind === "break") {
    const color = e.kind === "ward" ? "#a6edff" : e.kind === "rage" ? "#ff8245" : "#ffedaa";
    const r = e.r || 116;
    circle(e.x, e.y, r * (0.28 + 0.72 * f), color + "2b", color, 4);
    circle(e.x, e.y, r, color + "12", color + "c5", 2);
  } else if (e.kind === "slain" || e.kind === "portal") {
    const opening = e.kind === "portal";
    const r = (opening ? 35 : 24) * (e.type === 4 ? 2 : 1);
    g.translate(e.x, e.y);
    if (opening) {
      g.scale(1, 0.55);
      circle(0, 32, r * (1 - f), "#040708a1", "#ffb463", 3);
      circle(0, 32, r * (1.3 - f), null, "#ef683e", 2);
    }
    for (let i = 0; i < 14; i++) {
      const a = 2.4 * i + e.id;
      const d = r * (0.3 + f) * (1 + (i % 4) * 0.23);
      const y = opening ? 17 - 100 * f : Math.sin(a) * d - 20 * Math.sin(Math.PI * f);
      g.fillStyle = i % 3 === 1 ? "#ffd27c" : "#ed7442";
      g.fillRect(Math.cos(a) * d, y, 3, opening ? 8 : 4);
    }
  } else return false;
  return true;
}

// Show the same equipped charm as in solo mode without switching contexts.
function paintRaidCharm(g, [variant, quality], face, t) {
  const image = bitmap(iconFor({ slot: 3, variant }));
  g.save();
  g.translate(-face * (23 + 2 * Math.sin(t * 2)), -12 + 3 * Math.sin(t * 4));
  g.imageSmoothingEnabled = false;
  g.strokeStyle = g.shadowColor = rarities[quality].color;
  g.shadowBlur = 9;
  g.drawImage(image, -image.width / 2, -image.height / 2);
  g.beginPath();
  g.arc(0, 0, 9, t * 3, t * 3 + 2.55);
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();
}

// Segmented greaves, cloak, articulated axe and a five-spiked crown.
function paintEmberKing(g, f, seconds, moving) {
  const black = "#120f14",
    plate = "#413c42",
    brass = "#ae7143",
    rim = "#ffce80";
  const pulse = Math.sin(seconds * 4),
    step = moving ? Math.sin(seconds * 8) : 0;
  const flame = f.ice ? "#8df2ff" : f.angry ? "#ff3d13" : "#ff942e";
  function metal(color, ...pts) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    g.fill();
  }
  function jewel(x, y, w, h) {
    g.save();
    g.translate(x, y);
    g.shadowColor = flame;
    g.shadowBlur = 15 + pulse * 5;
    metal(flame, 0, -h, w, 0, 0, h, -w, 0);
    g.shadowBlur = 0;
    metal("#fff5b2", 0, -h * 0.8, w * 0.5, 0, 0, h * 0.6, -w * 0.6, 0);
    g.restore();
  }
  g.save();
  g.scale(Math.cos(f.face) < 0 ? -1 : 1, 1);
  const hem = 5 * pulse;
  metal(black, -28, -34, 21, -31, 34, 28, 7, 33, -11, 26, -27, 39, -25, 26, -46 + hem, 36);
  metal("#74222a", -24, -31, 15, -31, -30, 24, -25, 6, -42 + hem, 29);
  metal("#b1432b", -24, -27, -21, -19, -40 + hem, 23);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side * (15 + 4 * step), Math.min(0, step * side * 9));
    g.scale(side, 1);
    metal(black, -11, 0, 10, -4, 10, 23, 17, 30, 17, 37, -11, 37);
    metal(plate, -7, 3, 7, 1, 8, 23, 13, 30, 0, 26, -6, 31);
    metal(brass, -10, 11, 0, 7, 10, 10, 0, 20);
    metal(rim, -10, 11, 0, 7, -1, 13);
    metal(brass, -8, 32, 15, 30, 15, 33, -8, 34);
    g.restore();
  }
  g.translate(0, 2 * pulse - Math.abs(step) * 4);
  metal(black, -29, -39, 29, -38, 22, -6, 29, 11, 0, 19, -30, 13, -21, -9);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    metal(plate, 1, -27, 24, -29, 17, -10, 24, 7, 1, 14);
    for (let i = 0; i < 3; i++) {
      const y = i * 9 - 9;
      metal(black, 0, y, 20, y - 11, 21, y - 6, 1, y + 3);
      metal(brass, 0, y, 20, y - 11, 20, y - 9, 0, y + 2);
    }
    // Pauldrons
    metal(black, 16, -29, 36, -48, 35, -32, 44, -37, 39, -18, 32, -8, 12, -21);
    metal(brass, 17, -29, 33, -42, 32, -30, 41, -34, 37, -20, 31, -13);
    metal(plate, 21, -29, 33, -31, 37, -23, 32, -18);
    metal(rim, 17, -29, 33, -42, 30, -35);
    g.restore();
  }
  metal(black, -14, -32, 0, -36, 14, -29, 0, -4);
  metal(brass, -11, -28, 0, -36, 11, -28, 0, -7);
  jewel(0, -22, 7, 11);
  g.save();
  g.translate(2 + Math.cos(f.face) * 2, -44 + Math.sin(f.face) * 2);
  metal(black, -17, -13, 15, -14, 15, 6, 5, 15, -7, 14, -15, 5);
  metal("#bdac89", -11, -6, 11, -7, 13, 1, 7, 6, 5, 11, -5, 11, -8, 5, -11, 4);
  metal(black, 0, 2, 3, 6, -2, 6);
  for (let k = -3; k <= 4; k += 3) g.fillRect(k, 8, 1, 4);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    metal(black, 1, -2, 11, -6, 9, 2, 3, 3);
    metal(flame, 2, -1, 9, -3, 5, 1);
    g.restore();
  }
  metal(
    black,
    -17,
    -3,
    -24,
    -30,
    -12,
    -19,
    -11,
    -31,
    -5,
    -20,
    0,
    -38,
    6,
    -20,
    12,
    -31,
    12,
    -18,
    23,
    -28,
    17,
    -4,
    0,
    -8,
  );
  metal(
    brass,
    -15,
    -7,
    -21,
    -25,
    -9,
    -13,
    -10,
    -26,
    -4,
    -16,
    0,
    -34,
    5,
    -15,
    10,
    -26,
    10,
    -13,
    20,
    -23,
    15,
    -7,
    0,
    -11,
  );
  metal(rim, -15, -6, -16, -10, 0, -14, 16, -11, 15, -6, 0, -11);
  jewel(0, -11, 4, 7);
  g.restore();
  // The haft rotates around the hand as the king winds up a strike.
  g.save();
  g.translate(33, -8);
  g.rotate(0.26 - Math.min(1, f.wind * 3) * 0.93 + 0.08 * pulse);
  g.fillStyle = black;
  g.fillRect(3, -45, 8, 75);
  g.fillStyle = brass;
  g.fillRect(6, -45, 3, 73);
  g.translate(7, -36);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    metal(black, 1, -8, 15, -15, 16, -25, 25, -14, 29, 8, 13, 27, 13, 13, 1, 7);
    metal(plate, 1, -4, 16, -11, 18, -18, 24, -8, 24, 6, 16, 20, 15, 9, 1, 4);
    metal(brass, 1, 0, 15, -4, 20, -13, 17, 3);
    metal(flame, 18, -18, 25, -9, 26, 6, 16, 21, 22, 6, 22, -10);
    metal(rim, 25, -9, 26, 6, 17, 20, 24, 5);
    g.restore();
  }
  jewel(0, 0, 5, 10);
  g.restore();
  metal(black, 21, -9, 45, -15, 48, -2, 39, 6, 25, 3);
  metal(brass, 26, -8, 42, -12, 44, -3, 39, 2, 27, 0);
  metal(plate, 27, -5, 39, -9, 41, -3, 38, 0, 28, -1);
  g.restore();
}
function paintRaidFoes(g, m, prior, seconds, position, circle, label) {
  const boss = m.foes.find((q) => q.veil);
  if (boss)
    for (const q of m.foes)
      if (q.keeper) {
        g.save();
        g.lineWidth = 2;
        g.strokeStyle = "#92e5ffc4";
        g.setLineDash([6, 7]);
        g.lineDashOffset = seconds * 32;
        g.beginPath();
        g.moveTo(q.x, q.y);
        g.lineTo(boss.x, boss.y);
        g.stroke();
        g.restore();
      }
  for (const f of [...m.foes].sort((a, b) => a.y - b.y)) {
    const old = prior?.foes?.find((q) => q.id === f.id);
    const [x, y] = position(f, old);
    const moving = old && Math.hypot(f.x - old.x, f.y - old.y) > 0.2;
    const king = f.kind === 4,
      elite = f.kind === 3;
    g.save();
    g.translate(x, y);
    if (king || elite) {
      g.save();
      g.scale(1, 0.3);
      circle(0, king ? 96 : 60, king ? 56 : 35, "#070509bd", f.keeper ? "#8eecff" : "#fc904a", 2);
      g.restore();
    }
    if (king) {
      paintEmberKing(g, f, seconds, moving);
      if (f.veil) {
        circle(0, -11, 77, "#2fbbff26", "#b0f5ff", 2.3);
        g.setLineDash([14, 8]);
        g.lineDashOffset = seconds * 25;
        circle(0, -11, 70, null, "#84bdff", 2);
      }
    } else {
      const pose = f.ice ? 0 : Math.floor(seconds * (f.kind === 2 ? 12 : 7.5) + f.id) & 3;
      const sprite = mobFrame([1, 6, 2, f.keeper ? 7 : 3][f.kind], elite, pose, f.flash > 0);
      const w = sprite.width * (elite ? 2 : 2.15);
      g.save();
      g.imageSmoothingEnabled = false;
      g.scale(Math.cos(f.face) > 0 ? 1 : -1, 1);
      if (f.wind) g.rotate(Math.sin(f.wind * 4) * -0.23);
      g.drawImage(sprite, -w / 2, -w / 2, w, w);
      g.restore();
      const r = elite ? 28 : 20,
        top = elite ? -48 : -34;
      g.fillStyle = "#09080bf0";
      g.fillRect(-r - 1, top - 1, 2 * r + 2, 6);
      g.fillStyle = f.keeper ? "#89e4f9" : "#f06c51";
      g.fillRect(-r, top, (2 * r * f.hp) / f.max, 4);
      if (f.keeper) label("守卫", 0, top - 5, "#b8f1ff", 14);
    }
    if (f.ice || f.flash) {
      const radius = king ? 54 : elite ? 32 : 23;
      circle(0, -6, radius, f.ice ? "#52e1ff40" : "#ffdd991e", f.ice ? "#a8f4ff" : null, 1.7);
    }
    g.restore();
  }
}
function paintRescue(g, p, me, seconds, circle, label) {
  g.save();
  g.translate(p.x, p.y);
  g.setLineDash([9, 7]);
  g.lineDashOffset = -seconds * 20;
  circle(0, 0, me.rescue, "#eabe6916", "#ffd794b3", 2);
  g.setLineDash([]);
  circle(0, 0, 27, "#100e13eb", "#a07845", 2);
  g.strokeStyle = "#a7ffc1";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + tau * p.reviving);
  g.stroke();
  g.fillStyle = "#ffda88";
  g.fillRect(-3, -12, 6, 24);
  g.fillRect(-12, -3, 24, 6);
  label(
    p.reviving ? "救援 " + Math.round(p.reviving * 100) + "%" : p.id === me.id ? "等待救援" : "靠近救援",
    0,
    -38,
    "#ffe1a1",
    16,
  );
  g.restore();
}
