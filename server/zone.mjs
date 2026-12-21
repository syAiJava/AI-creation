import { randomBytes, randomInt } from "node:crypto";
import { performance } from "node:perf_hooks";
import { constants, createGzip } from "node:zlib";
import { SquadGame } from "./zone-game.mjs";
import { difficulties } from "./zone-rules.mjs";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const modes = ["classic", "surge", "endless"];
const valid = (s) =>
  typeof s === "string" && !!s.trim() && /^[\p{L}\p{N}_ ·-]{1,12}$/u.test(s);
const number = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const line = (data) =>
  JSON.stringify(data, (_, v) =>
    typeof v === "number" && !Number.isInteger(v)
      ? Math.round(v * 1000) / 1000
      : v,
  ) + "\n";
const tick = 1 / 60;
const grace = 30000;

function loadout(data) {
  return {
    hero: data.hero === 1 ? 1 : 0,
    outfit: data.outfit === 1 ? 1 : 0,
    gun: number(data.gun, 3) ? data.gun : 0,
    lock: ["head", "body"].includes(data.lock) ? data.lock : "off",
  };
}
function description(r) {
  return {
    code: r.code,
    number: r.number,
    title: r.title,
    mode: r.mode,
    difficulty: r.difficulty,
    phase: r.game ? "playing" : "waiting",
    count: r.members.length,
    wave: r.game?.wave,
  };
}
function roomView(r) {
  return {
    ...description(r),
    kind: "room",
    round: r.round,
    owner: r.owner,
    private: r.private,
    ticket: r.ticket,
    result: r.result,
    members: r.members.map((m) => ({
      id: m.id,
      name: m.name,
      hero: m.hero,
      outfit: m.outfit,
      gun: m.gun,
      lock: m.lock,
      ready: m.ready,
      online: !!m.pipe,
    })),
  };
}
function deliver(m, chunk, essential = false) {
  const link = m.pipe;
  if (!link || link.res.destroyed || link.out.destroyed) return;
  if (link.out.writableNeedDrain || link.res.writableNeedDrain) {
    // Skip stale world frames. Drop a stalled connection instead of retaining
    // unbounded room changes. A reconnect always gets a fresh roster.
    if (essential) link.res.destroy();
    return;
  }
  link.out.write(chunk);
}
function broadcast(r) {
  const chunk = line(roomView(r));
  for (const m of r.members) deliver(m, chunk, true);
}
function world(r) {
  const frame = r.game.snapshot(r.round);
  frame.tick = r.ticks;
  const chunk = line(frame);
  for (const m of r.members) {
    const link = m.pipe;
    if (!link) continue;
    // A reverse proxy can accept writes while a phone is still rendering
    // seconds-old frames. Pace only that stream, never the room simulation.
    // Each snapshot stands alone. Never thin a vote or a phase transition.
    if (
      link.round === r.round &&
      frame.mode === "play" &&
      link.mode === frame.mode &&
      frame.state.wave === link.wave &&
      link.seen !== undefined
    ) {
      const lag = r.ticks - link.seen;
      const spacing = lag >= 102 ? 30 : lag >= 69 ? 15 : lag >= 48 ? 10 : 0;
      if (r.ticks - link.last < spacing) continue;
    }
    if (link.round !== r.round) link.seen = undefined;
    link.round = r.round;
    link.last = r.ticks;
    link.wave = frame.state.wave;
    link.mode = frame.mode;
    deliver(m, chunk);
  }
}
function stop(m, reason) {
  const link = m.pipe;
  if (!link) return;
  m.pipe = null;
  link.out.end(line({ kind: reason }));
}
function streamHeaders(res) {
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
}
function connect(m, req, res) {
  stop(m, "replaced");
  streamHeaders(res);
  res.setHeader("Vary", "Accept-Encoding");
  // Per-line flush is important on the HTTP-only reverse proxy as well as LAN.
  const compressed = /(?:^|,\s*)gzip(?:,|$)/i.test(
    req.headers["accept-encoding"] || "",
  );
  let out = res;
  if (compressed) {
    res.setHeader("Content-Encoding", "gzip");
    out = createGzip({ level: 1, flush: constants.Z_SYNC_FLUSH });
    out.on("error", () => res.destroy());
    out.pipe(res);
  }
  const r = m.room;
  m.pipe = { out, res };
  m.generation++;
  res.on("close", () => {
    if (out !== res) out.destroy();
    if (m.pipe?.res !== res) return;
    m.pipe = null;
    m.seen = Date.now();
    r.game?.connect(m.id, false);
    if (!r.game && m.id !== r.owner) m.ready = false;
    broadcast(r);
  });
  r.game?.connect(m.id, true);
  deliver(
    m,
    line({ kind: "welcome", id: m.id, generation: m.generation }),
    true,
  );
  broadcast(r);
  if (r.game) world(r);
}

