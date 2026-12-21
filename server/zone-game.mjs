// The simulation owns all positions, timers, ammunition, hit tests and rewards.
// Each operator has a separate controller. The horde and its wave exist once.
import {
  Outbreak,
  Routes,
  freshPlayer,
  freshInput,
  packPlayer,
  packEnemy,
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
  constructor(members, mode, seed) {
    super(undefined, seed);
    this.crew = members.map(operator);
    this.events = [];
    this.delay = 2.4;
    this.decision = 0;
    this.turn = 0;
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
    if (!s) return;
    s.connected = connected;
    s.controls = freshInput();
    s.moves = [];
    s.target = null;
    s.auto = false;
    if (!connected) s.vote = -1;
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
    const extra = this.crew.filter((s) => s.connected).length - 1;
    // A headshot still drops a grunt. Scale the heavies, not the basic foes.
    if (e.heavy && extra > 0) {
      e.hp = e.max = Math.round(
        e.hp * (1 + extra * (type === 4 ? 0.65 : 0.16)),
      );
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
  resolveStrike(hit) {
    const original = this.actor;
    for (const s of this.crew) {
      if (!live(s)) continue;
      const inRange = (s.p.x - hit.x) ** 2 + (s.p.z - hit.z) ** 2 < hit.r ** 2;
      if (!inRange && s.id !== this.warned) continue;
      this.use(s);
      this.strain = s.strain;
      super.resolveStrike(hit);
      s.strain = this.strain;
    }
    this.use(live(original) ? original : this.crew.find(live) || original);
  }
  wound(...args) {
    const start = this.numbers.length;
    const previous = this.actor.kills;
    const dead = super.wound(...args);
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
      s.down = 10;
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
    if (name === "hit") s.hits++;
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
