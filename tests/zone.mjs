// Run against the actual unpacked server, including the generated shared rules.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
const { SquadGame } = await import(pathToFileURL(resolve(process.argv[2], "server/zone-game.mjs")));
const { unpackEnemy } = await import(pathToFileURL(resolve(process.argv[2], "server/zone-rules.mjs")));
const api = process.argv[3] + "/api/siege";
const members = [1, 2, 3, 4].map((id) => ({ id, name: "队员" + id, gun: id - 1 }));
const game = new SquadGame(members, "surge", 150);
const totals = new Map();
const phases = new Set();
let peak = 0;
for (let i = 0; i < 27000; i++) {
  if (i % 6 === 0)
    for (const s of members) game.command(s.id, { wave: game.wave, seq: i + 1, lock: "head", auto: true });
  game.step(1 / 60, 1);
  if (i % 5 === 0) {
    const { state } = game.snapshot(1);
    totals.set(state.wave, state.waveTotal);
    const alive = game.enemies.filter((e) => !e.dead).length;
    assert.equal(state.remaining, state.queued + alive);
    assert.equal(state.goal, 4000);
    assert(state.queued >= 0 && alive <= 108);
    peak = Math.max(peak, alive);
    if (game.boss?.hp > 0) phases.add([state.wave, state.chiefStage].join("."));
  }
  if (game.mode === "upgrade") {
    for (const m of members) assert(game.vote(m.id, m.id % 2 ? 0 : 1, game.wave));
    const perk = game.options[0].id;
    game.step(1 / 60, 1);
    assert(game.perks.has(perk)); // owner wins a tied vote
  }
  if (game.mode === "won" || game.mode === "dead") break;
}
assert.equal(game.mode, "won");
assert.equal(game.kills, 4000);
assert.deepEqual([...totals.values()], [288, 432, 568, 712, 872, 1128]);
assert.deepEqual([...phases], ["3.1", "3.2", "3.3", "6.1", "6.2", "6.3"]);
assert(peak >= 90);
assert.equal(
  game.crew.reduce((n, p) => n + p.kills, 0),
  game.kills,
);
assert.equal(
  game.crew.reduce((n, p) => n + p.heads, 0),
  game.heads,
);
assert(game.crew.every((m) => m.shots > 0 && m.kills > 0));
console.log("PASS four head locks, six scaled waves, two three-stage bosses and 4,000 kills credited once");

for (const n of [2, 3, 4]) {
  const team = members.slice(0, n);
  const short = new SquadGame(team, "classic", 7);
  const long = new SquadGame(team, "endless", 7);
  const surge = new SquadGame(team, "surge", 7);
  assert.deepEqual([short.waveTotal, short.goal], [18 * n, 181 * n]);
  assert.deepEqual([surge.waveTotal, surge.goal], [72 * n, 1000 * n]);
  long.enemies.length = 0;
  long.wave = 6;
  long.nextWave();
  assert.deepEqual([long.waveTotal, long.goal], [294 * n, null]);
  surge.connect(n, false);
  assert.equal(surge.goal, 1000 * n);
  surge.connect(n, true);
  const before = surge.enemies.map((e) => e.id);
  surge.retire(n);
  surge.retire(n);
  assert.equal(surge.goal, 1000 * (n - 1));
  assert.equal(surge.remaining, 72 * (n - 1));
  assert.deepEqual(surge.enemies.map((e) => e.id), before);
  assert.equal(surge.kills, 0);
}
console.log("PASS team quotas for all modes, grace period, permanent exit and no phantom kills");