export function createZone(json) {
  const rooms = new Map(),
    seats = new Map(),
    rates = new Map(),
    viewers = new Map();
  function publicNumber() {
    // Stable while the room is alive. Hidden rooms never reserve a display number.
    const used = new Set([...rooms.values()].map((r) => r.number));
    let n = 1;
    while (used.has(n)) n++;
    return n;
  }
  function listed(r) {
    // Preserve seats for a reconnect, but don't send newcomers to an empty room.
    return !r.private && r.members.some((m) => m.pipe);
  }
  function directory() {
    const visible = [];
    for (const r of rooms.values()) {
      if (listed(r)) visible.push(description(r));
    }
    return { rooms: visible };
  }
  function watch(res, ip) {
    // An ordinary list request remains available to older clients and as a
    // fallback when the proxy or browser can't keep a stream open.
    if (viewers.size >= 128 || [...viewers.values()].filter((v) => v.ip === ip).length >= 12)
      return json(res, 200, directory());
    streamHeaders(res);
    const last = line(directory());
    viewers.set(res, { ip, last });
    res.once("close", () => viewers.delete(res));
    res.write(last);
  }
  let keepalive = 0;
  // Coalesce joins, departures, reconnects and wave changes. Only public fields
  // enter this stream. It has no player token, roster, ticket or game snapshot.
  const updates = setInterval(() => {
    if (!viewers.size) return;
    const next = line(directory());
    keepalive = (keepalive + 1) % 24;
    for (const [res, viewer] of viewers) {
      if (viewer.last === next && keepalive) continue;
      if (res.writableNeedDrain) res.destroy();
      else if (!res.destroyed) res.write(viewer.last === next ? "\n" : next);
      viewer.last = next;
    }
  }, 250).unref();
  function code() {
    let value;
    do {
      value = Array.from(
        { length: 6 },
        () => alphabet[randomInt(alphabet.length)],
      ).join("");
    } while (rooms.has(value));
    return value;
  }
  function remove(m, reason) {
    const r = m.room;
    seats.delete(m.token);
    stop(m, reason);
    r.game?.retire(m.id);
    r.members.splice(r.members.indexOf(m), 1);
    if (!r.members.length) {
      rooms.delete(r.code);
      return;
    }
    if (m.id === r.owner) {
      const owner = r.members.find((s) => s.pipe) || r.members[0];
      r.owner = owner.id;
      owner.ready = true;
    }
    broadcast(r);
  }
  function enter(r, data, res) {
    if (r.game) return json(res, 409, { error: "playing" });
    if (r.members.length >= 4) return json(res, 409, { error: "full" });
    if (!valid(data.name)) return json(res, 400, { error: "name" });
    const id = [1, 2, 3, 4].find((n) => !r.members.some((m) => m.id === n));
    const m = {
      id,
      name: data.name.trim(),
      ...loadout(data),
      attempt: data.attempt,
      admission: data.op,
      ready: !r.members.length,
      token: randomBytes(24).toString("hex"),
      room: r,
      pipe: null,
      seen: Date.now(),
      generation: 0,
      since: 0,
      count: 0,
    };
    // Duplicate names are fine. Seat colours and stable numbers disambiguate.
    if (!r.members.length) r.owner = id;
    seats.set(m.token, m);
    rooms.set(r.code, r);
    r.members.push(m);
    broadcast(r);
    return json(res, 200, { token: m.token, id, room: roomView(r) });
  }
  function limited(m, ip, now) {
    if (m) {
      if (now - m.since >= 1000) {
        m.since = now;
        m.count = 0;
      }
      return ++m.count > 48;
    }
    let rate = rates.get(ip);
    if (!rate || now >= rate.until) {
      rate = { until: now + 60000, count: 0 };
      rates.set(ip, rate);
    }
    return ++rate.count > 150;
  }
  async function handle(req, res, ip) {
    if (req.method !== "POST") return json(res, 405, { error: "method" });
    if (req.headers["content-type"]?.split(";")[0] !== "application/json")
      return json(res, 415, { error: "json" });
    const origin = req.headers.origin;
    if (
      origin &&
      !["http://" + req.headers.host, "https://" + req.headers.host].includes(
        origin,
      )
    )
      return json(res, 403, { error: "origin" });
    const m = seats.get(
      /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization || "")?.[1],
    );
    if (limited(m, ip, Date.now())) return json(res, 429, { error: "rate" });
    let length = 0,
      data;
    const chunks = [];
    for await (const piece of req) {
      if ((length += piece.length) > 1500)
        return json(res, 413, { error: "size" });
      chunks.push(piece);
    }
    try {
      data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return json(res, 400, { error: "json" });
    }
    const op = data?.op;
    // Existing clients did not send a difficulty. Only a new host can set it.
    const difficulty =
      data?.difficulty === undefined ? "normal" : data.difficulty;
    if (
      op === "host" &&
      (typeof difficulty !== "string" ||
        !Object.hasOwn(difficulties, difficulty))
    )
      return json(res, 400, { error: "difficulty" });
    if (op === "list") return json(res, 200, directory());
    if (op === "watch") return watch(res, ip);
    if (op === "host" || op === "join") {
      if (m) return json(res, 409, { error: "seated" });
      // A gateway can lose the reply after a seat was assigned. Return that
      // seat only until its first stream connects. Never expose the retry key
      // in the roster, invitation or list. Older clients can omit it.
      if (data.attempt !== undefined) {
        if (typeof data.attempt !== "string" || !/^[a-f0-9]{48}$/.test(data.attempt))
          return json(res, 400, { error: "attempt" });
        for (const seat of seats.values()) {
          if (seat.attempt !== data.attempt) continue;
          if (
            seat.generation !== 0 ||
            seat.admission !== op ||
            seat.name !== data.name ||
            (op === "host" &&
              (difficulty !== seat.room.difficulty ||
                data.mode !== seat.room.mode)) ||
            (op === "join" && seat.room.code !== data.code) ||
            (data.ticket !== undefined && data.ticket !== seat.room.ticket)
          )
            return json(res, 409, { error: "seated" });
          return json(res, 200, { token: seat.token, id: seat.id, room: roomView(seat.room) });
        }
      }
    }
    if (op === "host") {
      if (rooms.size >= 24) return json(res, 503, { error: "capacity" });
      if (!modes.includes(data.mode)) return json(res, 400, { error: "mode" });
      if (data.title !== undefined && data.title !== "" && !valid(data.title))
        return json(res, 400, { error: "title" });
      const r = {
        code: code(),
        number: data.private === true ? undefined : publicNumber(),
        ticket: randomBytes(8).toString("hex"),
        title: data.title?.trim() || "第七行动组",
        private: data.private === true,
        mode: data.mode,
        difficulty,
        members: [],
        owner: null,
        game: null,
        result: null,
        round: 0,
        debt: 0,
        ticks: 0,
      };
      return enter(r, data, res);
    }
    if (op === "join") {
      const r = rooms.get(data.code);
      if (
        !r ||
        (data.directory === true && !listed(r)) ||
        (data.ticket !== undefined && r.ticket !== data.ticket)
      )
        return json(res, 404, { error: "missing" });
      return enter(r, data, res);
    }
    if (!m || !seats.has(m.token)) return json(res, 401, { error: "expired" });
    const r = m.room;
    m.seen = Date.now();
    if (op === "stream") return connect(m, req, res);
    if (data.generation !== m.generation)
      return json(res, 409, { error: "stale" });
    if (op === "leave") {
      remove(m, "left");
      return json(res, 200, { ok: true });
    }
    if (!m.pipe) return json(res, 409, { error: "offline" });
    if (op === "ping") return json(res, 200, { ok: true });
    if (op === "input" || op === "vote") {
      if (r.game && r.round === data.round) {
        if (op === "input") {
          r.game.command(m.id, data);
          const link = m.pipe;
          if (link.round === r.round && number(data.seen, link.last))
            link.seen = Math.max(link.seen ?? 0, data.seen);
        } else if (!r.game.vote(m.id, data.pick, data.wave))
          return json(res, 409, { error: "state" });
      }
      // A short control reply can overtake a congested streamed response.
      // Report the live position without coupling game rules to any receipt.
      if (op === "input" && data.seen !== undefined && data.round === r.round)
        return json(res, 200, { ok: true, round: r.round, tick: r.ticks, ended: !r.game });
      return json(res, 200, { ok: true });
    }
    if (r.game) return json(res, 409, { error: "playing" });
    if (op === "ready" && m.id !== r.owner) m.ready = data.ready === true;
    else if (op === "loadout") {
      Object.assign(m, loadout(data));
      m.ready = m.id === r.owner;
    } else if (op === "start" || op === "remove") {
      if (m.id !== r.owner) return json(res, 403, { error: "owner" });
      if (op === "remove") {
        const other = r.members.find((s) => s.id === data.id);
        if (!other || other === m) return json(res, 400, { error: "seat" });
        remove(other, "removed");
        return json(res, 200, { ok: true });
      }
      if (r.members.length < 2 || r.members.some((s) => !s.pipe || !s.ready))
        return json(res, 409, { error: "ready" });
      if ([...rooms.values()].filter((room) => room.game).length >= 4)
        return json(res, 503, { error: "busy" });
      r.game = new SquadGame(
        r.members,
        r.mode,
        randomInt(0x100000000),
        r.difficulty,
      );
      r.result = null;
      r.round++;
      r.ticks = r.debt = 0;
    } else return json(res, 400, { error: "op" });
    broadcast(r);
    if (r.game) world(r);
    return json(res, 200, { ok: true });
  }
  let last = performance.now();
  const loop = setInterval(() => {
    const now = performance.now(),
      elapsed = Math.min(0.15, (now - last) / 1000);
    last = now;
    for (const r of rooms.values()) {
      if (!r.game || !r.members.some((m) => m.pipe)) continue;
      r.debt += elapsed;
      let send = false;
      while (r.debt >= tick) {
        r.game.step(tick, r.owner);
        r.debt -= tick;
        // Three updates per second suffice for the stationary voting screen.
        const cadence = r.game.mode === "upgrade" ? 20 : 5;
        if (++r.ticks % cadence === 0) send = true;
        if (r.game.mode === "won" || r.game.mode === "dead") {
          r.result = r.game.summary();
          r.game = null;
          for (const m of r.members) m.ready = m.id === r.owner;
          broadcast(r);
          break;
        }
      }
      if (send && r.game) world(r);
    }
  }, 1000 / 60).unref();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, rate] of rates) if (now > rate.until) rates.delete(ip);
    for (const m of seats.values()) {
      if (now - m.seen > (m.pipe ? 90000 : grace)) remove(m, "expired");
    }
    for (const r of rooms.values()) if (!r.game) broadcast(r);
  }, 3000).unref();

  function close() {
    clearInterval(updates);
    for (const res of viewers.keys()) res.end();
    viewers.clear();
    clearInterval(loop);
    clearInterval(cleanup);
    for (const m of seats.values()) stop(m, "shutdown");
    seats.clear();
    rooms.clear();
    rates.clear();
  }
  return { handle, close };
}
