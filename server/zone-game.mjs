// The simulation owns all positions, timers, ammunition, hit tests and rewards.
// Each operator has a separate controller. The horde and its wave exist once.
import {
  Outbreak,
  Routes,
  freshPlayer,
  freshInput,
  packPlayer,
  packEnemy,
  missionQuota,
  pulseRing,
  strikePoints,
  difficulties,
  bossProfiles,
  scaledWave,
  entryPoints,
} from "./zone-rules.mjs";

const bounded = (n, limit = 1) =>
  Number.isFinite(n) ? Math.max(-limit, Math.min(limit, n)) : 0;
const wrapAngle = (yaw) => Math.atan2(Math.sin(yaw), Math.cos(yaw));
const live = (s) => s.connected && s.p.hp > 0;
const enabledLock = (v) => (v === "head" || v === "body" ? v : "off");
const actions = new Set([
  "dash",
  "pulse",
  "rage",
  "reload",
  "inspect",
  "pull",
  "g0",
  "g1",
  "g2",
  "g3",
]);

function operator(m) {
  const p = freshPlayer(m.gun);
  p.x = [-0.95, 0.95, -2.85, 2.85][m.id - 1];
  return {
    id: m.id,
    name: m.name,
    p,
    connected: true,
    controls: freshInput(),
    routes: new Routes(),
    target: null,
    lock: enabledLock(m.lock),
    auto: false,
    assist: false,
    moves: [],
    seq: 0,
    ack: 0,
    age: 0,
    vote: -1,
    kills: 0,
    heads: 0,
    shots: 0,
    hits: 0,
    revives: 0,
    ion: 0,
    arc: -1,
    down: 0,
    aid: 0,
    strain: 0,
  };
}

