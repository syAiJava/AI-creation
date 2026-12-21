// Run against the actual unpacked server, including the generated shared rules.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
const { SquadGame } = await import(pathToFileURL(resolve(process.argv[2], "server/zone-game.mjs")));
const api = process.argv[3] + "/api/siege";
const members = [1, 2, 3, 4].map((id) => ({ id, name: "队员" + id, gun: id - 1 }));
const game = new SquadGame(members, "surge", 150);
for (let i = 0; i < 15000; i++) {
  if (i % 6 === 0)
    for (const s of members) game.command(s.id, { wave: game.wave, seq: i + 1, lock: "head", auto: true });
  game.step(1 / 60, 1);
  if (i % 5 === 0) game.snapshot(1);
  if (game.mode === "upgrade") {
    for (const m of members) assert(game.vote(m.id, m.id % 2 ? 0 : 1, game.wave));
    const perk = game.options[0].id;
    game.step(1 / 60, 1);
    assert(game.perks.has(perk)); // owner wins a tied vote
  }
  if (game.mode === "won" || game.mode === "dead") break;
}
assert.equal(game.mode, "won");
assert.equal(game.kills, 1000);
assert.equal(
  game.crew.reduce((n, p) => n + p.kills, 0),
  game.kills,
);
assert.equal(
  game.crew.reduce((n, p) => n + p.heads, 0),
  game.heads,
);
assert(game.crew.every((m) => m.shots > 0 && m.kills > 0));
console.log("PASS all four weapons, six shared waves, team votes, 1,000 kills credited exactly once");

const pair = new SquadGame(members.slice(0, 2), "classic", 7);
pair.delay = 0;
const [one, two] = pair.crew;
function down(s) {
  pair.use(s);
  s.p.invul = 0;
  pair.damage(200, 0, 0);
}
down(one);
assert.equal(one.p.hp, 0);
assert.equal(pair.mode, "play");
for (let i = 0; i < 155; i++) pair.step(1 / 60, 1);
assert.equal(two.revives, 1);
assert.equal(one.p.hp, 85);
assert.equal(pair.nearestPlayer(two.p.x, two.p.z), two.p);
down(two);
down(one);
assert.equal(pair.mode, "dead");
console.log("PASS nearest-player targeting, downed operator, proximity rescue and squad wipe");

