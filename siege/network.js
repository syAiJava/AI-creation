// We predict our own movement, view, and weapon animations for immediate
// feedback. Only the shared simulation can hurt an enemy or award a kill.
class TeamView extends Outbreak {
  constructor(room, id, sendNow) {
    super();
    const member = room.members.find((m) => m.id === id);
    this.start(member.gun, room.mode === "endless", room.mode !== "classic");
    this.online = true;
    this.id = id;
    this.round = room.round;
    this.sendNow = sendNow;
    this.delay = 3;
    this.synced = false;
    this.sequence = this.actionNumber = 0;
    this.pending = [];
    this.samples = new Map();
    this.actors = [];
    this.allies = [];
    this.adjustX = this.adjustZ = 0;
    this.event = (name, v) => audioFX.cue(name, v);
    this.setLock(config.lockMode, config.autoFire);
    this.assisted = true;
    this.assist = config.assist;
    this.shake = config.shake / 100;
  }
  resolveShot(p, w, f, a, automatic) {
    if (!automatic) p.ammo[p.gun]--;
    this.event("shot", p.gun);
  }
  collectHealth() {} // Never grant health based on a predicted position.
  queue(verb) {
    if (this.mode !== "play" || !this.synced || !this.player.hp || this.pending.length >= 12) return false;
    this.pending.push([++this.actionNumber, verb]);
    queueMicrotask(this.sendNow);
    return true;
  }
  reload() {
    if (!this.player.reload && this.player.ammo[this.player.gun] < this.capacity() && this.queue("reload"))
      super.reload();
  }
  swap(i) {
    if (this.player.gun !== i && this.queue("g" + i)) super.swap(i);
  }
  dash() {
    if (!this.player.dodgeCd && this.queue("dash") && !this.delay) super.dash();
  }
  pulse() {
    if (!this.player.pulseCd) this.queue("pulse");
  }
  rage() {
    if (this.player.charge >= 100) this.queue("rage");
  }
  inspect() {
    if (this.queue("inspect")) super.inspect();
  }
  packet() {
    const p = this.player;
    const playing = this.mode === "play" && p.hp > 0;
    const u = playing ? this.input : freshInput();
    if (!playing) this.pending.length = 0;
    const seq = ++this.sequence;
    this.samples.set(seq, { x: p.x, z: p.z });
    if (this.samples.size > 36) this.samples.delete(this.samples.keys().next().value);
    return {
      round: this.round,
      wave: this.wave,
      seen: this.seenTick,
      seq,
      x: u.x,
      z: u.z,
      fire: u.fire,
      ads: u.ads,
      sprint: u.sprint,
      yaw: p.yaw,
      pitch: p.pitch,
      lock: this.lockMode,
      auto: playing && this.autoFire,
      assist: this.assist,
      actions: this.pending.slice(),
    };
  }
  reconcile(own, reset) {
    const next = own.p,
      p = this.player;
    this.pending = this.pending.filter(([n]) => n > own.ack);
    this.sequence = Math.max(this.sequence, own.seq);
    this.actionNumber = Math.max(this.actionNumber, own.ack);
    if (reset || !next.hp || !p.hp) {
      this.player = { ...next, ammo: next.ammo.slice() };
      this.adjustX = this.adjustZ = 0;
      this.samples.clear();
      this.pending.length = 0;
      this.target = null;
      return;
    }
    // Compare against the sample acknowledged by the server, preserving
    // movement made during the round trip. Settle precisely after stopping.
    const sample = this.samples.get(own.seq);
    const moving = sample && (this.input.x || this.input.z || p.dash || next.dash);
    this.adjustX = next.x - (moving ? sample.x : p.x);
    this.adjustZ = next.z - (moving ? sample.z : p.z);
    if (Math.hypot(this.adjustX, this.adjustZ) > 4.8) {
      p.x = next.x;
      p.z = next.z;
      this.adjustX = this.adjustZ = 0;
    }
    for (const key of ["maxHp", "hp", "charge", "frenzy", "hurt", "hurtAngle", "invul", "pulseCd"])
      p[key] = next[key];
    if (!this.pending.some(([, verb]) => verb === "dash")) p.dodgeCd = next.dodgeCd;
    if (!this.pending.some(([, verb]) => verb[0] === "g")) {
      if (p.gun !== next.gun) {
        p.gun = next.gun;
        p.spool = next.spool;
        p.equip = next.equip;
        p.kick = p.kickX = 0;
      }
      if (!this.pending.some(([, verb]) => verb === "reload")) {
        p.loadTime = next.loadTime;
        p.reload = next.reload;
        p.ammo = next.ammo.slice();
      }
    }
    if (this.autoFire && this.lockMode !== "off") {
      const e = this.enemies.find((e) => e.id === own.target && !e.dead);
      if (e && e !== this.target?.e) this.target = this.visibleLock(e, this.frame().eye);
      if (!e && !this.target) {
        p.yaw += deltaAngle(next.yaw, p.yaw) * 0.38;
        p.pitch = mix(p.pitch, next.pitch, 0.38);
      }
    }
  }
  receive(data, room, force = false) {
    const reset = force || !this.synced || data.state.wave !== this.wave;
    // Slower links get fewer intermediate poses. Spread the blend across
    // that interval without delaying recoil, aiming, hit markers or damage.
    const gap = reset ? 0 : data.tick - this.seenTick;
    this.blendRate = gap > 5 ? Math.max(9, 115 / gap) : 23;
    this.seenTick = data.tick;
    // Packets contain only the simulation fields exported by the server.
    Object.assign(this, data.state);
    this.time = this.clock;
    this.perks = new Set(data.perks);
    this.options = data.options;
    this.decision = data.decision;
    this.delay = data.delay;
    const previous = new Map(this.enemies.map((e) => [e.id, e]));
    this.enemies = data.enemies.map((a) => {
      const next = unpackEnemy(a),
        e = previous.get(next.id);
      if (reset || !e) {
        next.pose = poseOf(next);
        return next;
      }
      const { x, z, yaw, step, gait, bank, look, pivot, turnArc, air } = e;
      // Preserve short hits and the first knee drop between network ticks.
      // A newer shot can arrive during the previous reaction.
      const newHit = next.flinch > 0 && (next.flinch > (e.to?.flinch ?? e.flinch) || (next.dead && !e.dead));
      if (newHit) beginReaction(e);
      const flinch = newHit
        ? Math.min(reactionLength, next.flinch + 0.057)
        : Math.min(e.flinch, next.flinch + 0.041);
      const dead = next.dead ? e.dead || Math.max(0.001, next.dead - 0.065) : 0;
      if (!next.hitZone && flinch) next.hitZone = e.hitZone;
      const layers = e.layers || attackLayers(e);
      next.layers = attackLayers(next);
      Object.assign(e, next, {
        x,
        z,
        yaw,
        step,
        gait,
        bank,
        look,
        pivot,
        turnArc,
        air,
        flinch,
        dead,
        layers,
        to: next,
        sampleAge: 0,
      });
      return e;
    });
    this.bosses = this.enemies.filter((e) => e.type === 4 && e.hp > 0);
    this.boss = this.bosses[0] || null;
    this.actors = data.actors.map((a) => {
      const member = room.members.find((m) => m.id === a.id);
      const to = unpackPlayer(a.p);
      const before = this.actors.find((s) => s.id === a.id);
      const p = { ...to };
      if (a.id !== this.id && before && !reset && before.connected && before.p.hp && to.hp) {
        for (const key of ["x", "z", "yaw", "pitch", "bob", "walk", "rotor", "sideStep", "forwardStep"])
          p[key] = before.p[key];
        if (a.shots > before.shots) p.flash = 0.056;
      }
      return { ...member, ...a, connected: a.connected && !!member, p, to };
    });
    this.allies = this.actors.filter((s) => s.id !== this.id && s.connected);
    const own = this.actors.find((a) => a.id === this.id);
    // A skipped frame may have held our only impact cue. Recover one real
    // confirmed hit, never replay a burst or an old hit after reconnecting.
    let events = data.events;
    if (
      !reset &&
      own.lastHit &&
      own.hits > this.me?.hits &&
      !events.some(([id, name]) => id === this.id && name === "hit")
    )
      events = [...events, [this.id, "hit", own.lastHit]];
    this.me = own;
    this.streakTime = Math.max(0, 0.88 - (this.clock - (own.lastKill ?? -1)));
    this.lastHead = own.headshot;
    this.lastBonus = own.bonus;
    this.reconcile(own, reset);
    this.ionHits = own.ion;
    this.lastArc = own.arc;
    this.hits = own.hits;
    this.bullets = own.shots;
    this.synced = true;
    if (reset) {
      this.hitTime = this.hitPulse = this.multiTimer = 0;
      this.input = freshInput();
      this.tracers.length = this.particles.length = this.impacts.length = this.numbers.length = 0;
    }
    for (const key of ["marks", "tracers", "impacts", "rings", "arcs", "pools", "particles", "numbers"]) {
      const items = key === "numbers" ? data.fx.numbers?.filter((n) => n.actor === this.id) : data.fx[key];
      if (!items) continue;
      const pool = this[key];
      pool.push(...items);
      const limit = { marks: 92, particles: 460, numbers: 42, pools: 27, arcs: 36 }[key] || 40;
      if (pool.length > limit) pool.splice(0, pool.length - limit);
    }
    if (reset) this.interpolate(1);
    for (const [id, name, value, dir, kind, count] of events) {
      if (name === "spray") {
        this.spray(value, dir, kind, id === this.id ? count : Math.ceil(count * 0.54));
        continue;
      }
      if (name === "revived" || name === "down" || name === "perk") {
        const actor = room.members.find((m) => m.id === id);
        if (name === "perk") teamNotice("全队强化 · " + value);
        else if (actor) teamNotice(actor.name + (name === "down" ? " 倒地，靠近救援" : " 已重返战斗"));
        continue;
      }
      if (id === this.id) {
        if (name === "hit") {
          this.hitTime = value >= 3 ? 0.2 : 0.145;
          this.hitPulse = value >= 3 ? 0.18 : 0.103;
          this.marker = ["", "hit", "crit", "kill", "head"][value];
        }
        if (name === "multi") {
          this.lastBurst = value;
          this.multiTimer = 0.86;
        }
        if (name === "hurt" || name === "pulse") this.shakeAmount = Math.max(this.shakeAmount, 0.018);
      }
      if (["shot", "reload", "swap", "insert", "bolt", "spin", "dash", "wave", "upgrade"].includes(name))
        continue;
      if (name === "chief" || name === "breach") {
        this.shakeAmount = Math.max(this.shakeAmount, 0.014);
        this.event(name, value);
      } else if (id === this.id || ["boom", "alert", "spit", "hunt"].includes(name)) this.event(name, value);
    }
  }
  interpolate(dt) {
    const f = clamp(1 - Math.exp(-(this.blendRate || 23) * dt));
    for (const e of this.enemies) {
      const n = e.to;
      if (!n) {
        if (dt < 1 && (e.flinch || e.dead)) {
          e.flinch = Math.max(0, e.flinch - dt);
          if (e.dead) e.dead += dt;
          e.pose = poseOf(e);
        }
        continue;
      }
      e.sampleAge += dt;
      if (n.dead)
        e.dead = Math.min(
          n.dead + 0.16,
          Math.max(e.dead, mix(e.dead + dt, n.dead + Math.min(0.14, e.sampleAge), f)),
        );
      e.flinch = Math.max(0, e.flinch - dt);
      e.look = mix(e.look || 0, n.look, f);
      if (n.pivot || e.pivot) {
        // Finish a plant in forward time, even when intermediate packets
        // were dropped. Do not rewind the second foot through its stride.
        const end = Math.sign(e.pivot);
        e.pivot = n.pivot ? mix(e.pivot, n.pivot, f) : mix(e.pivot, end, f);
        e.turnArc = mix(e.turnArc, n.turnArc, f);
        if (!n.pivot && Math.abs(e.pivot) > 0.995) e.pivot = e.turnArc = 0;
      }
      e.x = mix(e.x, n.x, f);
      e.z = mix(e.z, n.z, f);
      e.step = mix(e.step, n.step, f);
      e.yaw += deltaAngle(n.yaw, e.yaw) * f;
      e.gait = mix(e.gait, n.gait, f);
      e.bank = mix(e.bank, n.bank, f);
      e.air = mix(e.air, n.air, f);
      // Blend pose weights across wind-up, contact and interruption.
      // Damage, warning rings and health still come from the latest tick.
      const a = e.layers,
        b = n.layers;
      a.back = mix(a.back, b.back, f);
      a.strike = mix(a.strike, b.strike, f);
      a.follow = mix(a.follow, b.follow, f);
      a.crouch = mix(a.crouch, b.crouch, f);
      e.pose = poseOf(e);
    }
    for (const m of this.allies) {
      const p = m.p;
      for (const k of ["x", "z", "pitch", "bob", "walk", "sideStep", "forwardStep"])
        p[k] = mix(p[k], m.to[k], f);
      for (const k of ["yaw", "rotor"]) p[k] += deltaAngle(m.to[k], p[k]) * f;
      p.flash = Math.max(0, p.flash - dt);
    }
  }
  step(dt) {
    if (!this.synced || this.mode !== "play" || this.delay > 0) return;
    this.time += dt;
    this.clock += dt;
    for (const k of ["hitTime", "hitPulse", "multiTimer", "intro", "streakTime", "rewardTimer", "breakTime"])
      this[k] = Math.max(0, this[k] - dt);
    if (this.player.hp > 0) {
      const f = 1 - Math.exp(-11 * dt);
      this.player.x += this.adjustX * f;
      this.player.z += this.adjustZ * f;
      this.adjustX *= 1 - f;
      this.adjustZ *= 1 - f;
      super.movePlayer(dt);
    }
    this.updateEffects(dt);
  }
}