// Difficulty is fixed for the room. All counts are integer budgets, including
// the bosses themselves, even on a late departure or in the second endless cycle.
for (const [tier, classic, surge, group] of [
  ["normal", 181, 1000, 1],
  ["hard", 217, 1200, 2],
  ["hell", 272, 1500, 3],
]) {
  for (const size of [2, 3, 4]) {
    for (const mode of ["classic", "surge", "endless"]) {
      const run = new SquadGame(members.slice(0, size), mode, 1234, tier);
      const goal = mode === "endless" ? null : (mode === "surge" ? surge : classic) * size;
      assert.equal(run.goal, goal);
      for (let w = 1; w <= (mode === "endless" ? 12 : run.waveLimit); w++) {
        if (w > 1) run.nextWave();
        const finale = w % run.waveLimit === 0;
        assert.equal(run.goal, goal);
        assert.equal(run.bossPending, finale ? group : run.surge && w % 3 === 0 ? 1 : 0);
        run.kills += run.waveTotal;
        run.enemies.length = 0;
      }
      if (goal) assert.equal(run.kills, goal);
    }
  }
}
// A full lane must not split a boss group over successive server ticks.
for (const [tier, count] of [
  ["hard", 2],
  ["hell", 3],
]) {
  const finale = new SquadGame(members, "surge", 31, tier);
  finale.wave = 5;
  finale.enemies.length = 0;
  finale.nextWave();
  while (finale.enemies.length < 109 - count) finale.spawnNext();
  finale.queued = count;
  finale.remaining = 109;
  finale.feedWave();
  assert.equal(finale.bosses.length, 0);
  assert.equal(finale.bossPending, count);
  const last = finale.enemies.at(-1);
  finale.wound(last, last.max, "body", [last.x, 2, last.z], [0, 0, 1], 4);
  finale.feedWave();
  assert.equal(finale.bosses.length, count);
  assert.equal(finale.queued, 0);
  assert.equal(finale.enemies.filter((e) => !e.dead).length, 108);
}
const swarm = new SquadGame(members, "surge", 1234, "hell");
swarm.wave = 5;
swarm.enemies.length = 0;
swarm.kills = 4308;
swarm.nextWave();
assert.equal(swarm.goal, 6000);
swarm.kills += swarm.queued - 4;
swarm.remaining = swarm.enemies.length + 4;
swarm.queued = 4;
swarm.retire(4);
assert.equal(swarm.queued, 3);
swarm.feedWave();
assert.equal(swarm.bosses.length, 3);
assert.equal(swarm.queued, 0);
const rulers = swarm.bosses.slice();
assert.deepEqual(
  rulers.map((b) => b.bossSlot),
  [0, 1, 2],
);
assert.equal(new Set(rulers.map((b) => b.x + "/" + b.z)).size, 3);
rulers[1].hp = Math.floor(rulers[1].max * 0.55);
rulers[0].plate = Math.round(rulers[0].plateMax * 0.32);
swarm.feedWave();
assert.deepEqual(
  rulers.map((b) => b.stage),
  [1, 2, 1],
);
const before = rulers.map((b) => [b.max, b.hp / b.max, b.plate / b.plateMax]);
swarm.retire(3);
for (const [i, b] of rulers.entries()) {
  assert.equal(b.max, Math.round((before[i][0] * 2) / 3));
  assert(Math.abs(b.hp / b.max - before[i][1]) < 0.001);
  assert(Math.abs(b.plate / b.plateMax - before[i][2]) < 0.001);
}
const warning = (swarm.danger = { boss: true });
for (const [i, b] of rulers.entries()) {
  swarm.wound(b, b.max * 2, "body", [b.x, 2, b.z], [0, 0, 1], 4);
  assert.equal(swarm.bossKills, i + 1);
  assert.equal(swarm.boss, rulers[i + 1] || null);
  assert.equal(swarm.danger, i === 2 ? null : warning);
  assert.equal(swarm.chiefStage, [2, 1, 0][i]);
  assert.equal(swarm.goal, swarm.kills + swarm.remaining);
}
console.log(
  "PASS three room tiers, full wave budgets, simultaneous spawns, independent armor, exit and kill order",
);