async function send(user, op, data = {}, status = 200) {
  const res = await fetch(api, {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      ...(user?.token ? { Authorization: "Bearer " + user.token } : {}),
    },
    body: JSON.stringify({ op, generation: user?.generation, ...data }),
  });
  assert.equal(res.status, status, op);
  const result = await res.json();
  if (op !== "host" && op !== "join") assert(!JSON.stringify(result).includes('"token"'));
  return result;
}
async function listen(u) {
  const abort = new AbortController();
  const res = await fetch(api, {
    method: "POST",
    signal: abort.signal,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + u.token },
    body: JSON.stringify({ op: "stream" }),
  });
  assert.equal(res.status, 200);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  const chan = { abort, room: null, frame: null, history: new Map() };
  u.chan = chan;
  (async () => {
    let text = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) return;
      const rows = (text + value).split("\n");
      text = rows.pop();
      for (const row of rows) {
        assert(!row.includes(u.token));
        const obj = JSON.parse(row);
        if (obj.kind === "welcome") {
          u.generation = obj.generation;
          chan.welcome = true;
        } else if (obj.kind === "room") chan.room = obj;
        else if (obj.kind === "world") {
          chan.frame = obj;
          chan.history.set(obj.state.clock, row);
        } else chan.ended = obj.kind;
      }
    }
  })().catch((e) => {
    if (!abort.signal.aborted) chan.error = e;
  });
  await until(() => chan.welcome && chan.room, "connect");
}
const users = [];
async function until(check, label) {
  const start = performance.now();
  while (!check()) {
    for (const u of users) if (u.chan?.error) throw u.chan.error;
    if (performance.now() - start > 12000) throw new Error(label);
    await delay(25);
  }
}
const privateRoom = await send(null, "host", { name: "队长", private: true, mode: "classic" });
assert(!(await send(null, "list")).rooms.some((r) => r.code === privateRoom.room.code));
await send(null, "join", { code: privateRoom.room.code, name: "朋友", ticket: "expired" }, 404);
await send(privateRoom, "leave", { generation: 0 });
assert.equal((await send(privateRoom, "ping", {}, 401)).error, "expired");
await send(null, "host", { name: "<html>", mode: "surge" }, 400);
const booking = { name: "重试", mode: "classic", attempt: "a".repeat(48) };
await send(null, "host", { ...booking, attempt: "bad" }, 400);
const [original, duplicate] = await Promise.all([send(null, "host", booking), send(null, "host", booking)]);
assert.deepEqual(duplicate, original);
assert(!JSON.stringify(original).includes(booking.attempt));
const guest = { name: "同伴", code: original.room.code, attempt: "b".repeat(48) };
await send(null, "join", { ...guest, attempt: booking.attempt }, 409);
const seated = await send(null, "join", guest);
assert.deepEqual(await send(null, "join", guest), seated);
assert.equal(seated.room.count, 2);
assert(!JSON.stringify(seated).includes(guest.attempt));
await send(null, "join", { ...guest, code: "BAD" }, 409);
await listen(seated);
try {
  assert.equal((await send(null, "join", guest, 409)).error, "seated");
  assert(!JSON.stringify(seated.chan.room).includes(guest.attempt));
  assert.equal(seated.chan.room.count, 2);
  await send(seated, "leave");
  await send(original, "leave", { generation: 0 });
} finally {
  seated.chan.abort.abort();
}
console.log("PASS retry lost admission replies without duplicate rooms or seats, reject reused connected seats");
const captain = await send(null, "host", { ...members[0], mode: "surge", title: "北区救援" });
users.push(captain);
const { code, ticket } = captain.room;
try {
  await listen(captain);
  assert((await send(null, "list")).rooms.some((r) => r.code === code && r.count === 1));
  await send(captain, "start", {}, 409);
  for (const member of members.slice(1)) {
    const u = await send(null, "join", { ...member, code, ticket });
    users.push(u);
    await listen(u);
  }
  const [, second, third, fourth] = users;
  assert.equal((await send(null, "join", { name: "第五名", code }, 409)).error, "full");
  await send(second, "start", {}, 403);
  await send(captain, "start", {}, 409);
  for (const u of users.slice(1)) await send(u, "ready", { ready: true });
  await send(captain, "start");
  await until(() => users.every((u) => u.chan.frame?.actors.length === 4), "opening frame");
  assert.equal((await send(null, "join", { name: "迟到", code }, 409)).error, "playing");
  const input = (u, seq, extra = {}) =>
    send(u, "input", { wave: 1, round: 1, seq, lock: "head", auto: true, ...extra });
  await input(second, 3, { hp: 3000, kills: 300, gun: 2, x: 1000, actions: [[1, "dash"]] });
  await input(second, 2, { x: -1, actions: [[2, "g2"]] });
  await until(() => second.chan.frame.actors[1].seq === 3, "ordered inputs");
  const actor = second.chan.frame.actors[1];
  assert.equal(actor.ack, 1);
  assert.equal(actor.kills, 0);
  assert.equal(actor.p[5], 100000);
  assert.equal(actor.p[7], 1000);
  const old = fourth.chan;
  old.abort.abort();
  await until(() => !captain.chan.frame.actors[3].connected, "disconnect");
  await listen(fourth);
  await until(() => fourth.chan.frame?.actors[3].connected, "reconnect");
  await send(fourth, "ready", { generation: fourth.generation - 1 }, 409);
  for (let seq = 4; seq <= 44; seq++) {
    await Promise.all(users.map((u) => input(u, seq)));
    if (users.every((u) => u.chan.frame.state.kills >= 8 && u.chan.frame.actors.every((a) => a.shots > 0)))
      break;
    await delay(150);
  }
  const common = [...captain.chan.history.keys()]
    .reverse()
    .find((time) => time > 0 && users.every((u) => u.chan.history.has(time)));
  assert(common > 0);
  const reference = captain.chan.history.get(common);
  for (const u of users) assert.equal(u.chan.history.get(common), reference);
  const shared = JSON.parse(reference);
  assert(shared.state.kills >= 8 && shared.actors.every((a) => a.shots > 0));
  assert.equal(
    shared.state.kills,
    shared.actors.reduce((n, p) => n + p.kills, 0),
  );
  await send(captain, "leave");
  await until(
    () => third.chan.room.owner === second.id && third.chan.frame.actors[0].connected === false,
    "migration",
  );
  console.log(
    "PASS public/private rooms, 4 streams, reject 5th, readiness, authoritative input, reconnect, identical battle frames, owner transfer",
  );
} finally {
  for (const u of users) {
    if (!u.chan?.ended) await send(u, "leave").catch(() => {});
    u.chan?.abort.abort();
  }
}
assert(!(await send(null, "list")).rooms.some((r) => r.code === code));
