// Read a browser-produced test save, without its bearer code. Exercise the
// modules in the packaged ZIP, including atomic multi-user settlements.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const root = process.argv[2];
const packaged = (path) => import(pathToFileURL(resolve(root, path)));
const { default: core } = await packaged("arena-core.js");
const { default: loot } = await packaged("loot.js");
const { default: rules } = await packaged("raid-rules.js");
const { createRaidSaves } = await packaged("server/raid-saves.mjs");
const { createRaid, advanceRaid, finishStage, raidView } = await packaged("server/raid.mjs");
const { default: format } = await packaged("save-format.js");
const original = JSON.parse(readFileSync(0, "utf8"));
assert(format.valid(original));
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(resolve(root, "server/schema.sql"), "utf8"));
const read = db.prepare("SELECT revision,payload FROM saves WHERE owner=?");
const current = (owner) => {
  const row = read.get(owner);
  return row ? { doc: JSON.parse(row.payload), rev: row.revision } : { rev: 0, doc: null };
};
const replace = db.prepare(
  "UPDATE saves SET revision=revision+1,write_id=?,updated_at=?,payload=? WHERE owner=? AND revision=?",
);
const insert = db.prepare("INSERT INTO saves VALUES(?,1,'',0,?)");
const store = createRaidSaves(db, current, replace);
const seats = [];
for (let i = 0; i < 4; i++) {
  const role = structuredClone(original);
  role.run.weapon = i % 3;
  role.run.shards += i;
  if (i === 3) delete role.run.tree;
  const owner = "player" + i;
  insert.run(owner, JSON.stringify(role));
  assert.equal(store.open(owner, 0, "run").error, "sync");
  assert.equal(store.open(owner, 1, "unknown").error, "loadout");
  const source = i === 1 ? "journey" : "run";
  const account = store.open(owner, 1, source);
  assert.deepEqual(
    account.build.stats,
    rules.limitStats(loot.deriveStats({ ...role.run, tree: role[source].tree, cheat: false, buffs: {} })),
  );
  assert.deepEqual(account.build.slots, role[source].tree?.slots ?? [-1, -1]);
  assert.equal(store.open(owner, 1, "run").error, "busy");
  seats.push({ name: "P" + i, id: i + 1, style: 0, account });
}
const step = (m, n) => {
  for (let i = 0; i < n; i++) advanceRaid(m);
};
const controls = (p, extra = {}) => ({
  n: p.seq + 1,
  x: 0,
  y: 0,
  fire: false,
  a: null,
  taps: [...p.taps],
  ...extra,
});
const press = (m, p, key) => {
  const cmd = controls(p);
  cmd.taps[key]++;
  assert(core.command(m, p, cmd));
};
{
  const m = createRaid(seats);
  const raw = JSON.stringify(raidView(m));
  for (const key of [
    "owner",
    "account",
    "mods",
    "ranks",
    "backup",
    "spares",
    "shards",
    "token",
    "build",
    "receipt",
  ]) {
    assert(!raw.includes('"' + key + '"'), key);
  }
  const [a, b, c] = m.players;
  assert(!core.command(m, a, controls(a, { taps: [1, 0, 0, 0, 0] })));
  assert(!core.command(m, a, controls(a, { fire: true, x: 999 })));
  step(m, 181);
  for (const f of m.foes) f.ice = 20;
  b.x = a.x + 30;
  b.y = a.y;
  c.x = 830;
  press(m, a, 3);
  step(m, 1);
  assert(a.guard && b.guard && !c.guard);
  b.hp = 0;
  step(m, 60);
  assert(!b.hp && b.reviving > 0 && b.reviving < 1);
  a.connected = false;
  step(m, 70);
  assert(!b.hp && !b.reviving);
  a.connected = true;
  step(m, 99);
  assert.equal(b.hp, Math.ceil(b.max * 0.55));
  assert.equal(a.rescues, 1);
  assert(b.spawn > 0);
  for (const p of m.players) p.hp = 0;
  step(m, 1);
  assert.equal(m.outcome, "wipe");
  const timed = createRaid(seats);
  timed.elapsed = 179.999;
  step(timed, 182);
  assert.equal(timed.outcome, "time");
  console.log("PASS authoritative controls, private stats, group protection, revive, wipe and time limit");
}
{
  for (const id of format.activeNodes) {
    const m = createRaid(structuredClone(seats));
    const [a, b] = m.players;
    // Put all targets within reach and remove their attacks. A cast may
    // damage monsters but must never hurt the ally in the same position.
    step(m, 181);
    const pos = { x: a.x + 65, y: a.y };
    Object.assign(b, pos);
    for (const f of m.foes) Object.assign(f, pos, { ice: 10 });
    a.build.slots[0] = id;
    a.build.ranks[id] = 1;
    a.times[5] = 5;
    const { x, y } = a;
    press(m, a, 5);
    step(m, 36);
    assert(a.damage > 0 && a.cd[5] > 0, "skill " + id);
    assert.deepEqual([a.x, a.y, a.dash], [x, y, 0], "E moved the caster " + id);
    assert.equal(b.hp, b.max);
  }
  const m = createRaid(seats);
  step(m, 181);
  press(m, m.players[3], 5);
  step(m, 1);
  assert(!m.players[3].cd[5] && !m.players[3].damage);
  console.log("PASS all six learned spells, no friendly fire, legacy empty slots");
}
{
  // C uses the same technique after a slot swap. The slash can pierce two
  // foes, but must not carry the caster to the far end or heal twice.
  const m = createRaid(structuredClone(seats));
  step(m, 181);
  const [p] = m.players;
  const { x, y } = p;
  p.build.slots = [-1, 1];
  p.build.ranks[1] = 1;
  p.hp = 10;
  p.times[6] = 4;
  for (const [i, enemy] of m.foes.entries())
    Object.assign(enemy, { x: x + 60 + i * 90, y, hp: 2000, max: 2000, ice: 10, radius: 19 });
  press(m, p, 6);
  step(m, 1);
  const cut = raidView(m).events.find((e) => e.kind === "cut");
  assert.deepEqual([cut.x, cut.y, cut.x2, cut.y2], [x, y, x + 99, y]);
  assert.deepEqual([p.x, p.y, p.dash], [x, y, 0]);
  assert.equal(p.hp, 10 + Math.ceil(p.max * 0.06));
  assert(m.foes[0].hp < 2000 && m.foes[1].hp < 2000 && m.foes[2].hp === 2000);
  const dealt = p.damage;
  press(m, p, 6);
  step(m, 20);
  assert.equal(p.damage, dealt);
  assert.deepEqual([p.x, p.y], [x, y]);
  press(m, p, 4);
  step(m, 8);
  assert(p.x > x + 80 && p.dash > 0, "Space still dodges");
  console.log("PASS stationary co-op cut on C, true endpoints, piercing, drain, cooldown and dodge");
}
{
  const m = createRaid(seats, true);
  const room = { match: m, members: seats, round: 1 };
  assert.throws(() => store.settle(room), /checkpoint/);
  // Simulate a concurrent write on the last seat. Earlier SQL updates must
  // roll back, and no player may have received an acknowledgement.
  const last = seats.at(-1).account;
  last.rev = 2;
  m.phase = "clear";
  assert.throws(() => store.settle(room), /revision/);
  assert(!m.paid);
  for (const { account } of seats) {
    assert.equal(current(account.owner).rev, 1);
    assert.equal(account.receipt, null);
  }
  last.rev = 1;
  console.log("PASS stale fourth character rolls the entire settlement back");
}
{
  const m = createRaid(seats, true);
  const room = { match: m, members: seats, round: 2 };
  assert(m.packs === 4 && m.foes.length === 11);
  let sealed = 0;
  while (m.phase !== "ended" && m.tick < 12000) {
    for (const p of m.players) {
      if (m.tick % 12 === 0) {
        const taps = p.taps.map((v, i) => v + (i === 4 ? 0 : 1));
        assert(core.command(m, p, controls(p, { fire: true, taps })));
      }
    }
    advanceRaid(m);
    const boss = m.foes.find((q) => q.kind === 4);
    if (boss?.veil) {
      sealed++;
      assert.equal(boss.hp, Math.floor(boss.max / 2));
      if (sealed === 1) assert.equal(m.foes.filter((q) => q.keeper).length, 2);
    }
    if (m.phase === "clear") {
      store.settle(room);
      store.settle(room); // retry before the next floor
      for (const { account } of seats) {
        const saved = current(account.owner);
        assert.equal(saved.rev, 2 + m.stage);
        assert.equal(account.receipt.rev, saved.rev);
        assert.equal(account.drops.length, m.stage + 1);
        assert.equal(account.receipt.patch.shards, saved.doc.run.shards);
        assert.deepEqual(account.receipt.patch.gear, saved.doc.run.gear);
      }
      finishStage(m, seats);
    }
  }
  assert(sealed > 0 && m.outcome === "won" && m.paid === 3);
  for (const [i, { account }] of seats.entries()) {
    const run = current(account.owner).doc.run;
    assert(run.level > original.run.level && run.shards >= original.run.shards + i + 16);
    assert(account.drops[2].quality >= 2);
    assert.equal(account.drops[0].xp, Math.ceil(original.run.need * 0.42 * 1.5));
    assert.deepEqual(run.gear[0].worn, original.run.gear[0].worn);
    assert.equal(account.receipt.round, 2);
    store.release(account);
    assert(!store.locked(account.owner));
  }
  console.log("PASS four-player abyss, boss shield, three private idempotent rewards and lock release");
}
{
  const r = structuredClone(original.run);
  const slot = r.gear[0];
  slot.auto = true;
  slot.worn.rank = 1;
  slot.spares = Array.from({ length: 4 }, () => structuredClone(slot.worn));
  const old = structuredClone(slot);
  const gear = { ...slot.worn, rank: 0, mods: { attack: 800 } };
  assert.equal(loot.equipDrop(r, gear, true), "recycled");
  assert.deepEqual(slot, old);
  console.log("PASS full inventory protects enhanced gear");
}
db.close();
