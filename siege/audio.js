// Layered original effects rendered directly into PCM buffers once. Hits use a
// different frequency range from weapon reports, so they survive sustained fire.
function soundBank(ctx) {
  const random = seeded(904603),
    sample = ctx.sampleRate;
  function clip(duration, build) {
    const wav = ctx.createBuffer(1, Math.ceil(sample * duration), sample);
    const data = wav.getChannelData(0);
    let low = 0,
      body = 0,
      hiss = 0,
      prev = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sample,
        raw = random() * 2 - 1;
      low += (raw - low) * 0.041;
      body += (raw - body) * 0.219;
      hiss = raw - prev;
      prev = raw;
      const x = build(t, raw, low * 4, body * 2.1, hiss * 0.65);
      data[i] = Math.tanh(x) * Math.min(1, (duration - t) * 110);
    }
    return wav;
  }
  const sin = (t, hz) => Math.sin(TAU * t * hz);
  const drop = (t, hz, from, duration) =>
    Math.sin(TAU * (t * hz + (from - hz) * duration * (1 - Math.exp(-t / duration))));
  const fall = (t, s) => Math.exp(-Math.max(0, t) / s);
  function gun(id) {
    const hz = [81, 132, 56, 93][id],
      size = [1, 0.664, 1.93, 0.542][id],
      bass = [1.07, 0.87, 1.47, 1.24][id];
    return clip(0.68 * size, (t, raw, low, body, high) => {
      const crack =
        (raw * 1.38 + high * 0.61) * fall(t, 0.0063 * size) +
        drop(t, 324, 2130, 0.0037) * 0.83 * fall(t, 0.015);
      const kick =
        drop(t, hz, 311, 0.012) * bass * fall(t, 0.059 * size) +
        drop(t, hz * 0.71, 139, 0.038) * 0.6 * fall(t, 0.072 * size);
      const powder = body * 1.37 * fall(t, 0.031 * size) + low * 0.92 * fall(t, 0.071 * size);
      const tail = low * 0.43 * fall(t, 0.126 * size) + body * 0.12 * fall(t, 0.126 * size);
      const bolt = t - 0.042 * size,
        mechanism =
          bolt < 0 ? 0 : (high * 0.29 + sin(bolt, 980) * 0.23 + sin(bolt, 1776) * 0.18) * fall(bolt, 0.013);
      const echo = t - 0.119 * size;
      const slap =
        echo < 0 ? 0 : (body * 0.33 + low * 0.54 + sin(echo, 70) * 0.21) * fall(echo, 0.051 * size);
      const ping = id !== 2 ? 0 : (sin(t, 1960) * 0.16 + sin(t, 1371) * 0.13) * fall(t, 0.15);
      // The body of each report follows the initial crack, with a
      // second, softer reflection from the opposite wall of the street.
      const punch = t - 0.008;
      const transient =
        punch < 0 ? 0 : (drop(punch, hz, 476, 0.008) * 0.82 + body * 0.55) * fall(punch, 0.023 * size);
      const reflect = t - 0.164 * size;
      const street = reflect < 0 ? 0 : (low * 0.39 + body * 0.19) * fall(reflect, 0.086 * size);
      return (
        (crack * 1.29 +
          kick * 0.96 +
          powder +
          tail * 0.8 +
          mechanism * 1.18 +
          slap * 0.82 +
          ping +
          transient +
          street) *
        0.95
      );
    });
  }
  const shots = [gun(0), gun(1), gun(2), gun(3)];
  const motor = clip(0.47, (t, raw, low, body) => {
    const f = t * (92 + 337 * t);
    return (
      (0.48 * Math.sin(f * TAU) + 0.22 * Math.sin(f * TAU * 3.01) + body * 0.28 + low * 0.37) *
      Math.sin((PI * t) / 0.47)
    );
  });
  const spark = clip(
    0.29,
    (t, raw, low, body, high) =>
      (high * 0.42 + body * 0.45 + drop(t, 287, 2927, 0.027) * 0.34) *
      fall(t, 0.058) *
      (0.69 + 0.59 * Math.sin(413 * t)),
  );
  const alert = clip(
    0.189,
    (t) => 0.42 * (sin(t, 659) + 0.26 * sin(t, 1318)) * Math.min(1, t * 180) * fall(t, 0.116),
  );
  const metal = (pitch, duration) =>
    clip(
      duration,
      (t, raw, low, body, high) =>
        (high * 0.8 + body * 0.54) * fall(t, 0.013) +
        (0.48 * sin(t, pitch) + 0.25 * sin(t, pitch * 1.72) + 0.114 * sin(t, pitch * 2.47)) *
          fall(t, duration * 0.23),
    );
  const hit = clip(
    0.159,
    (t, raw, low, body, high) =>
      (body * 0.89 + high * 0.47) * fall(t, 0.018) +
      drop(t, 82, 316, 0.012) * 1.03 * fall(t, 0.039) +
      0.47 * raw * fall(t, 0.05),
  );
  const crit = clip(0.32, (t, raw, low, body, high) => {
    const b = t - 0.032;
    return (
      (high * 0.34 + raw * 0.94) * fall(t, 0.019) +
      drop(t, 194, 738, 0.021) * fall(t, 0.037) +
      sin(t, 1738) * 0.44 * fall(t, 0.063) +
      (b > 0 ? (sin(b, 2745) * 0.42 + sin(b, 2220) * 0.41 + high * 0.174) * fall(b, 0.052) : 0)
    );
  });
  const fracture = clip(0.26, (t, raw, low, body, high) => {
    const tick = t - 0.014,
      shard = t - 0.038;
    return (
      0.77 * drop(t, 137, 953, 0.0071) * fall(t, 0.031) +
      (tick > 0 ? (0.77 * body + 0.62 * high) * fall(tick, 0.009) : 0) +
      (shard > 0 ? (0.65 * sin(shard, 1584) + 0.18 * sin(shard, 2763) + 0.21 * body) * fall(shard, 0.042) : 0)
    );
  });
  const thud = clip(
    0.34,
    (t, _, low, body) =>
      1.35 * drop(t, 39, 125, 0.032) * fall(t, 0.098) +
      low * 0.79 * fall(t, 0.089) +
      body * 0.27 * fall(t, 0.029),
  );
  const boom = clip(
    1.72,
    (t, raw, low, body) =>
      drop(t, 32, 185, 0.038) * 1.32 * fall(t, 0.266) +
      1.72 * low * fall(t, 0.32) +
      body * 1.23 * fall(t, 0.156) +
      raw * 0.61 * fall(t, 0.073),
  );
  const sweep = clip(
    0.44,
    (t, raw, low, body) => (low + body * 0.3 + raw * 0.062) * Math.sin((PI * t) / 0.44) ** 2,
  );
  const shock = clip(
    0.84,
    (t, raw, low, body) =>
      (drop(t, 82, 1762, 0.047) * 0.79 + low * 0.55 + body * 0.28) * fall(t, 0.185) +
      Math.sin(TAU * t * (311 + 117 * t)) * 0.31 * fall(t, 0.281),
  );
  const scream = clip(0.93, (t, raw, low, body) => {
    const pitch = 85 + Math.sin(9 * t) * 5 + Math.sin(t * 43) * 0.8;
    return (
      Math.sin((PI * t) / 0.93) ** 1.7 *
      (sin(t, pitch) * 0.5 +
        sin(t, pitch * 2.96) * 0.24 +
        sin(t, pitch * 4.93) * 0.21 +
        (Math.sin(TAU * 41 * t) + 1.4) * (0.065 * body + 0.196 * low))
    );
  });
  const wash = clip(
    4,
    (t, _, low, body) =>
      (low * 0.31 + body * 0.048) * (0.68 + 0.14 * sin(t, 0.25) + 0.16 * sin(t, 0.75)) +
      0.24 * sin(t, 47) +
      0.095 * sin(t, 69.75) +
      0.07 * sin(t, 94.5),
  );
  return {
    shots,
    motor,
    spark,
    alert,
    hit,
    fracture,
    crit,
    thud,
    landing: clip(0.244, (t, raw, low, body, high) => {
      const grit = t - 0.036;
      return (
        (0.76 * body + 0.72 * low) * fall(t, 0.043) +
        0.84 * drop(t, 57, 159, 0.021) * fall(t, 0.083) +
        (grit > 0 ? (0.238 * high + 0.3 * raw + 0.44 * body) * fall(grit, 0.038) : 0)
      );
    }),
    boom,
    sweep,
    shock,
    scream,
    wash,
    click: metal(632, 0.097),
    bolt: metal(911, 0.176),
    tick: metal(2496, 0.18),
    shell: metal(3826, 0.39),
    chime: metal(1046, 0.54),
  };
}
class Soundscape {
  constructor() {
    this.ctx = null;
    this.volume = 0.68;
    this.music = 0.55;
    this.muted = false;
    this.active = false;
    this.breath = 0;
    this.dropDelay = 0;
    this.footfall = -1;
  }
  setup(context = null, output = null) {
    if (this.ctx) return;
    const ctx = (this.ctx = context || new AudioContext({ latencyHint: "interactive" }));
    this.bank = soundBank(ctx);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9;
    comp.knee.value = 10;
    comp.ratio.value = 4.7;
    comp.attack.value = 0.002;
    comp.release.value = 0.145;
    const master = (this.master = ctx.createGain());
    master.gain.value = 0;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.71 * this.volume;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.music;
    this.musicBus.connect(comp);
    this.score = new BattleScore(ctx, this.musicBus);
    this.bus.connect(comp);
    comp.connect(master);
    master.connect(output || ctx.destination);
    const ambience = ctx.createBufferSource();
    ambience.buffer = this.bank.wash;
    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = 288;
    const bed = ctx.createGain();
    bed.gain.value = 0.205;
    ambience.loop = true;
    ambience.connect(lpf);
    lpf.connect(bed);
    bed.connect(this.bus);
    ambience.start();
    this.sync();
  }
  activate() {
    try {
      if (!this.ctx) this.setup();
      if (this.ctx.state === "suspended") this.ctx.resume()?.catch(() => {});
    } catch {
      this.unavailable = true;
    }
    this.active = true;
    this.sync();
  }
  sync() {
    if (!this.master) return;
    const on = this.active && !this.muted,
      now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(on ? 0.84 : 0, now, 0.021);
    this.bus.gain.setTargetAtTime(0.71 * this.volume, now, 0.024);
    this.musicBus.gain.setTargetAtTime(this.music, now, 0.033);
    if (!on || this.music === 0) this.score?.stop();
  }
  play(sample, gain = 1, pitch = 1, delay = 0, pan = 0) {
    if (!this.bus || this.muted || !this.active || !this.volume || !sample) return;
    const ctx = this.ctx,
      src = ctx.createBufferSource();
    const vol = ctx.createGain();
    src.buffer = sample;
    src.playbackRate.value = pitch;
    vol.gain.value = gain;
    src.connect(vol);
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      vol.connect(stereo);
      stereo.connect(this.bus);
    } else vol.connect(this.bus);
    src.start(ctx.currentTime + delay);
  }
  cue(name, x) {
    if (["upgrade", "won", "dead"].includes(name)) this.score?.stop();
    if (!this.bank || !this.active || this.muted || !this.volume) return;
    const b = this.bank,
      play = (...a) => this.play(...a),
      vary = 0.96 + Math.random() * 0.08;
    switch (name) {
      case "shot":
        play(b.shots[x], [0.68, 0.55, 0.94, 0.402][x], vary);
        play(
          b.shell,
          (x === 3 ? 0.055 : 0.096) + Math.random() * 0.034,
          0.85 + Math.random() * 0.36,
          0.26 + Math.random() * 0.14,
          0.74,
        );
        if (x === 1) {
          play(b.spark, 0.155, 1.28, 0.018, -0.26);
        }
        if (x === 2) {
          play(b.click, 0.39, 0.68, 0.202, 0.4);
          play(b.bolt, 0.38, 0.81, 0.38, 0.24);
        }
        break;
      case "spin":
        play(b.motor, 0.52, 1.11);
        play(b.bolt, 0.26, 0.64);
        break;
      case "arc":
        play(b.spark, 0.51, 1.11);
        play(b.sweep, 0.18, 2.67, 0.036);
        break;
      case "chief":
        play(b.boom, 0.65, 0.73);
        play(b.scream, 0.42, 0.66 + 0.12 * x, 0.07);
        break;
      case "breach":
        play(b.fracture, 0.57, 0.81);
        play(b.shock, 0.58, 1.24, 0.064);
        break;
      case "alert":
        play(b.alert, 0.68, 1);
        play(b.alert, 0.71, 1.26, 0.205);
        play(b.alert, 0.76, 1, 0.41);
        break;
      case "breakPlate":
        play(b.fracture, 0.52, 0.73);
        play(b.bolt, 0.43, 1.6, 0.037);
        play(b.shell, 0.28, 0.5, 0.057, -0.5);
        break;
      case "hit":
        play(b.hit, 0.43, vary, 0.012);
        if (x === 2 || x === 4) {
          play(b.fracture, 0.34, vary, 0.017);
          play(b.crit, 0.264, x === 4 ? 1.04 : 0.956, 0.028);
        }
        if (x >= 3) {
          play(b.thud, 0.368, x === 4 ? 1.12 : 0.86, 0.036);
          play(b.tick, 0.185, x === 4 ? 1.13 : 0.81, 0.057);
        }
        break;
      case "reload":
        play(b.click, 0.49, 0.67);
        play(b.sweep, 0.49, 1.32, 0.18);
        play(b.bolt, 0.41, 0.72, 0.22, -0.35);
        break;
      case "insert":
        play(b.click, 0.55, 0.71);
        play(b.thud, 0.26, 2.5);
        break;
      case "bolt":
        play(b.bolt, 0.42, 0.76);
        play(b.click, 0.42, 1.11, 0.084);
        break;
      case "swap":
        play(b.sweep, 0.61, 1.72);
        play(b.click, 0.46, 0.79, 0.118);
        break;
      case "armor":
        play(b.bolt, 0.44, 1.52, 0.024);
        play(b.shell, 0.19, 0.48, 0.044);
        break;
      case "stone":
        play(b.shell, 0.132, vary, 0.11, -0.47);
        break;
      case "dash":
        play(b.sweep, 0.78, 1.52);
        break;
      case "boom":
        play(b.boom, 0.89, vary);
        break;
      case "pulse":
        play(b.shock, 0.71, 0.76);
        play(b.thud, 0.81);
        break;
      case "rage":
        play(b.shock, 0.63, 0.54);
        play(b.boom, 0.53, 0.72);
        break;
      case "hurt":
        play(b.thud, 0.83, 0.78);
        play(b.hit, 0.62, 0.6);
        break;
      case "snarl":
        if (this.ctx.currentTime < (this.nextVoice || 0)) break;
        this.nextVoice = this.ctx.currentTime + 0.213;
        play(b.scream, 0.226, vary, 0, x * 0.92);
        break;
      case "spit":
        play(b.sweep, 0.36, 1.46);
        break;
      case "hunt":
        play(b.scream, 0.27, 1.77);
        play(b.sweep, 0.19, 2.1, 0.21);
        break;
      case "multi":
        play(b.tick, 0.22, 0.72, 0.033, -0.32);
        play(b.chime, 0.25, 1.49, 0.103, 0.38);
        break;
      case "chain": {
        const pitch = 1 + Math.min(x / 5, 5) * 0.062;
        play(b.chime, 0.21, pitch, 0.038, -0.24);
        play(b.chime, 0.21, pitch * 1.26, 0.093, 0.22);
        play(b.chime, 0.225, pitch * 1.5, 0.159);
        break;
      }
      case "heal":
        play(b.chime, 0.29, 1.2);
        play(b.chime, 0.26, 1.5, 0.079);
        break;
      case "wave":
        play(b.bolt, 0.47, 0.8);
        play(b.click, 0.6, 1.13, 0.17);
        play(b.thud, 0.37, 0.66, 0.18);
        break;
      case "dead":
        play(b.boom, 0.66, 0.52);
        break;
      case "upgrade":
      case "won":
        [1, 1.25, 1.5, 2].forEach((speed, i) => play(b.chime, 0.38, speed * 0.5, 0.135 * i));
    }
  }
  tick(dt, p, g) {
    if (!this.bank || this.muted || !this.active) return;
    if (this.music) this.score?.tick(g);
    if (p.hp < p.maxHp * 0.3) {
      if ((this.breath -= dt) <= 0) {
        this.play(this.bank.thud, 0.28, 1.42);
        this.play(this.bank.thud, 0.168, 1.76, 0.146);
        this.breath = 0.69;
      }
    }
    // Play only the heaviest nearby contact in a short burst. Pose time
    // also works for interpolated squad members and introduces no events.
    this.dropDelay -= dt;
    let gain = 0,
      pan = 0,
      pitch = 1;
    for (const e of g.enemies) {
      if (!e.dead || e.landed || !e.pose || e.pose.landing < 0) continue;
      e.landed = true;
      if (this.dropDelay > 0 || e.pose.landing > 0.16) continue;
      const dx = e.pose.hips[9] - p.x,
        dz = e.pose.hips[11] - p.z;
      const d = Math.hypot(dx, dz);
      const volume = (e.type === 4 ? 0.52 : e.heavy ? 0.32 : 0.205) * clamp(1 - d / (e.type === 4 ? 17 : 9));
      if (volume > gain) {
        gain = volume;
        pitch = e.type === 4 ? 0.61 : e.heavy ? 0.79 : 0.94 + 0.053 * (e.id % 4);
        pan = 0.86 * clamp((dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / Math.max(0.1, d), -1, 1);
      }
    }
    if (gain > 0.02) {
      this.play(this.bank.landing, gain, pitch, 0, pan);
      this.dropDelay = 0.108;
    }
    // The same contact phase drives footsteps, boots and camera.
    const footfall = Math.floor(p.bob / PI);
    if (p.walk > 0.5 && footfall !== this.footfall)
      this.play(this.bank.thud, 0.118, 1.27 + Math.random() * 0.2);
    this.footfall = footfall;
  }
}