const hell = new SquadGame(members, "surge", 150, "hell");
const seen = new Set();
let together = 0;
for (let i = 0; i < 36000; i++) {
  if (i % 6 === 0) {
    for (const { id, p } of hell.crew) {
      const actions = [];
      if (p.charge >= 100) actions.push([i + 1, "rage"]);
      if (!p.pulseCd && hell.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 5.4))
        actions.push([i + 2, "pulse"]);
      hell.command(id, { wave: hell.wave, seq: i + 1, lock: "head", auto: true, actions });
    }
  }
  hell.step(1 / 60, 1);
  if (i % 5 === 0) {
    const { state, enemies } = hell.snapshot(1);
    assert.equal(state.difficulty, "hell");
    assert.equal(state.goal, 6000);
    const alive = hell.enemies.filter((e) => !e.dead).length;
    assert.equal(state.remaining, state.queued + alive);
    assert(state.queued >= 0 && alive <= 108);
    if (hell.wave === 6 && hell.bosses.length) {
      if (!together) assert.equal(hell.bosses.length, 3);
      if (hell.bosses.length === 3) together++;
      for (const b of hell.bosses) {
        const wire = enemies.find((a) => a[0] === b.id);
        // The original boss fields must keep their positions. Optional
        // motion values can follow, and clients decode the entire pose.
        assert.deepEqual(wire.slice(31, 33), [b.bossSlot * 100, b.stage * 100]);
        const decoded = unpackEnemy(wire);
        assert.equal(decoded.bossSlot, b.bossSlot);
        assert.equal(decoded.stage, b.stage);
        assert(Math.abs(decoded.bank - b.bank) < 0.0051);
        seen.add(b.bossSlot + "." + b.stage);
      }
    }
  }
  if (hell.mode === "upgrade") {
    for (const m of members) assert(hell.vote(m.id, 0, hell.wave));
    hell.step(1 / 60, 1);
  }
  if (hell.mode === "won" || hell.mode === "dead") break;
}
assert(together >= 60); // at least five seconds with all three bosses in play
assert.equal(seen.size, 9);
assert.equal(hell.mode, "won");
assert.equal(hell.summary().bossKills, 4);
assert.equal(hell.summary().kills, 6000);
assert.equal(
  hell.crew.reduce((total, s) => total + s.kills, 0),
  6000,
);
console.log("PASS four head locks with abilities, 6,000 kills and all nine final boss phases");

// Inspect a late exit at the boundary between the last reserve and the boss.
const raid = new SquadGame(members, "surge", 13);
raid.wave = 5;
raid.enemies.length = 0;
raid.kills = 718 * 4;
raid.nextWave();
assert(raid.bossPending && !raid.boss);
raid.kills += raid.queued - 3;
raid.queued = 3;
raid.remaining = raid.enemies.length + 3;
raid.retire(4);
assert.equal(raid.queued, 1);
raid.feedWave();
const boss = raid.boss;
assert(boss && raid.queued === 0 && raid.remaining === raid.enemies.length);
assert.equal(raid.goal, raid.kills + raid.remaining);
boss.hp = boss.max / 2;
boss.plate = boss.plateMax / 2;
const max = boss.max;
raid.retire(3);
assert.equal(boss.max, Math.round((max * 2) / 3));
assert.equal(boss.hp, boss.max / 2);
assert.equal(boss.plate, boss.plateMax / 2);
raid.crew[0].p.hp = raid.crew[1].p.hp = 50;
raid.wound(boss, boss.plate, "head", [boss.x, 2, boss.z], [0, 0, 1], 5);
assert.equal(boss.plate, 0);
assert.equal(raid.breachAt, raid.clock);
assert(raid.crew.slice(0, 2).every((s) => s.p.hp === 68 && s.p.charge >= 24));
assert.equal(raid.crew[2].p.charge, 0);
console.log("PASS reserved boss, proportional hp and plate scaling, armor break heals active teammates");