export class SquadGame extends Outbreak {
  constructor(members, mode, seed, difficulty = "normal") {
    super(undefined, seed);
    this.difficulty = difficulty;
    this.tier = difficulties[difficulty];
    this.bossKills = 0;
    this.crew = members.map(operator);
    this.events = [];
    this.delay = 2.4;
    this.decision = 0;
    this.turn = 0;
    this.teamSize = members.length;
    this.actor = this.crew[0];
    this.event = (name, value) => this.notify(name, value);
    // A team draws reinforcements at the challenge pace even without a lock.
    this.lockMode = "head";
    this.start(members[0].gun, mode === "endless", mode !== "classic");
  }
  getSeat(id) {
    return this.crew.find((s) => s.id === id);
  }
  connect(id, connected) {
    const s = this.getSeat(id);
    if (!s || s.retired) return;
    s.connected = connected;
    s.controls = freshInput();
    s.moves = [];
    s.target = null;
    s.auto = false;
    if (!connected) s.vote = -1;
  }
  // A dropped stream still owns its seat for the reconnect grace period.
  // Only an explicit departure or expiry can retire its remaining reserves.
  retire(id) {
    const seat = this.getSeat(id);
    if (!seat || seat.retired) return;
    this.connect(id, false);
    seat.retired = true;
    if (this.teamSize <= 1) return;
    this.teamSize--;
    const cut = Math.min(
      this.baseWave,
      Math.max(0, this.queued - this.bossPending),
    );
    this.queued -= cut;
    this.remaining -= cut;
    this.waveTotal -= cut;
    if (!this.endless)
      this.goal =
        this.kills +
        this.remaining +
        missionQuota(this.surge, this.teamSize, this.wave, this.difficulty);
    for (const b of this.bosses) {
      const ratio = this.teamSize / (this.teamSize + 1);
      const health = b.hp / b.max;
      const armor = b.plate / b.plateMax;
      b.max = Math.round(b.max * ratio);
      b.hp = Math.max(1, Math.round(health * b.max));
      b.plateMax = Math.round(b.plateMax * ratio);
      b.plate = Math.round(armor * b.plateMax);
    }
  }
  waveSize() {
    this.bossPending = this.bossCount = 0;
    this.bosses = [];
    this.chiefStage = this.phaseStage = this.phaseSlot = 0;
    this.phaseAt = this.breachAt = -10;
    this.baseWave = scaledWave(super.waveSize(), this.difficulty);
    return this.teamSize * this.baseWave;
  }
  deployBoss() {
    // Classic ends on 5, surge on 6. Endless repeats the full boss squad
    // every sixth wave and a single encounter in between.
    const finale = this.wave % this.waveLimit === 0;
    this.bossPending = this.bossCount = finale ? this.tier.bosses : 1;
  }
  bossEntry() {
    if (!this.bosses.length) return this.pickEntry(true);
    // Use separate lanes even if everybody is facing the same spot.
    let best,
      score = -Infinity;
    for (const entry of entryPoints) {
      const [x, z] = entry;
      const away = Math.min(
        ...this.bosses.map((b) => Math.hypot(x - b.x, z - b.z)),
      );
      const { p } = this.nearest(x, z) || this.actor;
      const d = Math.hypot(x - p.x, z - p.z);
      const weight = Math.min(24, away) - Math.abs(17 - d) * 0.75 + this.rng();
      if (weight > score) {
        score = weight;
        best = entry;
      }
    }
    return best;
  }
  deployPack() {
    this.bossPending = 0;
    const multiplier = this.surge
      ? this.wave % 6
        ? 5
        : 4
      : 2.5 + this.tier.pressure * 0.62;
    for (let slot = 0; slot < this.bossCount; slot++) {
      super.deployBoss(this.bossEntry());
      const b = this.boss;
      const profile = bossProfiles[slot];
      b.bossSlot = slot;
      // The flanker moves fastest, the bulwark trades speed for a heavy plate.
      const vitality =
        this.bossCount === 1 ? 1 + this.tier.pressure * 0.1 : profile.vitality;
      b.hp = b.max = Math.round(b.max * multiplier * this.teamSize * vitality);
      b.speed *= profile.speed * (this.surge ? 1 : this.tier.speed);
      this.bosses.push(b);
      this.beginPhase(b, 1);
    }
    this.boss = this.bosses[0];
  }
  guardCount(stage) {
    const base =
      this.teamSize *
      (this.surge ? (stage === 2 ? 3 : 5) : stage - 1 + this.tier.pressure);
    return Math.ceil((base * (1 + 0.25 * this.tier.pressure)) / this.bossCount);
  }
  beginPhase(b, stage) {
    this.phaseAt = this.clock;
    this.phaseSlot = b.bossSlot;
    this.phaseStage = b.stage = stage;
    this.chiefStage = Math.max(this.chiefStage, stage);
    const plate =
      this.teamSize *
      (this.surge
        ? this.wave % 6
          ? 690
          : 1180
        : 420 + 110 * this.tier.pressure);
    b.plate = b.plateMax = Math.round(
      plate * this.tier.armor * bossProfiles[b.bossSlot].armor,
    );
    b.frozen = 0;
    this.strikeIn = stage === 1 ? 1.35 : 0.45;
    // Finish a warning already on the ground before the new phase fires.
    if (this.danger) this.danger.cooldown = 1;
    this.spawnIn = 0;
    if (stage !== 1 || !b.bossSlot) this.event("chief", stage);
    pulseRing(this, b.x, b.z, 4 + stage, stage === 3 ? "ff3024" : "ffa633");
    b.guards = stage === 1 ? 0 : b.guards + this.guardCount(stage);
  }
  sendGuards(b) {
    // Hold back two flanking groups even when the squad clears the lanes
    // before the boss loses its first plate. Never exceed the wave budget.
    const stage = b.stage;
    const reserve =
      (stage < 2 ? this.guardCount(2) : 0) +
      (stage < 3 ? this.guardCount(3) : 0);
    const count = Math.min(
      this.queued,
      108 - (this.remaining - this.queued),
      b.guards,
    );
    const z = this.player.z < 0 ? 7 : -6;
    for (let i = 0; i < count; i++) {
      const k = --b.guards;
      const side = k % 2 ? 1 : -1;
      const kind = k % 4 < 2 ? 5 : stage === 3 ? 2 : 1;
      this.spawn(
        kind,
        side * (17 - Math.floor(k / 8) * 1.48),
        z + (Math.floor(k / 2) % 4) * 1.28,
      );
    }
    return reserve + b.guards;
  }
  feedWave() {
    const alive = this.remaining - this.queued;
    // Four guns can finish a pack quickly. Smaller squads get a longer
    // overlap with the horde for ammo, healing and charge from regular kills.
    const arrival =
      this.teamSize === 4 ? 0.48 - (this.bossCount - 1) * 0.05 : 0.48;
    if (
      this.bossPending &&
      (this.remaining <= this.waveTotal * arrival || this.queued <= 32)
    ) {
      // Wait for space for the entire group. No partial spawn and no
      // ordinary refill is allowed to consume a reserved boss slot.
      if (alive + this.bossPending > 108) return;
      this.deployPack();
    }
    let reserve = this.bossPending;
    for (const b of this.bosses) {
      if (b.stage < 3 && b.hp * 3 <= (3 - b.stage) * b.max)
        this.beginPhase(b, b.stage + 1);
      reserve += this.sendGuards(b);
    }
    if (this.surge) return super.feedWave(reserve);
    // Classic is the shorter run. Keep the compact groups but refill them
    // faster when several guns empty a lane between scheduled spawns.
    const extra = this.teamSize - 1;
    const room =
      18 +
      4 * this.wave +
      5 * extra +
      this.tier.pressure * (4 + this.wave) -
      (this.remaining - this.queued);
    if (
      room <= 0 ||
      this.queued <= reserve ||
      (this.spawnIn > 0 && alive > 2 + extra * 2)
    )
      return;
    const count = Math.min(
      room,
      this.queued - reserve,
      3 + Math.floor(this.wave * 0.81) + 2 * extra + this.tier.pressure,
    );
    for (let i = 0; i < count; i++) this.spawnNext(this.wave === 1);
    this.spawnIn =
      Math.max(0.76, 2.06 - this.wave * 0.133 - extra * 0.23) * this.tier.tempo;
  }
  use(s) {
    this.actor = s;
    this.player = s.p;
    this.input = s.controls;
    this.routes = s.routes;
    this.lockMode = s.lock;
    this.autoFire = s.auto;
    this.assist = s.assist;
    this.target = s.target;
    this.ionHits = s.ion;
    this.lastArc = s.arc;
  }
  preparePlayers() {
    for (const s of this.crew) {
      if (!s.p.hp) s.p.hp = Math.ceil(s.p.maxHp * 0.5);
      s.controls = freshInput();
      s.moves = [];
      s.target = null;
      s.auto = false;
      s.down = s.aid = s.strain = 0;
      s.vote = -1;
      this.preparePlayer(s.p);
    }
    this.use(this.crew.find(live) || this.crew[0]);
  }
  spawn(type, x, z) {
    const e = super.spawn(type, x, z);
    const extra = this.teamSize - 1;
    if (type === 2) e.hp = e.max = Math.round(e.hp * (1 + extra * 0.16));
    if (type === 1 || type === 5) e.speed *= 1 + extra * 0.035;
    if (type !== 4) e.speed *= this.tier.speed;
    if (type === 2) {
      const plate = this.surge
        ? e.plate
        : (22 + 6 * this.wave) * this.tier.pressure;
      if (plate) e.plate = e.plateMax = Math.round(plate * this.tier.armor);
    }
    return e;
  }
  command(id, u) {
    const s = this.getSeat(id);
    if (
      !s ||
      !s.connected ||
      this.mode !== "play" ||
      u.wave !== this.wave ||
      !Number.isSafeInteger(u.seq) ||
      u.seq <= s.seq
    )
      return false;
    s.seq = u.seq;
    s.age = 0;
    if (!s.p.hp) return true;
    const lock = enabledLock(u.lock);
    const auto = lock !== "off" && u.auto === true;
    if (lock !== s.lock || s.auto !== auto) s.target = null;
    // The server steers automatic fire. Feeding back old camera angles would
    // rewind a turn on a high-latency link and could prevent target acquisition.
    if (!auto || !s.auto) {
      s.p.yaw = wrapAngle(bounded(u.yaw, 10000));
      s.p.pitch = Math.min(1.17, bounded(u.pitch, 1.22));
    }
    s.assist = u.assist === true;
    s.lock = lock;
    s.auto = auto;
    Object.assign(s.controls, {
      x: bounded(u.x),
      z: bounded(u.z),
      sprint: u.sprint === true,
      fire: u.fire === true,
      ads: u.ads === true,
    });
    // Commands are retransmitted until acknowledged. A late request can
    // neither repeat a dodge nor overwrite a newer trigger release.
    if (Array.isArray(u.actions)) {
      for (const item of u.actions.slice(0, 12)) {
        if (!Array.isArray(item)) continue;
        const [n, verb] = item;
        if (
          !Number.isSafeInteger(n) ||
          n <= s.ack ||
          !actions.has(verb) ||
          s.moves.length >= 16
        )
          continue;
        s.moves.push(verb);
        s.ack = n;
      }
    }
    return true;
  }
  movePlayer(dt) {
    const awake = this.crew.filter(live);
    if (!awake.length) return;
    // Rotate priority when players fire on the same server tick.
    for (let j = 0; j < awake.length; j++) {
      const s = awake[(j + this.turn) % awake.length];
      if ((s.age += dt) > 0.85) {
        s.controls = freshInput();
        s.auto = false;
        s.moves.length = 0;
      }
      this.use(s);
      for (const verb of s.moves) {
        if (verb === "pull") s.controls.pull = true;
        else if (verb[0] === "g") this.swap(Number(verb[1]));
        else this[verb]();
      }
      s.moves.length = 0;
      super.movePlayer(dt);
      s.target = this.target;
      s.ion = this.ionHits;
      s.arc = this.lastArc;
    }
    this.turn++;
    // Rotate the player at the centre of enemy waves and ground strikes.
    let leader = awake[Math.floor(this.clock / 5) % awake.length];
    if (this.beacon?.active) {
      const { x, z } = this.beacon;
      const atKit = this.nearest(x, z);
      if (atKit && Math.hypot(atKit.p.x - x, atKit.p.z - z) < 1.5)
        leader = atKit;
    }
    this.use(leader);
  }
  nearest(x, z, injured = false) {
    let best,
      d = Infinity;
    for (const s of this.crew) {
      if (!live(s) || (injured && s.p.hp >= s.p.maxHp)) continue;
      const dist = (s.p.x - x) ** 2 + (s.p.z - z) ** 2;
      if (dist < d) {
        d = dist;
        best = s;
      }
    }
    return best;
  }
  nearestPlayer(x, z, injured) {
    const s = this.nearest(x, z, injured);
    if (!s) return null;
    this.use(s);
    return s.p;
  }
  updateEnemies(dt) {
    if (this.pathTimer <= dt) {
      for (const s of this.crew)
        if (live(s) && s !== this.actor) s.routes.fill(s.p.x, s.p.z);
    }
    super.updateEnemies(dt);
  }
  moveEnemy(e, _, dt) {
    const near = this.nearestPlayer(e.x, e.z);
    if (near) super.moveEnemy(e, near, dt);
  }
  aimStrike(hit) {
    // All surviving bosses use a single strike clock. Three active bosses
    // can split the warning early, but never stack damage on one player.
    const stage = hit.boss
      ? Math.max(this.chiefStage, this.bosses.length >= 3 ? 2 : 1)
      : 0;
    // On the faster strike clock a trio needs space for one rescuer.
    const trio = this.teamSize === 3 && this.tier.pressure > 0;
    if (!stage) {
      hit.r = this.teamSize <= 2 || trio ? 1.8 : 2.68;
      hit.damage = 6 + this.teamSize * 2 + this.tier.pressure;
      if (this.tier.pressure) hit.cooldown = 8.26 * this.tier.tempo;
      return;
    }
    hit.r = stage === 1 ? 3.24 : 2.56;
    hit.t = hit.life = stage === 3 ? 1.62 : 1.92;
    hit.damage = 8 + 2 * this.teamSize + 2 * stage + this.tier.pressure * 2;
    hit.cooldown =
      (6 - stage + (this.teamSize <= 2 ? 1.25 : trio ? 0.625 : 0)) *
      this.tier.tempo;
    if (stage === 1) return;
    // Freeze the targets at the warning, and spread the second reticle.
    // Overlapping circles are still one attack per player.
    const candidates = this.crew.filter((s) => live(s) && s !== this.actor);
    const distance = (s) => (s.p.x - hit.x) ** 2 + (s.p.z - hit.z) ** 2;
    candidates.sort((a, b) => distance(b) - distance(a));
    hit.extra = [];
    for (const s of candidates) {
      if (
        strikePoints(hit).some(
          (v) => Math.hypot(v.x - s.p.x, v.z - s.p.z) < 1.5,
        )
      )
        continue;
      hit.extra.push({ x: s.p.x, z: s.p.z, seat: s.id });
      if (stage === 2) break;
    }
  }
  resolveStrike(hit) {
    const original = this.actor;
    const spots = strikePoints(hit);
    for (const s of this.crew) {
      if (!live(s)) continue;
      const impact = spots.find(
        (v) => (s.p.x - v.x) ** 2 + (s.p.z - v.z) ** 2 < hit.r ** 2,
      );
      if (
        !impact &&
        s.id !== this.warned &&
        !spots.some((v) => v.seat === s.id)
      )
        continue;
      this.use(s);
      this.strain = s.strain;
      super.resolveStrike(impact ? { ...hit, x: impact.x, z: impact.z } : hit);
      s.strain = Math.min(1, this.strain);
    }
    this.use(live(original) ? original : this.crew.find(live) || original);
  }
  wound(...args) {
    const start = this.numbers.length;
    const previous = this.actor.kills;
    const chief = args[0].type === 4 && !args[0].dead ? args[0] : null;
    const plated = chief?.plate > 0;
    const dead = super.wound(...args);
    if (chief && !chief.hp && this.bosses.includes(chief)) {
      this.bossKills++;
      this.bosses = this.bosses.filter((b) => b !== chief);
      this.boss = this.bosses[0] || null;
      this.chiefStage = Math.max(0, ...this.bosses.map((b) => b.stage));
      if (!this.bosses.length) {
        this.danger = null;
        this.strikeIn = 8;
      }
    } else if (plated && chief.hp > 0 && !chief.plate) {
      // A coordinated armor break also clears a pocket around the boss.
      this.breachAt = this.clock;
      this.event("breach");
      chief.wind = 0;
      chief.wait = 1.2;
      for (const s of this.crew) {
        if (!live(s)) continue;
        s.p.charge = Math.min(100, s.p.charge + 24);
        s.p.hp = Math.min(s.p.maxHp, s.p.hp + 18);
        s.strain = 0;
      }
      pulseRing(this, chief.x, chief.z, 6, "ffdb62");
      this.splash(chief.x, chief.z, 6, 235);
    }
    if (this.actor.kills !== previous) {
      this.actor.lastKill = this.clock;
      this.actor.bonus = this.lastBonus;
      this.actor.headshot = this.lastHead;
    }
    for (let i = start; i < this.numbers.length; i++)
      this.numbers[i].actor = this.actor.id;
    return dead;
  }
  creditKill(crit) {
    super.creditKill(crit);
    this.actor.kills++;
    if (crit) this.actor.heads++;
  }
  finish(win) {
    if (!win && this.mode === "play" && this.crew.some(live)) {
      const s = this.actor;
      s.down = this.teamSize === 2 ? 8 : 10;
      if (this.teamSize === 2) {
        const partner = this.crew.find(live);
        partner.p.invul = Math.max(partner.p.invul, 1.8);
      }
      s.controls = freshInput();
      s.auto = false;
      s.moves.length = 0;
      s.target = null;
      s.p.hurt = s.p.aim = s.p.flash = s.p.frenzy = 0;
      this.notify("down");
      return;
    }
    super.finish(win);
  }
  rescue(dt) {
    for (const s of this.crew) {
      if (s.p.hp > 0 || !s.connected) continue;
      const helper = this.nearest(s.p.x, s.p.z);
      if (!helper) return;
      const near = Math.hypot(helper.p.x - s.p.x, helper.p.z - s.p.z) < 2.35;
      s.aid = near ? helper.id : 0;
      s.down = Math.max(0, s.down - dt * (near ? 4 : 1));
      if (s.down > 0) continue;
      if (near) helper.revives++;
      else {
        s.p.x = helper.p.x - Math.sin(helper.p.yaw) * 1.2;
        s.p.z = helper.p.z - Math.cos(helper.p.yaw) * 1.2;
      }
      this.preparePlayer(s.p);
      s.p.hp = Math.round(s.p.maxHp * (near ? 0.85 : 0.55));
      s.p.invul = 2;
      this.events.push([s.id, "revived", s.aid]);
      s.aid = 0;
    }
  }
  offerSupply() {
    super.offerSupply();
    this.decision = 12;
    for (const s of this.crew) s.vote = -1;
  }
  vote(id, n, wave) {
    const s = this.getSeat(id);
    if (
      this.mode !== "upgrade" ||
      wave !== this.wave ||
      !s?.connected ||
      !Number.isInteger(n) ||
      !this.options[n]
    )
      return false;
    s.vote = n;
    return true;
  }
  settle(owner) {
    const votes = this.options.map(() => 0);
    for (const s of this.crew) if (s.connected && s.vote >= 0) votes[s.vote]++;
    const top = Math.max(...votes);
    const captain = this.getSeat(owner)?.vote;
    const pick = votes[captain] === top ? captain : votes.indexOf(top);
    // Repair applies to everyone. The base class handles the current seat.
    if (this.options[pick].id === "repair") {
      for (const s of this.crew)
        if (s !== this.actor) {
          s.p.maxHp += 35;
          s.p.hp = s.p.maxHp;
        }
    }
    this.decision = 0;
    this.events.push([0, "perk", this.options[pick].name]);
    this.choose(pick);
  }
  step(dt, owner) {
    if (!this.crew.some((s) => s.connected)) return;
    if (this.delay > 0) {
      this.delay = Math.max(0, this.delay - dt);
      return;
    }
    if (this.mode === "upgrade") {
      if (
        (this.decision -= dt) <= 0 ||
        this.crew.every((s) => !s.connected || s.vote >= 0)
      )
        this.settle(owner);
      return;
    }
    if (this.mode !== "play") return;
    if (!this.crew.some(live)) return super.finish(false);
    this.rescue(dt);
    super.step(dt);
  }
  notify(name, value) {
    const s = this.actor;
    if (name === "shot") {
      s.shots++;
      this.tracers.at(-1).actor = s.id;
    }
    if (name === "hit") {
      s.hits++;
      s.lastHit = value;
    }
    if (name === "alert") this.warned = s.id;
    if (this.events.length < 96) this.events.push([s.id, name, value]);
  }
  // A compact impact is enough for every GPU to create its own debris.
  // No server update or network packet is spent on individual flying sparks.
  spray(point, direction, kind, count) {
    if (this.events.length < 80)
      this.events.push([this.actor.id, "spray", point, direction, kind, count]);
  }
  updateEffects(dt) {
    this.shells.length = 0;
    this.collectHealth(dt);
  }
  summary() {
    return {
      win: this.mode === "won",
      difficulty: this.difficulty,
      bossKills: this.bossKills,
      wave: this.wave,
      time: Math.floor(this.clock),
      kills: this.kills,
      heads: this.heads,
      score: this.score,
      crew: this.crew.map(({ id, name, kills, heads, revives }) => ({
        id,
        name,
        kills,
        heads,
        revives,
      })),
    };
  }
  snapshot(round) {
    const state = {};
    for (const key of [
      "wave",
      "waveTotal",
      "teamSize",
      "goal",
      "difficulty",
      "bossCount",
      "bossKills",
      "phaseSlot",
      "phaseStage",
      "chiefStage",
      "phaseAt",
      "breachAt",
      "queued",
      "remaining",
      "clock",
      "score",
      "kills",
      "heads",
      "combo",
      "chain",
      "bestChain",
      "freeze",
      "intro",
      "rewardTimer",
      "flank",
      "reinforce",
      "shatters",
      "evades",
      "crates",
      "breakTime",
      "beacon",
      "danger",
      "shockwave",
      "pulseX",
      "pulseZ",
      "shots",
      "pickups",
      "barrels",
    ])
      state[key] = this[key];
    // All clients receive the same snapshot. A reconnect needs no replay.
    const fx = {};
    for (const key of [
      "arcs",
      "rings",
      "marks",
      "numbers",
      "pools",
      "tracers",
      "impacts",
      "particles",
    ]) {
      if (this[key].length) fx[key] = this[key].splice(0);
    }
    return {
      kind: "world",
      round,
      mode: this.mode,
      delay: this.delay,
      decision: this.decision,
      options: this.mode === "upgrade" ? this.options : [],
      state,
      perks: [...this.perks],
      enemies: this.enemies.map(packEnemy),
      actors: this.crew.map((s) => ({
        id: s.id,
        p: packPlayer(s.p),
        connected: s.connected,
        kills: s.kills,
        lastKill: s.lastKill,
        bonus: s.bonus,
        headshot: s.headshot,
        heads: s.heads,
        revives: s.revives,
        shots: s.shots,
        hits: s.hits,
        lastHit: s.lastHit,
        down: s.down,
        aid: s.aid,
        ion: s.ion,
        arc: s.arc,
        target: s.target?.e?.id,
        vote: s.vote,
        ack: s.ack,
        seq: s.seq,
      })),
      events: this.events.splice(0),
      fx,
    };
  }
}
