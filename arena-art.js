// The floor is static CSS artwork. Moving fighters, cloth, missiles, warning
// areas and hit feedback are all painted independently in world coordinates.
const seatColors = ["#89dbef", "#ff9876", "#d7aafe", "#9de6ad"];
// Class-specific silhouettes are cosmetic. Only the choice of style comes
// from the room, never inventory or item levels from a single-player save.
const duelUniforms = [1, 0, 2].map((variant, i) => ({
  weapon: { variant, tint: arenaCore.styles[i].color },
  armor: { variant },
}));
function paintDuel(view, prior, received, playerId, now, stick, local) {
  const g = get("pvpCanvas").getContext("2d");
  g.clearRect(0, 0, 960, 540);
  const elapsed = prior ? view.t - prior.t : 0;
  const fraction =
    !local && elapsed > 0 && elapsed < 0.23
      ? Math.max(0, Math.min(1, (now - received) / (1000 * elapsed)))
      : 1;
  const t = view.t - Math.max(0, elapsed) * (1 - fraction);
  const seconds = now / 1000;
  function circle(x, y, r, fill, border, width = 1) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (border) {
      g.lineWidth = width;
      g.strokeStyle = border;
      g.stroke();
    }
  }
  function label(text, x, y, color, size) {
    g.font = "bold " + size + "px system-ui";
    g.textAlign = "center";
    g.lineWidth = 3;
    g.strokeStyle = "#06070cef";
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
  function position(o, old) {
    if (!old || Math.hypot(o.x - old.x, o.y - old.y) > 100) return [o.x, o.y];
    return [old.x + (o.x - old.x) * fraction, old.y + (o.y - old.y) * fraction];
  }
  if (view.coop) {
    raidAir(g, view.stage, seconds);
    for (const trap of view.traps) raidArea(g, trap, Math.max(0, 1 - trap.left / trap.duration));
  }
  for (const z of view.zones) {
    const color = z.fire ? "#ff784a" : "#c7a2ff";
    const fill = 1 - z.left / (z.fire ? 0.65 : 0.46);
    circle(z.x, z.y, z.r, color + "26", color, 2);
    circle(z.x, z.y, z.r * Math.max(0, fill), color + "34", color + "b3", 1);
    g.save();
    g.setLineDash([12, 9]);
    g.lineDashOffset = -t * 80;
    circle(z.x, z.y, z.r - 6, null, color + "c9", 2);
    g.restore();
  }
  for (const e of view.events) {
    const f = Math.max(0, (t - e.t) / 0.5);
    if (f >= 1) continue;
    const color = e.kind === "fire" ? "#ff712b" : e.kind === "nova" ? "#96edff" : "#c19cfa";
    g.save();
    g.globalAlpha = 1 - f;
    if (view.coop && raidEvent(g, e, f, circle)) {
      g.restore();
      continue;
    }
    if (e.r) {
      g.translate(e.x, e.y);
      paintSeal(g, e.r, color, f);
      if (e.kind !== "nova")
        paintBolt(
          g,
          e.kind === "fire" ? 100 : -55,
          -270,
          0,
          0,
          color,
          e.kind === "fire" ? 24 : 8,
          e.kind === "fire" ? 1 : 10,
        );
    } else if (view.coop && e.kind === "cut") {
      paintBladeWave(g, e.x, e.y, e.x2 - e.x, e.y2 - e.y, f);
    } else if (e.kind === "arc" || e.kind === "cut") {
      const cut = e.kind === "cut";
      paintBolt(g, e.x, e.y, e.x2, e.y2, cut ? "#ff794d" : "#c094ff", cut ? 16 : 5, cut ? 1 : 12);
    } else if (e.kind === "dash" || e.kind === "spawn" || e.kind === "kill" || e.kind === "miss") {
      const dash = e.kind === "dash";
      if (dash)
        paintBolt(g, e.x, e.y, e.x + 115 * Math.cos(e.a), e.y + 115 * Math.sin(e.a), "#9bd9eb", 9, 1);
      else circle(e.x, e.y, 24 + 75 * f, null, e.kind === "kill" ? "#e57562" : "#e6d3a4", 4 * (1 - f));
    } else if (e.kind === "hit") {
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4 + e.id,
          s = (1 + f * 3) * (3 + (i % 4));
        circle(e.x + Math.cos(a) * s * 3, e.y + Math.sin(a) * s * 3, 2 * (1 - f), "#ffc276");
      }
    }
    g.restore();
  }
  if (view.coop) paintRaidFoes(g, view, prior, seconds, position, circle, label);
  for (const s of view.shots) {
    const [x, y] = position(
      s,
      prior?.shots.find((p) => p.id === s.id),
    );
    const color = s.ice
      ? "#85eeff"
      : s.owner === playerId
        ? "#f9ce79"
        : view.coop && s.owner
          ? "#a6e5f5"
          : "#ff715a";
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(s.vy, s.vx));
    g.shadowBlur = 14;
    g.shadowColor = color;
    paintBolt(g, -23, 0, 1, 0, color, s.ice ? 6 : 5, 1);
    if (view.coop && !s.owner)
      circle(0, 0, 8, s.ice ? "#9cddff" : "#ff391c", s.ice ? "#ff7064" : "#ffce9b", 2);
    else if (s.ice) {
      g.fillStyle = "#dfffff";
      g.beginPath();
      g.moveTo(14, 0);
      g.lineTo(-5, -5);
      g.lineTo(-5, 5);
      g.fill();
    } else circle(0, 0, 5, "#fff5cf", color, 2);
    g.restore();
  }
  for (const p of [...view.players].sort((a, b) => a.y - b.y)) {
    const mine = p.id === playerId,
      color = seatColors[p.slot];
    const old = prior?.players.find((q) => p.id === q.id);
    const [x, y] = position(p, old);
    if (!p.hp) {
      if (view.coop) {
        paintRescue(
          g,
          p,
          view.players.find((q) => q.id === playerId),
          seconds,
          circle,
          label,
        );
        continue;
      }
      circle(p.x, p.y, 25, "#100e13b8", "#9f5642");
      label(Math.ceil(p.respawn), p.x, p.y + 6, "#f6d5aa", 19);
      continue;
    }
    const moving = old && Math.hypot(old.x - p.x, old.y - p.y) > 0.4;
    const last = view.events.findLast(
      (e) =>
        e.from === p.id &&
        (["bolt", "fan", "cut", "arc"].includes(e.kind) ||
          (view.coop && ["fire", "shock", "nova"].includes(e.kind))),
    );
    const swing = last ? Math.max(0, 0.29 - Math.max(t - last.t, 0)) : 0;
    const face = Math.cos(p.face) >= 0 ? 1 : -1;
    g.save();
    g.translate(x, y);
    g.scale(1, 0.37);
    circle(0, 52, 33, "#05060ba0", mine ? "#f2cb7f" : color, mine ? 3 : 1.5);
    g.restore();
    if (p.guard || p.spawn)
      circle(x, y - 5, 43, p.guard ? "#a279ff2c" : "#98d8ff1c", p.guard ? "#dcc3ff" : "#c4e9ff", 2);
    if (p.ice || p.slow) {
      g.save();
      g.translate(x, y + 6);
      paintSeal(g, 33, "#73d8fe", 0.9);
      g.restore();
    }
    g.save();
    g.translate(x, y + 1);
    g.scale(1.52, 1.52);
    if (p.flash > 0) {
      // One glow per hit, not a shadow pass for every piece of armour.
      const light = g.createRadialGradient(0, -5, 1, 0, -5, 35);
      light.addColorStop(0, "#ffbb79dd");
      light.addColorStop(1, "#ff722000");
      circle(0, -5, 35, light);
    }
    paintKnight(
      g,
      {
        x: 0,
        y: 0,
        uniform: view.coop ? null : duelUniforms[p.style],
        stride: seconds * 15,
        run: moving ? 1 : 0,
        dash: p.dash,
        face,
        attackFace: face,
        slash: last?.id % 2 ? 1 : -1,
        swing,
        lean: moving ? face : 0,
        hit: p.flash,
      },
      seconds,
      p.outfit?.map((item) => ({ worn: item && { variant: item[0], quality: item[1], rank: item[2] } })),
      color,
    );
    if (p.outfit?.[3]) paintRaidCharm(g, p.outfit[3], face, seconds);
    g.restore();
    const nameY = y < (view.coop ? 129 : 91) ? y + 54 : y - 65;
    const tag = mine ? "◆ " + p.name : p.name;
    const nameX = Math.max(85, Math.min(875, x));
    label(tag, nameX, nameY, mine ? "#ffe1a2" : color, 15);
    g.fillStyle = "#0a0a0c";
    g.fillRect(x - 37, nameY + 5, 74, 8);
    g.fillStyle = mine ? "#e4b974" : view.coop ? color : "#d05247";
    g.fillRect(x - 36, nameY + 6, (72 * p.hp) / (p.max || arenaCore.maxHP), 6);
    if (p.guard || p.ice || p.spawn || (view.coop && p.slow))
      label(
        p.ice ? "冻结" : p.guard ? "格挡" : p.slow ? "减速" : "保护",
        x,
        y + 43,
        p.ice || p.slow ? "#9cf1ff" : "#f5dbaa",
        13,
      );
  }
  for (const e of view.events)
    if (e.kind === "hit") {
      const f = Math.max(0, (t - e.t) / 0.65);
      if (f >= 1) continue;
      g.globalAlpha = Math.min(1, 2 * (1 - f));
      const offset = view.coop ? ((e.id % 3) - 1) * 20 : 0;
      label(
        "−" + e.power,
        e.x + 30 + offset,
        e.y - 13 - f * 45,
        e.to === playerId ? "#ff9576" : e.crit ? "#ffcc60" : "#fff0c7",
        e.crit ? 22 : 18,
      );
      g.globalAlpha = 1;
    }
  if (stick) {
    circle(stick.ox, stick.oy, 46, "#14182270", "#d3e1e58c", 2);
    circle(stick.ox + stick.x * 34, stick.oy + stick.y * 34, 16, "#eee0c2b0");
  }
}
