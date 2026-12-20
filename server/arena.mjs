// Private, ephemeral rooms. A room code is an invitation, never proof that
// the caller owns a seat. Co-op seats are linked through the save service.
import { randomBytes, randomInt } from "node:crypto";
import { performance } from "node:perf_hooks";
import core from "../arena-core.js";
import { createRaid, advanceRaid, finishStage, raidView } from "./raid.mjs";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const active = (m) => m && m.phase !== "ended";
const validName = (s) =>
  typeof s === "string" &&
  /^[\p{L}\p{N}_\-· ]{1,12}$/u.test(s) &&
  s.trim().length > 0;

export function createArena(json, raidSaves) {
  const rooms = new Map(),
    seats = new Map(),
    rates = new Map();
  function roomCode() {
    let code;
    do {
      code = Array.from(
        { length: 6 },
        () => alphabet[randomInt(alphabet.length)],
      ).join("");
    } while (rooms.has(code));
    return code;
  }
  function send(room) {
    const roster = room.members.map(
      ({ id, name, style, ready, stream, account }) => ({
        id,
        name,
        style,
        ready,
        online: !!stream,
        ...(account && {
          level: account.build.level,
          weapon: account.build.weapon,
          score: account.build.stats.score,
        }),
      }),
    );
    const state = {
      code: room.code,
      owner: room.members[0].id,
      round: room.round,
      coop: room.coop,
      abyss: room.abyss,
      roster,
      game: !room.match
        ? null
        : room.coop
          ? raidView(room.match)
          : core.view(room.match),
    };
    const line = JSON.stringify(state) + "\n";
    for (const member of room.members) {
      const out = member.stream;
      // A slow viewer can skip frames. Never queue an unbounded replay.
      if (!out || out.destroyed || out.writableNeedDrain) continue;
      // A private receipt contains only this character's progression. Repeat
      // it on reconnection. The shared broadcast never contains any inventory.
      const receipt = member.account?.receipt;
      if (receipt && receipt.rev !== member.sentRev) {
        out.write(JSON.stringify({ ...state, receipt }) + "\n");
        member.sentRev = receipt.rev;
      } else out.write(line);
    }
  }
  function remove(member) {
    const room = member.room;
    seats.delete(member.token);
    if (member.account) raidSaves.release(member.account);
    member.stream?.end();
    member.stream = null;
    room.members = room.members.filter((p) => p !== member);
    if (!room.members.length) {
      rooms.delete(room.code);
      return;
    }
    room.members[0].ready = true;
    const m = room.match;
    if (active(m)) {
      if (!room.coop && room.members.length === 1)
        core.end(m, room.members[0].id);
      else {
        m.players = m.players.filter((p) => p.id !== member.id);
        m.shots = m.shots.filter((s) => s.owner !== member.id);
        m.zones = m.zones.filter((z) => z.owner !== member.id);
      }
    }
    send(room);
  }
  function roomProblem(room) {
    if (room.match) return "started";
    if (room.members.length >= 4) return "full";
  }
  function add(room, data, res, owner) {
    if (room.coop !== !!owner)
      return json(res, 409, { error: room.coop ? "coopOnly" : "duelOnly" });
    if (!validName(data.name) || (!room.coop && !core.validStyle(data.style)))
      return json(res, 400, { error: "profile" });
    const error = roomProblem(room);
    if (error) return json(res, 409, { error });
    const name = data.name.trim();
    if (room.members.some((s) => s.name === name))
      return json(res, 409, { error: "duplicate" });
    const account = room.coop
      ? raidSaves.open(owner, data.rev, data.source)
      : null;
    if (account?.error) return json(res, 409, { error: account.error });
    const id = ++room.serial;
    const member = {
      id,
      room,
      name,
      style: room.coop ? 0 : data.style,
      account,
      ready: room.members.length === 0,
      stream: null,
      token: randomBytes(24).toString("hex"),
      seen: Date.now(),
      window: 0,
      count: 0,
    };
    room.members.push(member);
    rooms.set(room.code, room);
    seats.set(member.token, member);
    json(res, 200, {
      id,
      code: room.code,
      invite: room.invite,
      token: member.token,
    });
    send(room);
  }

  async function handle(req, res, ip, owner = null) {
    if (req.method !== "POST") return json(res, 405, { error: "method" });
    if (req.headers["content-type"]?.split(";")[0] !== "application/json")
      return json(res, 415, { error: "json" });
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== "null" &&
      !["http://" + req.headers.host, "https://" + req.headers.host].includes(
        origin,
      )
    )
      return json(res, 403, { error: "origin" });
    const now = Date.now();
    const member = seats.get(
      /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization || "")?.[1],
    );
    if (!member) {
      const rate = rates.get(ip) ?? { until: now + 60000, count: 0 };
      if (now >= rate.until) {
        rate.until = now + 60000;
        rate.count = 0;
      }
      rates.set(ip, rate);
      if (++rate.count > 90) return json(res, 429, { error: "rate" });
    } else {
      if (now - member.window >= 1000) {
        member.window = now;
        member.count = 0;
      }
      if (++member.count > 70) return json(res, 429, { error: "rate" });
    }
    const chunks = [];
    let length = 0,
      body;
    for await (const chunk of req) {
      if ((length += chunk.length) > 1024)
        return json(res, 413, { error: "size" });
      chunks.push(chunk);
    }
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return json(res, 400, { error: "json" });
    }
    const op = body?.op;
    if (op === "host") {
      if (rooms.size >= 64) return json(res, 503, { error: "capacity" });
      return add(
        {
          code: roomCode(),
          // A share link belongs to this specific room, even if its short
          // manual code is reissued later. It never grants control of a seat.
          invite: randomBytes(16).toString("hex"),
          members: [],
          serial: 0,
          round: 0,
          match: null,
          coop: !!owner,
          abyss: !!owner && body.abyss === true,
        },
        body,
        res,
        owner,
      );
    }
    if (op === "join" || op === "invite") {
      const room = rooms.get(body.code);
      if (!room) return json(res, 404, { error: "room" });
      if (
        (op === "invite" || body.invite !== undefined) &&
        body.invite !== room.invite
      )
        return json(res, 404, { error: "invite" });
      // Check a link without a save code before a new player creates a save.
      // Recheck the invitation and capacity on join after synchronization.
      if (op === "invite") {
        if (body.coop !== room.coop) return json(res, 404, { error: "invite" });
        const error = roomProblem(room);
        return error ? json(res, 409, { error }) : json(res, 200, { ok: true });
      }
      return add(room, body, res, owner);
    }
    if (!member || !seats.has(member.token))
      return json(res, 401, { error: "expired" });
    const room = member.room;
    member.seen = Date.now();
    if (op === "stream") {
      // Long-lived fetch stream, with credentials in a header, not in a URL.
      member.stream?.end();
      member.stream = res;
      member.sentRev = null;
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "X-Accel-Buffering": "no",
        "Cache-Control": "no-store, no-transform",
      });
      req.socket.setNoDelay(true);
      res.on("close", () => {
        if (member.stream !== res) return;
        member.stream = null;
        member.seen = Date.now();
        const p = room.match?.players.find((p) => p.id === member.id);
        if (p) {
          p.input = null;
          p.queue.fill(0);
        }
        send(room);
      });
      send(room);
      return;
    }
    if (op === "input") {
      const m = room.match;
      if (active(m) && body.round === room.round) {
        const p = m.players.find((p) => p.id === member.id);
        if (!core.command(m, p, body))
          return json(res, 400, { error: "controls" });
      }
      res.writeHead(204);
      return res.end();
    }
    if (op === "ping") return json(res, 200, { ok: true });
    if (op === "leave") {
      remove(member);
      return json(res, 200, { ok: true });
    }
    const host = room.members[0] === member;
    if (
      op === "ready" &&
      !room.match &&
      !host &&
      typeof body.ready === "boolean"
    ) {
      member.ready = body.ready;
    } else if (
      op === "style" &&
      !room.coop &&
      !room.match &&
      core.validStyle(body.style)
    ) {
      member.style = body.style;
      member.ready = host;
    } else if (op === "start" && host && !room.match) {
      if (
        room.members.length < 2 ||
        room.members.some((p) => !p.stream || !p.ready)
      )
        return json(res, 409, { error: "unready" });
      if (room.coop) {
        for (const seat of room.members) seat.account.drops = [];
        room.match = createRaid(room.members, room.abyss);
      } else room.match = core.make(room.members);
      room.round++;
      room.last = performance.now();
      room.debt = 0;
    } else if (op === "again" && host && room.match?.phase === "ended") {
      room.match = null;
      for (const seat of room.members) seat.ready = seat === member;
    } else return json(res, 409, { error: "state" });
    send(room);
    return json(res, 200, { ok: true });
  }

  // Fixed 60 Hz simulation and 20 Hz snapshots. Don't accumulate a large
  // catch-up debt when the host is asleep. Drop abandoned seats and rooms.
  const tick = setInterval(() => {
    const now = performance.now();
    for (const room of rooms.values()) {
      const m = room.match;
      if (!active(m)) continue;
      room.debt += Math.min(0.15, (now - room.last) / 1000);
      room.last = now;
      if (room.coop) {
        for (const p of m.players)
          p.connected = !!room.members.find((s) => s.id === p.id)?.stream;
        if (!m.players.some((p) => p.connected)) {
          room.debt = 0;
          continue;
        }
      }
      const last = Math.floor(m.tick / 3);
      while (room.debt >= core.step && active(m)) {
        if (room.coop) {
          advanceRaid(m);
          if (m.phase === "clear") {
            try {
              raidSaves.settle(room);
              finishStage(m, room.members);
            } catch {
              m.phase = "ended";
              m.outcome = "save";
              m.cleared = m.paid;
            }
          }
        } else core.advance(m);
        room.debt -= core.step;
      }
      if (m.phase === "ended" || Math.floor(m.tick / 3) !== last) send(room);
    }
  }, 1000 / 60);
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [ip, r] of rates) if (now > r.until) rates.delete(ip);
    for (const s of seats.values())
      if (now - s.seen > (s.stream ? 90000 : 15000)) remove(s);
    for (const room of rooms.values()) if (!active(room.match)) send(room);
  }, 2000);
  sweep.unref();
  tick.unref();
  function close() {
    clearInterval(sweep);
    clearInterval(tick);
    for (const s of seats.values()) {
      if (s.account) raidSaves.release(s.account);
      s.stream?.end();
      s.stream = null;
    }
    rooms.clear();
    seats.clear();
    rates.clear();
  }
  return { handle, close };
}
