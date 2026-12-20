// Server-owned co-op simulation. The only client commands are movement,
// direction, held fire and button edges, validated by the duel input parser.
import core from "../arena-core.js";
import rules from "../raid-rules.js";
const { step: dt, event } = core;
const tau = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
const round = (n) => Math.round(n * 100) / 100;
const dist = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
const angle = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
const alive = (q) => q.hp > 0;
const spawnPoints = [
  [316, 337],
  [643, 337],
  [400, 413],
  [560, 413],
];
const gates = [
  [105, 170],
  [855, 170],
  [90, 406],
  [870, 406],
  [430, 133],
  [530, 133],
  [232, 168],
  [728, 168],
  [470, 460],
  [222, 430],
  [746, 430],
  [480, 116],
];
const shieldRadius = 156;
function bound(o) {
  o.x = clamp(o.x, 64, 896);
  o.y = clamp(o.y, 112, 475);
}
function nearest(list, p, skip) {
  let best = Infinity,
    target = null;
  for (const q of list) {
    if (!alive(q) || q.veil || skip?.has(q)) continue;
    const d = dist(p, q);
    if (d < best) {
      best = d;
      target = q;
    }
  }
  return target;
}
function equip(p, build, first) {
  p.build = build;
  p.times = rules.cooldowns(build);
  p.rescue = rules.rescueRange(build.stats);
  p.max = build.stats.health;
  p.hp = first ? p.max : Math.min(p.max, Math.max(1, p.hp) + Math.ceil(p.max * 0.45));
}
function summon(m, kind, x, y) {
  const boss = kind === 4;
  const base = [34, 49, 23, 93, 710][kind];
  const max = Math.round(base * m.scale * (boss ? m.players.length : 1));
  const f = {
    id: ++m.serial,
    x,
    y,
    kind,
    hp: max,
    max,
    face: 0,
    ice: 0,
    flash: 0,
    cd: 0.74 + (m.serial % 6) * 0.165,
    speed: [76, 58, 115, 42, 44][kind],
    radius: boss ? 41 : kind === 3 ? 26 : 19,
    turn: 0,
    wind: 0,
    angry: false,
  };
  m.foes.push(f);
  event(m, "portal", f, { type: kind });
}
function enter(m, members, first = false) {
  m.shots = [];
  m.zones = [];
  m.traps = [];
  m.foes = [];
  m.events = [];
  m.phase = first ? "countdown" : "rest";
  m.delay = first ? 3 : 3.2;
  m.pack = 0;
  for (const p of m.players) {
    const member = members.find((q) => q.id === p.id);
    equip(p, member.account.build, first);
    const [x, y] = spawnPoints[p.slot];
    Object.assign(p, {
      x,
      y,
      spawn: 1,
      flash: 0,
      guard: 0,
      ice: 0,
      slow: 0,
      dash: 0,
      reviving: 0,
      face: Math.atan2(210 - y, 480 - x),
      cd: Array(7).fill(0),
      queue: Array(7).fill(0),
    });
  }
  // Scale slower than party strength. Old equipment stays valuable, and a
  // well-equipped player can still carry a friend through their first raid.
  const strength =
    m.players.reduce((n, p) => {
      const s = p.build.stats;
      const crit = 1 + (s.crit / 100) * (s.critPower / 100 - 1);
      return n + (s.attack / 100) * (1 + s.rate / 100) * crit;
    }, 0) / m.players.length;
  m.scale = Math.max(1, (strength / 1.03) ** 0.81) * (m.abyss ? 1.65 : 1);
  m.packs = m.abyss ? 4 : m.scale >= 2 ? 3 : 2;
  m.hazard = 3;
  spawnWave(m);
}
function spawnWave(m) {
  if (m.stage === 2) {
    summon(m, 4, 480, 183);
    return;
  }
  const n = m.players.length + (m.stage === 1 ? 4 : 3) + (m.abyss ? 4 : 0);
  for (let i = 0; i < n; i++) {
    const kind =
      m.abyss && i === n - 1
        ? 3
        : m.stage === 0
          ? m.pack && i === 0
            ? 3
            : i % 3 === 2
              ? 2
              : 0
          : i < 2 || i === 4
            ? 1
            : i === 2
              ? 3
              : 2;
    summon(m, kind, ...gates[(i + 4 * m.pack) % gates.length]);
  }
}
export function createRaid(members, abyss = false) {
  const m = core.make(members);
  Object.assign(m, {
    abyss,
    stage: 0,
    paid: 0,
    cleared: 0,
    elapsed: 0,
    left: rules.duration,
    outcome: null,
  });
  for (const p of m.players) {
    p.taps = [0, 0, 0, 0, 0, 0, 0];
    p.rescues = 0;
    p.connected = true;
  }
  enter(m, members, true);
  return m;
}
export function finishStage(m, members) {
  if (m.stage === 2) return end(m, "won");
  m.stage++;
  enter(m, members);
}
function end(m, reason) {
  m.phase = "ended";
  m.outcome = reason;
}
function hurt(m, p, power) {
  if (!alive(p) || p.guard > 0 || p.spawn > 0 || p.dash > 0 || p.flash > 0) return;
  const amount = Math.min(
    p.hp,
    Math.max(
      1,
      Math.round(power * (m.abyss ? 1.4 : 1) * Math.sqrt(p.max / 100) * (1 - p.build.stats.armor / 100)),
    ),
  );
  p.hp -= amount;
  p.flash = 0.29;
  event(m, "hit", p, { to: p.id, power: amount });
  if (!p.hp) {
    p.deaths++;
    p.reviving = 0;
    p.queue.fill(0);
    event(m, "down", p, { to: p.id });
  }
}
function strike(m, p, f, base, ice = 0) {
  if (!alive(f) || f.veil) return;
  const { stats, ranks } = p.build;
  const boss = f.kind === 4;
  f.ice = Math.max(f.ice, ice * (boss ? 0.22 : 1));
  const crit = Math.random() * 100 < stats.crit;
  let power = (base * stats.attack) / 100;
  if (crit) power *= stats.critPower / 100;
  if (ranks[3] && f.hp < f.max / 2) power *= 1 + ranks[3] * 0.15;
  if (ranks[8] && f.ice > 0) power *= 1 + ranks[8] * 0.25;
  if (ranks[4] && boss) power *= 1.3;
  power = Math.min(f.hp, Math.round(power));
  if (boss && !f.angry && f.hp - power <= Math.floor(f.max / 2)) {
    power = f.hp - Math.floor(f.max / 2);
    f.angry = true;
    f.veil = true;
    f.ice = 0;
    event(m, "rage", f);
    for (const gate of [0, 1]) {
      summon(m, 3, ...gates[gate]);
      m.foes.at(-1).keeper = true;
    }
    f.cd = 1.1;
  }
  if (ranks[4] && !boss && f.hp - power < 0.2 * f.max) power = f.hp;
  f.hp -= power;
  p.damage += power;
  f.flash = 0.1;
  event(m, "hit", f, { from: p.id, power, crit });
  if (!f.hp) {
    p.kills++;
    event(m, "slain", f, { from: p.id, type: f.kind });
  }
}
function blast(m, p, r, power, ice) {
  for (const f of m.foes) if (dist(f, p) <= r + f.radius) strike(m, p, f, power, ice);
  m.shots = m.shots.filter((s) => s.owner !== 0 || dist(s, p) > r);
  event(m, "nova", p, { from: p.id, r });
}
function chain(m, p, count, power) {
  const seen = new Set();
  let o = p;
  for (let i = 0; i < count; i++) {
    const f = nearest(m.foes, o, seen);
    if (!f || (i && dist(f, o) > 267)) break;
    event(m, "arc", o, { from: p.id, x2: Math.round(f.x), y2: Math.round(f.y) });
    strike(m, p, f, i ? power * 0.76 : power);
    seen.add(f);
    o = f;
  }
}
function missile(m, owner, o, a, v, power, ice = 0, group = 0) {
  m.shots.push({
    id: ++m.serial,
    owner,
    x: o.x,
    y: o.y,
    vx: v * Math.cos(a),
    vy: v * Math.sin(a),
    power,
    ice,
    group,
    hits: [],
    life: 1.96,
  });
}
function zone(m, p, f, r, power, delay, count = 1) {
  m.zones.push({
    id: ++m.serial,
    owner: p.id,
    x: Math.round(f.x),
    y: Math.round(f.y),
    fire: count === 1,
    r,
    left: delay,
    count,
    power,
  });
}
function cast(m, p, i) {
  const f = nearest(m.foes, p);
  const a = p.input.a ?? (f ? angle(p, f) : p.face);
  const { slots, ranks, weapon } = p.build;
  const id = slots[i - 5],
    rank = ranks[id];
  if (i >= 5 && (id < 0 || !rank)) return;
  if (i !== 3 && i !== 4 && !f) return;
  p.face = a;
  p.cd[i] = p.times[i];
  p.queue[i] = 0;
  if (i === 4) {
    const { x, y } = p.input,
      d = Math.hypot(x, y);
    p.dx = d ? x / d : Math.cos(a);
    p.dy = d ? y / d : Math.sin(a);
    p.dash = 0.16;
    event(m, "dash", p, { from: p.id, a: round(Math.atan2(p.dy, p.dx)) });
  } else if (i === 3) {
    for (const q of m.players)
      if (alive(q) && dist(p, q) <= shieldRadius) q.guard = Math.max(q.guard, 1.65);
    event(m, "guard", p, { from: p.id });
    event(m, "ward", p, { from: p.id, r: shieldRadius });
  } else if (i === 0) {
    if (weapon === 0) {
      missile(m, p.id, p, a, 752, 15);
      event(m, "bolt", p, { from: p.id });
    } else if (weapon === 1) chain(m, p, 3, 19);
    else zone(m, p, f, 82, 26, 0.26);
  } else if (i === 1) blast(m, p, 172, 25, 1.15);
  else if (i === 2) {
    const targets = m.foes
      .filter((q) => alive(q) && !q.veil)
      .sort((a, b) => dist(a, p) - dist(b, p))
      .slice(0, 3);
    for (const target of targets) zone(m, p, target, 89, 35, 0.43);
  } else {
    if (id === 1) {
      const length = Math.min(305, dist(p, f) + 39);
      // Clip the blade to the room, without moving the caster. Damage
      // and the cut event use the same segment for both equipped slots.
      const end = { x: p.x + Math.cos(a) * length, y: p.y + Math.sin(a) * length };
      bound(end);
      const dx = end.x - p.x,
        dy = end.y - p.y;
      let hit = false;
      for (const enemy of m.foes) {
        if (!alive(enemy) || enemy.veil) continue;
        const x = enemy.x - p.x,
          y = enemy.y - p.y;
        const u = clamp((x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
        if (Math.hypot(x - dx * u, y - dy * u) <= enemy.radius + 44) {
          strike(m, p, enemy, 32 + rank * 21);
          hit = true;
        }
      }
      event(m, "cut", p, { from: p.id, x2: round(end.x), y2: round(end.y) });
      if (hit) p.hp = Math.min(p.max, p.hp + Math.ceil(p.max * 0.06));
      p.spawn = Math.max(0.28, p.spawn);
    } else if (id === 2) zone(m, p, f, 133, 57 + 31 * rank, 0.39);
    else if (id === 6) {
      const group = ++m.serial;
      for (let k = -2; k <= 2; k++) missile(m, p.id, p, a + k * 0.19, 626, 24 + 12 * rank, 1.5, group);
      event(m, "fan", p, { from: p.id });
    } else if (id === 7) blast(m, p, 220, 23 + 14 * rank, 2 + rank * 0.5);
    else if (id === 11) chain(m, p, 6 + 6 * rank, 28 + 17 * rank);
    else if (id === 12) zone(m, p, f, 141, 19 + 10 * rank, 0.18, 3);
    if (ranks[9]) p.guard = Math.max(p.guard, 1.4);
    if (ranks[14]) for (const j of [1, 2, 3, 5, 6]) if (i !== j) p.cd[j] = Math.max(0, p.cd[j] - 1.5);
  }
}

function walk(m, p) {
  if (!alive(p)) return;
  for (const k of ["spawn", "flash", "guard", "dash", "slow"]) p[k] = Math.max(0, p[k] - dt);
  const active = p.connected && p.input && m.seconds - p.lastInput < 0.6;
  if (active && !p.dash) {
    const { x, y } = p.input;
    if (x || y) p.face = Math.atan2(y, x);
    const shift = dt * 216 * (1 + p.build.stats.speed / 100) * (p.slow ? 0.62 : 1);
    p.x += x * shift;
    p.y += y * shift;
    bound(p);
  }
  for (const i of [4, 3, 1, 2, 5, 6, 0]) {
    p.cd[i] = Math.max(0, p.cd[i] - dt);
    if (active && !p.dash && !p.cd[i] && (p.queue[i] > 0 || (!i && p.input.fire))) cast(m, p, i);
    p.queue[i] = Math.max(0, p.queue[i] - dt);
  }
  if (p.dash) {
    p.x += p.dx * dt * 820;
    p.y += p.dy * dt * 820;
    bound(p);
  }
}

function revive(m) {
  for (const p of m.players) {
    if (alive(p)) continue;
    const helper = m.players.find((q) => alive(q) && q.connected && dist(p, q) <= q.rescue);
    p.reviving = helper ? p.reviving + dt / 1.6 : Math.max(0, p.reviving - 1.25 * dt);
    if (helper && p.reviving >= 1) {
      helper.rescues++;
      p.hp = Math.ceil(p.max * 0.55);
      p.spawn = 2.2;
      p.reviving = 0;
      event(m, "spawn", p, { from: p.id, by: helper.id });
    }
  }
}
function mark(m, o, r, power, left, kind = "ring", a = 0) {
  m.traps.push({
    id: ++m.serial,
    kind,
    x: Math.round(o.x),
    y: Math.round(o.y),
    r,
    power,
    left,
    duration: left,
    a,
  });
}
function enemy(m, f) {
  if (!alive(f)) return;
  f.flash = Math.max(0, f.flash - dt);
  if (f.ice > 0) {
    f.ice = Math.max(0, f.ice - dt);
    return;
  }
  const target = nearest(m.players, f);
  if (!target) return;
  const d = dist(f, target),
    a = angle(f, target),
    boss = f.kind === 4;
  f.face = a;
  if (f.veil) {
    if (m.foes.some((q) => q.keeper && alive(q))) return;
    f.veil = false;
    event(m, "break", f);
  }
  f.wind = Math.max(0, f.wind - dt);
  f.cd = Math.max(0, f.cd - dt);
  if (f.wind > 0) return;
  const ranged = f.kind === 1;
  const reach = boss ? 119 : ranged ? 287 : f.radius + 21;
  const step = dt * f.speed * (f.angry ? 1.38 : 1);
  const stride = d > reach ? step : ranged && d < 161 ? -step : 0;
  f.x += Math.cos(a) * stride;
  f.y += Math.sin(a) * stride;
  // Separate the pack instead of stacking every attacker on one pixel.
  if (!boss)
    for (const q of m.foes) {
      if (q === f || !alive(q)) continue;
      const k = dist(q, f) || 1;
      const force = Math.min(72, (f.radius + q.radius - k) * 5) * dt;
      if (force > 0) {
        f.x += ((f.x - q.x) / k) * force;
        f.y += ((f.y - q.y) / k) * force;
      }
    }
  bound(f);
  if (f.cd > 0) return;
  if (boss) {
    const move = f.turn++ % 3;
    f.cd = (f.angry ? 1.65 : 2.25) * (m.abyss ? 0.75 : 1);
    if (move === 0) {
      for (const q of m.players) if (alive(q)) mark(m, q, 78, 22, 1.15);
      f.wind = 0.6;
    } else if (move === 1) {
      mark(m, f, 202, 28, 0.96, "sweep", a);
      f.wind = 0.96;
    } else {
      const n = (f.angry ? 14 : 10) + (m.abyss ? 4 : 0);
      for (let i = 0; i < n; i++) missile(m, 0, f, a + (i * tau) / n, 163, 12);
    }
  } else if (ranged) {
    f.cd = 2.3;
    missile(m, 0, f, a, 205, 9, 1.05);
    f.wind = 0.26;
  } else if (d <= reach + 9) {
    const brute = f.kind === 3;
    mark(m, f, brute ? 91 : 58, brute ? 14 : 6, brute ? 0.86 : 0.58, "claw");
    f.cd = brute ? 2.5 : 2.1;
    f.wind = brute ? 0.86 : 0.58;
  }
}

function ordnance(m) {
  for (const s of m.shots) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 19 || s.x > 941 || s.y < 53 || s.y > 523) s.life = 0;
    if (!s.owner) {
      for (const q of m.players)
        if (alive(q) && dist(q, s) <= 23) {
          const hp = q.hp;
          hurt(m, q, s.power);
          if (s.ice && q.hp < hp) q.slow = Math.max(q.slow, s.ice);
          s.life = 0;
          break;
        }
      continue;
    }
    const p = m.players.find((q) => q.id === s.owner);
    if (!p) {
      s.life = 0;
      continue;
    }
    for (const f of m.foes) {
      if (!alive(f) || dist(s, f) > f.radius + 8 || s.hits.includes(f.id)) continue;
      s.hits.push(f.id);
      if (!s.group || f.lastFan !== s.group) {
        strike(m, p, f, s.power, s.ice);
        if (s.group) f.lastFan = s.group;
      }
      if (!s.ice && s.hits.length >= 3) {
        s.life = 0;
        break;
      }
    }
  }
  m.shots = m.shots.filter((s) => s.life > 0);
  for (const z of m.zones) {
    z.left -= dt;
    if (z.left > 0) continue;
    const p = m.players.find((q) => q.id === z.owner);
    if (p) for (const f of m.foes) if (alive(f) && dist(z, f) <= z.r + f.radius) strike(m, p, f, z.power);
    event(m, z.fire ? "fire" : "shock", z, { from: z.owner, r: z.r });
    z.left = 0.46;
    z.count--;
  }
  m.zones = m.zones.filter((z) => z.count > 0);
  for (const z of m.traps) {
    z.left -= dt;
    if (z.left > 0) continue;
    for (const q of m.players) {
      if (!alive(q) || dist(z, q) > z.r) continue;
      if (z.kind === "sweep" && Math.cos(angle(z, q) - z.a) < -0.25) continue;
      hurt(m, q, z.power);
    }
    event(m, "eruption", z, { type: z.kind, r: z.r, a: round(z.a) });
  }
  m.traps = m.traps.filter((z) => z.left > 0);
}

