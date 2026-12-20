// Only the save service knows which private record a co-op seat belongs to.
// The simulation gets a derived build; no save codes, owner IDs or documents.
import { randomBytes } from "node:crypto";
import format from "../save-format.js";
import loot from "../loot.js";
import rules from "../raid-rules.js";

function loadout(doc, source) {
  const run = doc.run;
  const tree = (source === "journey" ? doc.journey : run)?.tree ?? {
    ranks: Array(15).fill(0),
    slots: [-1, -1],
  };
  const stats = loot.deriveStats({ ...run, tree, cheat: false, buffs: {} });
  // Multiplayer does not carry temporary items, cheat multipliers, or cooldown
  // state back and forth. Gear affixes, enhancement ranks and passives do apply.
  return {
    level: run.level,
    weapon: run.weapon,
    stats: rules.limitStats(stats),
    slots: tree.slots,
    ranks: tree.ranks,
    outfit: run.gear.map(({ worn: g }) => g && [g.variant, g.quality, g.rank]),
  };
}

function reward(doc, stage, abyss) {
  const run = doc.run;
  const prior = run.level,
    before = run.shards;
  const xp = Math.ceil(run.need * [0.42, 0.58, 1][stage] * (abyss ? 1.5 : 1));
  const earned = { ...run, hero: { ...run.hero }, stats: loot.deriveStats(run) };
  loot.awardExperience(earned, xp);
  const item = loot.rollGear(earned, stage === 2);
  const status = loot.equipDrop(earned, item, true);
  delete item.name; // The save format stores only the item blueprint and rolls.
  earned.shards += [1, 2, 5][stage] * (abyss ? 2 : 1);
  earned.at = Date.now();
  const patch = Object.fromEntries(rules.progression.map((key) => [key, earned[key]]));
  // A defeated solo run still uses the normal retry button.
  if (!run.hero.hp) patch.hero.hp = 0;
  Object.assign(run, patch);
  return {
    patch,
    drop: {
      xp,
      prior,
      level: run.level,
      shards: run.shards - before,
      slot: item.slot,
      variant: item.variant,
      quality: item.quality,
      status,
    },
  };
}

export function createRaidSaves(db, current, replace) {
  const occupied = new Set();
  function open(owner, base, source) {
    if (occupied.has(owner)) return { error: "busy" };
    const result = current(owner);
    const doc = result.doc;
    if (!doc?.run || result.rev !== base || !format.valid(doc)) return { error: "sync" };
    if (!["run", "journey"].includes(source) || (source === "journey" && !doc.journey?.tree))
      return { error: "loadout" };
    const build = loadout(doc, source);
    occupied.add(owner);
    return { owner, rev: base, source, build, drops: [], receipt: null };
  }
  // Synchronous transaction at each cleared gate, before the success snapshot.
  // An interrupted client can always recover the new revision via GET /api/save.
  function settle(room) {
    const m = room.match;
    if (m.paid > m.stage) return;
    if (m.paid !== m.stage || m.phase !== "clear") throw Error("invalid checkpoint");
    const updates = [];
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const member of room.members) {
        const account = member.account;
        const { owner, rev, source } = account;
        const saved = current(owner);
        if (saved.rev !== rev || !saved.doc?.run) throw Error("revision changed");
        const { patch, drop } = reward(saved.doc, m.stage, m.abyss);
        const payload = JSON.stringify(saved.doc);
        if (!format.valid(saved.doc) || Buffer.byteLength(payload) > format.limit)
          throw Error("invalid reward");
        const id = randomBytes(16).toString("hex");
        if (!replace.run(id, patch.at, payload, owner, rev).changes) throw Error("revision changed");
        const drops = [...account.drops, drop];
        const build = loadout(saved.doc, source);
        updates.push({ account, revision: rev + 1, build, drops, patch });
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    for (const { account, revision, build, drops, patch } of updates) {
      Object.assign(account, {
        rev: revision,
        build,
        drops,
        receipt: { rev: revision, patch, drops, round: room.round },
      });
    }
    m.paid++;
  }
  return {
    open,
    settle,
    locked: (owner) => occupied.has(owner),
    release: (account) => occupied.delete(account.owner),
  };
}