// A very fast team can empty the entire queue before the first phase ends.
// The two flank groups must still appear within the original kill target.
const ambush = new SquadGame(members, "surge", 19);
ambush.wave = 2;
ambush.enemies.length = 0;
ambush.kills = 180 * 4;
ambush.nextWave();
ambush.enemies.length = 0;
ambush.kills += ambush.remaining - 33;
ambush.remaining = ambush.queued = 33;
ambush.feedWave();
assert.equal(ambush.queued, 32);
assert.equal(ambush.enemies.length, 1);
ambush.boss.hp = ambush.boss.max / 2;
ambush.feedWave();
assert.equal(ambush.queued, 20);
assert.equal(ambush.enemies.length, 13);
assert(ambush.enemies.some((e) => e.type === 5 && e.x < 0));
assert(ambush.enemies.some((e) => e.type === 5 && e.x > 0));
ambush.boss.hp = ambush.boss.max / 4;
ambush.feedWave();
assert.equal(ambush.queued, 0);
assert.equal(ambush.enemies.length, 33);
assert(ambush.enemies.some((e) => e.type === 2));
assert.equal(ambush.kills + ambush.remaining, 322 * 4);
console.log("PASS both flanking groups survive rapid wave clears, with no extra kills required");

const crossfire = new SquadGame(members, "surge", 13);
crossfire.chiefStage = 3;
const strike = { boss: true, x: crossfire.player.x, z: crossfire.player.z };
crossfire.aimStrike(strike);
assert.equal(strike.extra.length, 3);
for (const { p } of crossfire.crew) p.invul = 0;
crossfire.crew[1].p.z += 10;
crossfire.crew[2].p.dash = 0.2;
crossfire.resolveStrike(strike);
assert.deepEqual(crossfire.crew.map((s) => s.p.hp), [100 - strike.damage, 100, 100, 100 - strike.damage]);
assert.equal(crossfire.evades, 2);
console.log("PASS overlapping boss strikes, movement and dash dodges");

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
assert.equal(privateRoom.room.difficulty, "normal");
await listen(privateRoom);
assert(!(await send(null, "list")).rooms.some((r) => r.code === privateRoom.room.code));
await send(null, "join", { name: "游客", code: privateRoom.room.code, directory: true }, 404);
const watcher = new AbortController();
const response = await fetch(api, {
  method: "POST",
  signal: watcher.signal,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ op: "watch" }),
});
assert.match(response.headers.get("content-type"), /application\/x-ndjson/);
assert.equal(response.headers.get("x-accel-buffering"), "no");
let directory, watchError;
(async () => {
  let text = "";
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    const lines = (text + part).split("\n");
    text = lines.pop();
    for (const row of lines) {
      if (!row) continue;
      assert(!row.includes(privateRoom.room.code));
      const { rooms } = JSON.parse(row);
      for (const r of rooms) {
        assert(Object.keys(r).every((key) =>
          ["code", "number", "title", "mode", "difficulty", "phase", "count", "wave"].includes(key)));
      }
      directory = rooms;
    }
  }
})().catch((e) => { watchError = e; });
const listed = (check) => until(() => {
  if (watchError) throw watchError;
  return directory && check(directory);
}, "room directory update");
await listed((rooms) => rooms.length === 0);
for (const difficulty of [null, [], 1, "constructor", "impossible"]) {
  const reply = await send(null, "host", { name: "队长", mode: "surge", difficulty }, 400);
  assert.equal(reply.error, "difficulty");
}
await send(null, "join", { code: privateRoom.room.code, name: "朋友", ticket: "expired" }, 404);
await send(privateRoom, "leave");
privateRoom.chan.abort.abort();
assert.equal((await send(privateRoom, "ping", {}, 401)).error, "expired");
await send(null, "host", { name: "<html>", mode: "surge" }, 400);
const booking = { name: "重试", mode: "classic", attempt: "a".repeat(48) };
await send(null, "host", { ...booking, attempt: "bad" }, 400);
const [original, duplicate] = await Promise.all([send(null, "host", booking), send(null, "host", booking)]);
assert.deepEqual(duplicate, original);
await send(null, "host", { ...booking, difficulty: "hard" }, 409);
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
console.log(
  "PASS retry lost admission replies without duplicate rooms or seats, reject reused connected seats",
);
const captain = await send(null, "host", {
  ...members[0],
  mode: "surge",
  difficulty: "hell",
  title: "北区救援",
});
users.push(captain);
const { code, ticket } = captain.room;
try {
  await listen(captain);
  await listed((rooms) => rooms.length === 1 && rooms[0].code === code && rooms[0].count === 1);
  const firstNumber = directory[0].number;
  assert.equal(firstNumber, captain.room.number);
  assert(firstNumber > 0);
  const other = await send(null, "host", { name: "队员", mode: "classic" });
  await listen(other);
  await listed((rooms) => rooms.length === 2 && rooms[1].number !== firstNumber);
  other.chan.abort.abort();
  await listed((rooms) => rooms.length === 1 && rooms[0].number === firstNumber);
  await send(null, "join", { code: other.room.code, name: "过路人", directory: true }, 404);
  await listen(other);
  await listed((rooms) => rooms.length === 2 && rooms[1].number === other.room.number);
  await send(other, "leave");
  other.chan.abort.abort();
  assert(
    (await send(null, "list")).rooms.some((r) => r.code === code && r.count === 1 && r.difficulty === "hell"),
  );
  await send(captain, "start", {}, 409);
  for (const member of members.slice(1)) {
    const u = await send(null, "join", { ...member, code, ticket, difficulty: "hard" });
    assert.equal(u.room.difficulty, "hell");
    users.push(u);
    await listen(u);
  }
  const [, second, third, fourth] = users;
  await listed((rooms) => rooms.length === 1 && rooms[0].count === 4 && rooms[0].phase === "waiting");
  assert.equal((await send(null, "join", { name: "第五名", code }, 409)).error, "full");
  await send(second, "start", {}, 403);
  await send(captain, "start", {}, 409);
  for (const u of users.slice(1)) await send(u, "ready", { ready: true });
  await send(captain, "start", { difficulty: "normal" });
  await until(() => users.every((u) => u.chan.frame?.actors.length === 4), "opening frame");
  await listed(([r]) => r?.phase === "playing" && r.wave === 1 && r.number === firstNumber);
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
  assert.equal(captain.chan.frame.state.goal, 6000);
  await listen(fourth);
  await until(() => fourth.chan.frame?.actors[3].connected, "reconnect");
  await send(fourth, "ready", { generation: fourth.generation - 1 }, 409);
  // Hold the fourth seat's receipt well behind. Only its stream should
  // slow down. A fresh receipt restores the normal update rate. The test
  // also covers peers sending the old input shape without receipts.
  await until(() => fourth.chan.frame.tick >= 105, "server ticks");
  const status = await input(fourth, 3, { seen: 0 });
  assert(status.tick >= 105 && status.round === 1 && !status.ended);
  const ticksSince = (u, t) => [...u.chan.history.values()].map((v) => JSON.parse(v).tick).filter((k) => k > t);
  // During the initial countdown multiple ticks share clock zero.
  await until(() => captain.chan.frame.state.clock > 1.45, "countdown ended");
  const endTick = captain.chan.frame.tick;
  const late = ticksSince(fourth, endTick - 75);
  const normal = ticksSince(captain, endTick - 75);
  assert(normal.length > late.length * 2 && late.length >= 1);
  assert(late.slice(1).every((v, i) => v - late[i] >= 30));
  await input(fourth, 4, { seen: fourth.chan.frame.tick });
  await input(fourth, 3, { seen: 0 }); // A stale command cannot turn back the receipt.
  await until(() => fourth.chan.frame.tick >= endTick + 15, "fresh input");
  assert(ticksSince(fourth, endTick).length >= 2);
  console.log("PASS slow seat pacing, current control replies, recovery and legacy peers");
  for (let seq = 5; seq <= 45; seq++) {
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
  assert.equal(shared.state.difficulty, "hell");
  assert.equal(shared.state.goal, 6000);
  assert.equal(shared.state.waveTotal, 432);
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
  assert.equal(third.chan.frame.state.teamSize, 3);
  assert.equal(third.chan.frame.state.goal, 4500);
  assert.equal(third.chan.room.difficulty, "hell");
  await listed(([r]) => r?.count === 3 && r.phase === "playing" && r.number === firstNumber);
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
await listed((rooms) => rooms.length === 0);
watcher.abort();
console.log("PASS live directory, private isolation, disconnection, reconnect, full and active rooms, last exit");