export function advanceRaid(m) {
  if (m.phase === "ended" || m.phase === "clear") return;
  m.seconds = ++m.tick * dt;
  m.events = m.events.filter((e) => m.seconds - e.t < 0.65);
  if (m.phase !== "play") {
    m.delay = Math.max(0, m.delay - dt);
    if (m.delay > 0) return;
    m.phase = "play";
    for (const f of m.foes) event(m, "portal", f, { type: f.kind });
  }
  m.elapsed += dt;
  m.left = Math.max(0, rules.duration - m.elapsed);
  for (let i = 0; i < m.players.length; i++) walk(m, m.players[(m.tick + i) % m.players.length]);
  for (const f of m.foes) enemy(m, f);
  if (m.abyss && (m.hazard -= dt) <= 0) {
    // In the abyss a delayed eruption targets every other hero. It is
    // announced in the same coordinate system as the king's attacks.
    m.players.forEach((q, i) => {
      if (alive(q) && (i + Math.floor(m.elapsed / 3)) % 2 === 0) mark(m, q, 68, 16, 1.25);
    });
    m.hazard = 3;
  }
  ordnance(m);
  m.foes = m.foes.filter(alive);
  if (!m.players.some(alive)) return end(m, "wipe");
  if (!m.left) return end(m, "time");
  revive(m);
  if (m.stage === 2 ? !m.foes.some((f) => f.kind === 4) : !m.foes.length) {
    if (m.stage < 2 && m.pack + 1 < m.packs) {
      m.pack++;
      spawnWave(m);
    } else {
      m.phase = "clear";
      m.cleared = m.stage + 1;
    }
  }
}

