// One fixed-step ruleset. The server owns network matches. The same rules run
// locally only for training, so practicing doesn't require a connection.
const arenaCore = (() => {
  const step = 1 / 60,
    duration = 90,
    goal = 3,
    maxHP = 120;
  const styles = [
    {
      name: "赤刃",
      color: "#f3936b",
      role: "突进 · 汲血",
      spells: ["断罪斩", "陨火"],
    },
    {
      name: "凛霜",
      color: "#87d5ec",
      role: "减速 · 控场",
      spells: ["冰矛齐射", "霜狱"],
    },
    {
      name: "幽雷",
      color: "#b9a0f3",
      role: "连电 · 布阵",
      spells: ["魂链", "雷牢"],
    },
  ];
  const kits = [
    [
      "突进 215 距离，沿途造成 28 伤害，命中恢复 8 生命",
      "标记最近敌人脚下，0.65 秒后造成 38 范围伤害",
    ],
    [
      "扇形射出五根冰矛，命中造成 21 伤害并减速，每人限中一次",
      "冻结周围敌人 0.7 秒，造成 24 伤害并消除附近飞弹",
    ],
    [
      "连锁打击 365 距离内的敌人，首个目标受到 22 伤害，再跳跃两次",
      "在敌人脚下召唤雷阵，连续打击三次，每次造成 14 伤害",
    ],
  ];
  const spawns = [
    [160, 270],
    [800, 270],
    [480, 112],
    [480, 438],
  ];
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const round = (n) => Math.round(n * 100) / 100;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const validStyle = (n) => Number.isInteger(n) && n >= 0 && n < styles.length;
  const cds = [
    [0.34, 4.1, 6.3, 7, 2.3],
    [0.34, 3.3, 6, 7, 2.3],
    [0.34, 3.25, 6.5, 7, 2.3],
  ];
  function fresh(slot) {
    const [x, y] = spawns[slot];
    return {
      x,
      y,
      hp: maxHP,
      face: Math.atan2(270 - y, 480 - x),
      dash: 0,
      guard: 0,
      slow: 0,
      ice: 0,
      respawn: 0,
      flash: 0,
      spawn: 0,
      cd: [0, 0, 0, 0, 0],
      queue: [0, 0, 0, 0, 0],
    };
  }
  function make(roster) {
    const players = roster.map(({ id, name, style }, slot) => ({
      id,
      name,
      style,
      slot,
      ...fresh(slot),
      kills: 0,
      deaths: 0,
      damage: 0,
      input: null,
      seq: 0,
      taps: [0, 0, 0, 0, 0],
      lastInput: -10,
    }));
    return {
      players,
      tick: 0,
      seconds: 0,
      phase: "countdown",
      left: 3,
      winner: null,
      events: [],
      shots: [],
      zones: [],
      serial: 0,
    };
  }
  // Only normalized controls cross the wire. Monotone press counters keep
  // short taps alive when two HTTP input updates arrive out of order.
  function command(m, p, v) {
    if (
      !p ||
      !v ||
      !Number.isSafeInteger(v.n) ||
      v.n < 1 ||
      ![v.x, v.y].every((n) => Number.isFinite(n) && Math.abs(n) <= 1) ||
      !(v.a === null || (Number.isFinite(v.a) && Math.abs(v.a) <= Math.PI)) ||
      typeof v.fire !== "boolean" ||
      !Array.isArray(v.taps) ||
      v.taps.length !== p.taps.length ||
      !v.taps.every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      return false;
    if (v.n <= p.seq) return true;
    const length = Math.max(1, Math.hypot(v.x, v.y));
    p.input = { x: v.x / length, y: v.y / length, a: v.a, fire: v.fire };
    p.seq = v.n;
    p.lastInput = m.seconds;
    for (let i = 0; i < p.taps.length; i++) {
      if (v.taps[i] > p.taps[i] && m.phase === "play" && p.hp > 0)
        p.queue[i] = 0.18;
      p.taps[i] = Math.max(p.taps[i], v.taps[i]);
    }
    return true;
  }
  function event(m, kind, o, extra = {}) {
    m.events.push({
      id: ++m.serial,
      t: round(m.seconds),
      kind,
      x: round(o.x),
      y: round(o.y),
      ...extra,
    });
  }
  function closest(m, p) {
    let target = null,
      best = Infinity;
    for (const enemy of m.players) {
      if (enemy === p || enemy.hp <= 0) continue;
      const d = dist(p, enemy);
      if (d < best) {
        best = d;
        target = enemy;
      }
    }
    return target;
  }
  function harm(m, p, q, power, kind = "") {
    if (q.hp <= 0 || q.dash > 0 || q.spawn > 0 || q.guard > 0) return false;
    const damage = Math.min(power, q.hp);
    q.hp -= damage;
    p.damage += damage;
    q.flash = 0.125;
    if (kind === "slow") q.slow = 1.5;
    if (kind === "ice") q.ice = 0.7;
    event(m, "hit", q, { power: damage, from: p.id, to: q.id });
    if (!q.hp) {
      q.deaths++;
      p.kills++;
      q.respawn = 2.5;
      event(m, "kill", q, { from: p.id, to: q.id });
    }
    return true;
  }
  function limit(p) {
    p.x = clamp(p.x, 45, 915);
    p.y = clamp(p.y, 70, 495);
  }
  function cast(m, p, i) {
    const target = closest(m, p);
    const aim = p.input.a ?? (target ? angle(p, target) : p.face);
    const dx = Math.cos(aim),
      dy = Math.sin(aim);
    if (i === 4) {
      const { x, y } = p.input;
      const d = Math.hypot(x, y);
      p.dx = d ? x / d : dx;
      p.dy = d ? y / d : dy;
      p.dash = 0.15;
      event(m, "dash", p, { from: p.id, a: round(Math.atan2(p.dy, p.dx)) });
    } else if (i === 3) {
      p.guard = 1.15;
      event(m, "guard", p, { from: p.id });
    } else {
      p.spawn = 0;
      p.face = aim;
      if (i === 0 || (p.style === 1 && i === 1)) {
        const fan = i === 1;
        const group = ++m.serial;
        for (let k = fan ? -2 : 0; k <= (fan ? 2 : 0); k++) {
          const a = aim + 0.177 * k,
            speed = fan ? 495 : 610;
          m.shots.push({
            id: ++m.serial,
            group,
            owner: p.id,
            x: p.x,
            y: p.y,
            vx: speed * Math.cos(a),
            vy: speed * Math.sin(a),
            ice: fan,
            life: 1.7,
          });
        }
        event(m, fan ? "fan" : "bolt", p, { from: p.id, a: round(aim) });
      } else if (i === 1 && p.style === 0) {
        const start = { x: p.x, y: p.y };
        p.x += dx * 215;
        p.y += dy * 215;
        limit(p);
        let hit = false;
        for (const q of m.players) {
          if (q === p) continue;
          const d = clamp(
            (q.x - start.x) * dx + (q.y - start.y) * dy,
            0,
            dist(start, p),
          );
          if (
            Math.hypot(q.x - start.x - dx * d, q.y - start.y - dy * d) < 52 &&
            harm(m, p, q, 28)
          )
            hit = true;
        }
        if (hit) p.hp = Math.min(maxHP, p.hp + 8);
        event(m, "cut", start, { from: p.id, x2: round(p.x), y2: round(p.y) });
      } else if (i === 1) {
        let from = p;
        const chain = new Set([p]);
        for (let j = 0; j < 3; j++) {
          const q = m.players
            .filter((f) => !chain.has(f) && f.hp > 0)
            .sort((a, b) => dist(a, from) - dist(b, from))[0];
          if (!q || dist(from, q) > (j ? 205 : 365)) break;
          event(m, "arc", from, { from: p.id, x2: round(q.x), y2: round(q.y) });
          harm(m, p, q, j ? 14 : 22);
          from = q;
          chain.add(q);
        }
        if (chain.size === 1) event(m, "miss", p, { from: p.id });
      } else if (p.style === 1) {
        for (const q of m.players)
          if (q !== p && dist(q, p) <= 178) harm(m, p, q, 24, "ice");
        m.shots = m.shots.filter((s) => s.owner === p.id || dist(s, p) > 178);
        event(m, "nova", p, { from: p.id, r: 178 });
      } else {
        const center = target || p;
        const fire = p.style === 0;
        m.zones.push({
          id: ++m.serial,
          owner: p.id,
          x: center.x,
          y: center.y,
          r: fire ? 105 : 135,
          fire,
          left: fire ? 0.65 : 0.42,
          count: fire ? 1 : 3,
        });
      }
    }
    p.cd[i] = cds[p.style][i];
    p.queue[i] = 0;
  }
  function walk(m, p) {
    if (p.hp <= 0) {
      p.respawn -= step;
      if (p.respawn <= 0) {
        // Re-enter at the point furthest from all living opponents.
        const enemies = m.players.filter((q) => q !== p && q.hp > 0);
        const clearance = ([x, y]) =>
          Math.min(...enemies.map((q) => dist({ x, y }, q)), 10000);
        const slot = spawns
          .map((pos, i) => [clearance(pos), i])
          .sort((a, b) => b[0] - a[0])[0][1];
        Object.assign(p, fresh(slot), { spawn: 1.6 });
        event(m, "spawn", p, { from: p.id });
      }
      return;
    }
    for (const k of ["ice", "slow", "guard", "dash", "spawn", "flash"])
      p[k] = Math.max(0, p[k] - step);
    const active = p.input && m.seconds - p.lastInput <= 0.6 && p.ice <= 0;
    if (active && !p.dash) {
      const x = p.input.x,
        y = p.input.y;
      if (x || y) p.face = Math.atan2(y, x);
      const speed = step * (p.slow ? 100 : 220);
      p.x += x * speed;
      p.y += y * speed;
      limit(p);
    }
    for (const i of [4, 3, 1, 2, 0]) {
      p.cd[i] = Math.max(0, p.cd[i] - step);
      if (
        active &&
        !p.dash &&
        !p.cd[i] &&
        (p.queue[i] > 0 || (!i && p.input.fire))
      )
        cast(m, p, i);
      p.queue[i] = Math.max(0, p.queue[i] - step);
    }
    if (p.dash) {
      p.x += p.dx * step * 895;
      p.y += p.dy * step * 895;
      limit(p);
    }
  }
  function end(m, forced) {
    const ranks = [...m.players].sort(
      (a, b) => b.kills - a.kills || b.damage - a.damage,
    );
    const [a, b] = ranks;
    m.winner =
      forced ??
      (b && a.kills === b.kills && a.damage === b.damage
        ? null
        : (a?.id ?? null));
    m.phase = "ended";
  }
  function advance(m) {
    if (m.phase === "ended") return;
    m.seconds = ++m.tick * step;
    m.left = Math.max(
      0,
      (m.phase === "countdown" ? 3 : duration + 3) - m.seconds,
    );
    if (m.phase === "countdown") {
      if (m.tick < 180) return;
      m.phase = "play";
      m.left = duration;
    }
    m.events = m.events.filter((e) => m.seconds - e.t < 0.65);
    // Rotate priority for actions that resolve on exactly the same tick.
    for (let n = 0; n < m.players.length; n++)
      walk(m, m.players[(m.tick + n) % m.players.length]);
    for (const s of m.shots) {
      s.life -= step;
      s.x += s.vx * step;
      s.y += s.vy * step;
      if (s.x < 22 || s.y < 36 || s.x > 938 || s.y > 518) s.life = 0;
      const p = m.players.find((q) => q.id === s.owner);
      if (!p) {
        s.life = 0;
        continue;
      }
      for (const q of m.players) {
        if (q === p || q.hp <= 0 || dist(s, q) > 21) continue;
        if (!s.ice || q.lastFan !== s.group) {
          harm(m, p, q, s.ice ? 21 : 12, s.ice ? "slow" : "");
          if (s.ice) q.lastFan = s.group;
        }
        s.life = 0;
        break;
      }
    }
    m.shots = m.shots.filter((s) => s.life > 0);
    for (const z of m.zones) {
      z.left -= step;
      if (z.left > 0) continue;
      const p = m.players.find((q) => q.id === z.owner);
      if (p)
        for (const q of m.players)
          if (p !== q && dist(z, q) <= z.r) harm(m, p, q, z.fire ? 38 : 14);
      event(m, z.fire ? "fire" : "shock", z, { from: z.owner, r: z.r });
      z.count--;
      z.left = 0.46;
    }
    m.zones = m.zones.filter((z) => z.count > 0);
    if (m.left <= 0 || m.players.some((p) => p.kills >= goal)) end(m);
  }
  function view(m) {
    const players = m.players.map((p) => ({
      id: p.id,
      slot: p.slot,
      name: p.name,
      style: p.style,
      x: round(p.x),
      y: round(p.y),
      hp: p.hp,
      face: round(p.face),
      kills: p.kills,
      deaths: p.deaths,
      damage: p.damage,
      cd: p.cd.map(round),
      guard: round(p.guard),
      dash: round(p.dash),
      slow: round(p.slow),
      ice: round(p.ice),
      flash: round(p.flash),
      spawn: round(p.spawn),
      respawn: round(p.respawn),
    }));
    const shots = m.shots.map((s) => ({
      id: s.id,
      x: round(s.x),
      y: round(s.y),
      vx: Math.round(s.vx),
      vy: Math.round(s.vy),
      owner: s.owner,
      ice: s.ice,
    }));
    const zones = m.zones.map((z) => ({
      ...z,
      x: round(z.x),
      y: round(z.y),
      left: round(z.left),
    }));
    return {
      phase: m.phase,
      t: round(m.seconds),
      left: round(m.left),
      players,
      shots,
      zones,
      events: m.events.slice(-32),
      winner: m.winner,
    };
  }
  return {
    make,
    command,
    event,
    advance,
    view,
    end,
    styles,
    kits,
    validStyle,
    cds,
    maxHP,
    goal,
    duration,
    step,
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = arenaCore;