export function raidView(m) {
  const snapshot = core.view(m);
  snapshot.players.forEach((p, i) => {
    const q = m.players[i];
    // Send only the rendered appearance, active slot IDs, HP and public stats.
    Object.assign(p, {
      max: q.max,
      level: q.build.level,
      weapon: q.build.weapon,
      outfit: q.build.outfit,
      slots: q.build.slots,
      reviving: round(q.reviving),
      rescues: q.rescues,
      connected: q.connected,
      rescue: Math.round(q.rescue),
    });
  });
  return {
    ...snapshot,
    coop: true,
    abyss: m.abyss,
    outcome: m.outcome,
    stage: m.stage,
    pack: m.pack,
    packs: m.packs,
    cleared: m.cleared,
    delay: round(m.delay),
    foes: m.foes.map((f) => ({
      id: f.id,
      x: round(f.x),
      y: round(f.y),
      kind: f.kind,
      hp: f.hp,
      max: f.max,
      face: round(f.face),
      ice: round(f.ice),
      flash: round(f.flash),
      wind: round(f.wind),
      angry: f.angry,
      keeper: f.keeper,
      veil: f.veil,
    })),
    traps: m.traps.map(({ id, kind, x, y, r, left, duration, a }) => ({
      id,
      kind,
      x,
      y,
      r,
      left: round(left),
      duration,
      a: round(a),
    })),
  };
}
