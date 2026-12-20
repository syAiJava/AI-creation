// “破晓突围” • original drop-D action score. Build a small instrument bank
// once and schedule notes against Web Audio's clock. No network or timers.
function makeBand(ctx) {
  const sr = 32000,
    noise = seeded(120715);
  const env = (t, k) => Math.exp(-t / k);
  const pitch = (t, f, d, k) => Math.sin(TAU * (t * f + d * k * (1 - env(t, k))));
  const jitter = () => noise() * 2 - 1;
  function sample(duration, make, stereo = false) {
    const out = ctx.createBuffer(stereo ? 2 : 1, Math.ceil(sr * duration), sr);
    for (let ch = 0; ch < out.numberOfChannels; ch++) {
      const outCh = out.getChannelData(ch),
        tone = make(ch);
      let slow = 0,
        mid = 0,
        air = 0;
      for (let n = 0; n < outCh.length; n++) {
        const t = n / sr,
          x = jitter();
        slow += (x - slow) * 0.067;
        mid += (x - mid) * 0.34;
        air += (x - air) * 0.72;
        const v = tone(t, slow * 4.24, 2 * (mid - slow), x - air, x);
        outCh[n] = Math.tanh(v) * Math.min(1, (duration - t) * 180);
      }
    }
    return out;
  }
  const kick = sample(
    0.44,
    () => (t, lo, m, hi, w) =>
      1.76 * pitch(t, 52, 156, 0.017) * env(t, 0.114) +
      0.53 * pitch(t, 86, 427, 0.0037) * env(t, 0.053) +
      (0.77 * w + 1.25 * m) * env(t, 0.005) +
      lo * 0.13 * env(t, 0.113),
  );
  const snare = sample(
    0.48,
    () => (t, lo, m, hi, w) => {
      const membrane =
        pitch(t, 178, 123, 0.009) * 1.01 + 0.51 * pitch(t, 322, 59, 0.024) + 0.11 * pitch(t, 579, 38, 0.002);
      return (
        membrane * env(t, 0.066) +
        (w * 0.51 + m * 0.54 + hi * 0.41) * env(t, 0.092) +
        (m * 0.41 + hi * 0.31) * env(Math.abs(t - 0.028), 0.067) +
        lo * 0.12 * env(t, 0.13)
      );
    },
    true,
  );
  const tom = sample(
    0.67,
    () => (t, lo, m, hi) =>
      1.25 * pitch(t, 86, 97, 0.014) * env(t, 0.177) +
      0.51 * pitch(t, 122, 89, 0.009) * env(t, 0.119) +
      (lo + 0.6 * m + hi) * env(t, 0.017) +
      lo * 0.15 * env(t, 0.165),
  );
  function metal(duration, slow) {
    return sample(
      duration,
      (ch) => {
        let a = 0,
          b = 0,
          prev = 0;
        const f = ch ? 1.012 : 0.99;
        return (t, lo, m, hi, w) => {
          const plate = Math.sign(
            Math.sin(TAU * t * 6347 * f) + Math.sin(TAU * t * 3983) + Math.sin(TAU * t * 7124),
          );
          a += (w - a) * 0.574;
          b += (a - b) * 0.84;
          const value = 0.66 * (w - b) + hi * 0.33 + plate * 0.15;
          const tone = value - prev * 0.73;
          prev = value;
          return tone * (0.84 * env(t, slow) + 0.38 * env(t, 0.015)) + (w - b) * env(t, slow * 1.34) * 0.16;
        };
      },
      true,
    );
  }
  const hat = metal(0.15, 0.028),
    open = metal(0.57, 0.142),
    crash = metal(1.9, 0.54);
  // Two separately picked takes, with inharmonic partials and a fast pick.
  // Palm muting shortens both the string and the preamp's bright attack.
  function guitar(mute) {
    return sample(
      mute ? 0.28 : 1.91,
      (ch) => {
        const strings = [
          [73.416, 1],
          [110, 0.778],
          [146.832, 0.486],
        ];
        const modes = [];
        for (const [root, level] of strings) {
          const det = 1 + (ch ? 0.003 : -0.0022) + jitter() * 0.0016;
          for (let n = 1; n <= 13; n++) {
            const hz = root * n * det * (1 + 0.000051 * n * n),
              step = (TAU * hz) / sr;
            const gain =
              (level * Math.sin((ch ? 0.137 : 0.16) * PI * n) * Math.cos(0.073 * PI * n)) / n ** 0.74;
            const decay = Math.exp(-(1 + n * n * 0.026) / (sr * (mute ? 0.065 : 1.19)));
            const phase = jitter() * 0.087;
            modes.push({
              x: Math.sin(phase) * gain,
              y: Math.cos(phase) * gain,
              r: Math.cos(step) * decay,
              i: Math.sin(step) * decay,
            });
          }
        }
        let hp = 0,
          low = 0,
          mid = 0,
          edge = 0,
          cab = 0;
        return (t, lo, m, hi) => {
          const attack = t - (ch ? 0.009 : 0.0005);
          if (attack < 0) return 0;
          let string = 0;
          for (let i = 0; i < modes.length; i++) {
            const a = modes[i],
              x = a.x;
            string += x;
            a.x = a.x * a.r + a.y * a.i;
            a.y = a.y * a.r - x * a.i;
          }
          hp += (string - hp) * 0.034;
          const pick = (hi * 0.63 + m * 0.28) * env(attack, 0.009);
          const amp = Math.tanh((string - 0.79 * hp + pick) * 6.8 + 0.071) - 0.067;
          low += (amp - low) * 0.028;
          mid += (amp - mid) * 0.164;
          edge += (amp - edge) * 0.55;
          cab += (edge - cab) * 0.61;
          const body = 0.78 * (mid - low) + 0.895 * (cab - mid) + low * 0.26 + 0.12 * (edge - cab);
          return (
            (1.45 * body + 0.078 * pick) *
            Math.min(1, attack * 1200) *
            (mute ? env(attack, 0.117) : env(attack, 1.48))
          );
        };
      },
      true,
    );
  }
  const chug = guitar(true),
    power = guitar(false);
  const bass = sample(1.73, () => (t, lo, m) => {
    const phase = TAU * (36.708 * t + 0.061 * (1 - env(t, 0.018)));
    return (
      (1.12 * Math.sin(phase) +
        0.47 * Math.sin(phase * 2 + 0.14) +
        0.28 * Math.sin(phase * 3) +
        0.141 * Math.sin(5 * phase) +
        0.22 * m * env(t, 0.013)) *
      env(t, 1.04) *
      Math.min(1, t * 460)
    );
  });
  // A broad brass section, a bowed string ostinato and a sustained lead.
  const horn = sample(
    2.39,
    (ch) => {
      let filter = 0,
        body = 0;
      return (t, lo, m) => {
        const f = (ch ? 0.997 : 1.003) * (146.832 * t - 0.24 * (1 - env(t, 0.022)));
        const saw = (x) => 2 * (x - Math.floor(x)) - 1;
        const a =
          saw(f) +
          0.6 * saw(f * 1.005 + 0.16) +
          0.71 * saw(f * 0.499 + 0.39) +
          0.43 * saw(2 * f + 0.35) +
          0.17 * m;
        filter += (a - filter) * (0.076 + 0.181 * env(t, 0.32));
        body += (filter - body) * 0.214;
        return body * 1.34 * Math.min(1, t * 14) * env(t, 1.3);
      };
    },
    true,
  );
  const strings = sample(
    0.51,
    (ch) => (t, lo, m) => {
      const v = (ch ? 1.004 : 0.996) * 293.664 * t;
      const saw = (n) => n - Math.floor(n) - 0.5;
      return (
        (saw(v) + saw(1.006 * v + 0.13) + 0.48 * saw(0.5 * v) + 0.17 * m) *
        Math.min(1, t * 47) *
        env(t, 0.129) *
        1.36
      );
    },
    true,
  );
  const lead = sample(
    1.65,
    (ch) => (t, lo, m) => {
      const f = t * 293.664 * (ch ? 1.002 : 0.998) + 0.037 * Math.sin(t * TAU * 5.6) * Math.min(1, t * 6);
      const y =
        Math.sin(f * TAU + 0.75 * Math.sin(TAU * f * 2)) +
        Math.sin(f * TAU * 1.005 + 0.2) * 0.63 +
        0.33 * Math.sin(f * TAU * 3) +
        0.22 * Math.sin(f * TAU * 4.003) +
        m * 0.07 * env(t, 0.043);
      return y * 0.86 * Math.min(1, t * 54) * env(t, 1.32);
    },
    true,
  );
  const boom = sample(
    1.97,
    () => (t, lo, m) => 1.26 * pitch(t, 38, 114, 0.08) * env(t, 0.36) + (lo * 0.74 + m * 0.21) * env(t, 0.42),
  );
  return { kick, snare, tom, hat, open, crash, power, chug, bass, horn, strings, lead, boom };
}

// Sixteenth-note arrangements. Pitched entries use semitones above D.
// Every eighth bar includes a fill, an altered riff and a new response.
class BattleScore {
  constructor(ctx, destination) {
    this.ctx = ctx;
    this.bank = makeBand(ctx);
    const mix = ctx.createDynamicsCompressor();
    mix.threshold.value = -12;
    mix.knee.value = 8;
    mix.ratio.value = 2.45;
    mix.attack.value = 0.009;
    mix.release.value = 0.12;
    mix.connect(destination);
    this.mix = mix;
    // Short, dark room for the drums and horns with a rhythmic slapback.
    this.send = ctx.createGain();
    for (const [t, level, hz] of [
      [0.037, 0.19, 4350],
      [0.073, 0.127, 3160],
      [0.302, 0.146, 2630],
      [0.606, 0.069, 1910],
    ]) {
      const tap = ctx.createDelay(1),
        vol = ctx.createGain(),
        filter = ctx.createBiquadFilter();
      tap.delayTime.value = t;
      filter.type = "lowpass";
      filter.frequency.value = hz;
      vol.gain.value = level;
      this.send.connect(tap).connect(filter).connect(vol).connect(mix);
    }
    this.unit = 60 / 148 / 4;
    this.gate = null;
    this.reset();
  }
  reset() {
    this.stop();
    this.beat = 0;
    this.section = "intro";
    this.wave = 0;
  }
  stop() {
    if (!this.gate) return;
    const now = this.ctx.currentTime;
    this.gate.gain.setTargetAtTime(0, now, 0.026);
    this.room.gain.setTargetAtTime(0, now, 0.015);
    this.gate = null;
  }
  tick(g) {
    if (!g || !["play", "armory"].includes(g.mode)) {
      this.stop();
      return;
    }
    const preview = g.mode === "armory";
    const now = this.ctx.currentTime;
    if (!this.gate) {
      this.gate = this.ctx.createGain();
      this.gate.gain.value = preview ? 0.58 : 1;
      this.gate.connect(this.mix);
      this.room = this.ctx.createGain();
      this.room.gain.value = preview ? 0.58 : 1;
      this.room.connect(this.send);
      if (g.wave !== this.wave) {
        this.beat = g.wave === 1 ? 0 : Math.ceil(this.beat / 16) * 16;
        this.wave = g.wave;
      }
      this.next = now + 0.019;
    }
    // Tab suspension or a large frame must never replay a pile of old notes.
    if (this.next < now - 0.08) this.next = now + 0.012;
    while (this.next < now + 0.205) {
      this.schedule(this.beat++, this.next, g);
      this.next += this.unit;
    }
  }
  note(instrument, at, level, shift = 0, length = 0, wet = false) {
    const src = this.ctx.createBufferSource(),
      v = this.ctx.createGain();
    src.buffer = this.bank[instrument];
    const factor = 2 ** (shift / 12);
    src.playbackRate.value = factor;
    src.connect(v).connect(this.gate);
    if (wet) v.connect(this.room);
    v.gain.setValueAtTime(level, at);
    src.start(at);
    if (length > 0) {
      const end = at + Math.min(length * this.unit, src.buffer.duration / factor);
      v.gain.setValueAtTime(level, Math.max(at, end - 0.027));
      v.gain.linearRampToValueAtTime(0, end);
      src.stop(end + 0.006);
    }
  }
  schedule(beat, at, g) {
    const i = beat % 16,
      bar = Math.floor(beat / 16),
      b = bar % 8;
    if (i === 0) {
      const horde = g.remaining - g.queued;
      this.section =
        g.mode === "armory"
          ? "intro"
          : g.boss?.hp > 0
            ? "boss"
            : bar === 0
              ? "intro"
              : g.player.frenzy || horde > 56 || g.wave > 3
                ? "assault"
                : "advance";
    }
    const boss = this.section === "boss",
      rush = boss || this.section === "assault",
      intro = this.section === "intro";
    const play = (instrument, gain, semi = 0, len = 0, room = false, slip = 0) =>
      this.note(instrument, at + slip, gain, semi, len, room);
    const root = (
      boss
        ? [0, 0, 1, 0, 8, 7, 1, 0]
        : Math.floor(bar / 8) % 2
          ? [0, 0, 8, 10, 0, 3, 5, 7]
          : [0, 0, 3, 5, 0, 0, 8, 10]
    )[b];
    const fill = b % 4 === 3;
    const bridge = bar % 16 === 7 || bar % 16 === 15;
    // A drum break leaves room for the last phrase to ring.
    if (bridge && i < 12) {
      if (!i) {
        play("power", 0.47, root - 12, 10);
        play("horn", 0.36, -2, 13, true);
        play("kick", 0.93);
      }
      if ([2, 5, 7, 8, 10].includes(i)) play("tom", 0.51, 9 - i, 0, true);
      if (i === 4 || i === 6 || i >= 8) {
        play("snare", i % 2 === 0 ? 0.55 : 0.23, 0, 0, true);
        play("snare", 0.23, 1.8, 0, true, 0.043);
      }
      return;
    }
    const turnaround = fill && i >= 12;
    const down = i === 0 || i === 8;
    if (!i && (b % 2 === 0 || boss || rush)) {
      play("crash", b % 4 ? 0.157 : 0.22, (b % 3) - 1, 0, true);
      if (!b || (boss && b % 2 === 0)) play("boom", 0.61);
    }
    if (!turnaround) {
      const kicks = (
        boss
          ? [
              [0, 2, 6, 7, 10, 12, 14],
              [0, 3, 5, 6, 10, 11, 14, 15],
            ]
          : rush
            ? [
                [0, 2, 3, 6, 8, 9, 11, 14],
                [0, 2, 6, 7, 8, 10, 13, 15],
              ]
            : [
                [0, 3, 6, 8, 11, 14],
                [0, 2, 6, 8, 10, 14, 15],
              ]
      )[b % 2];
      if (kicks.includes(i)) play("kick", down ? 0.91 : 0.75, (i % 3) * 0.17);
      if (boss ? i === 8 : i === 4 || i === 12) {
        play("snare", 0.69, boss ? -1 : 0.37, 0, true);
        play("snare", 0.25, 1.76, 0, true, 0.019);
        if (boss) play("tom", 0.45, -3);
      } else if (i === 7 || i === 15 || (intro && [5, 6, 13, 14].includes(i))) {
        play("snare", intro ? 0.29 : 0.153, 1.26, 0, true);
        if (intro || b % 2) play("snare", 0.149, 2.44, 0, false, 0.049);
      }
      if (i % 2 === 0)
        play(i === 14 || (rush && i % 4 === 2) ? "open" : "hat", i % 4 ? 0.136 : 0.203, 1.3 - (i % 3));
      if (rush && i % 4 === 3) play("hat", 0.135, 3.05);
    } else {
      play(i === 12 ? "snare" : "tom", 0.66, [1, 5, 1, -3][i - 12], 0, true);
      if (b === 7 || i >= 14) play("snare", 0.29, 2.02, 0, true, 0.053);
      if (i % 2 === 0) play("kick", 0.67);
      return;
    }
    // Staccato low guitar and bass synchronize on the accented subdivisions.
    const riff = (
      boss
        ? [
            [0, 2, 3, 6, 7, 10, 12, 14],
            [0, 3, 5, 6, 10, 11, 14, 15],
          ]
        : [
            [0, 2, 3, 6, 8, 10, 11, 14],
            [0, 2, 5, 6, 8, 10, 13, 15],
          ]
    )[b % 2];
    if (riff.includes(i)) {
      const shift =
        root + (i >= 13 && b % 2 ? [0, 0, 3, 5][i - 12] : i === 6 && b % 2 === 0 ? (boss ? 1 : 7) : 0);
      const ring = (down && (i === 0 || b >= 6)) || (boss && i === 10);
      const pitch = shift >= 10 ? shift - 12 : shift;
      play("bass", 0.334, pitch, ring ? 3.3 : 1.78);
      if (ring) play("power", rush ? 0.637 : 0.55, pitch, down ? 5.16 : 2.9);
      else if (!intro || i % 2 === 0) play("chug", rush ? 0.73 : 0.621, pitch, 1.69);
    }
    if (!i || (boss && i === 10)) {
      play("horn", boss ? 0.4 : 0.206, root + (boss ? -12 : 0), boss ? 8.8 : 10, true);
      if (boss || b >= 6) play("horn", 0.19, root + 7, 7.56, true, 0.018);
    }
    if (i % 2 === 0 && !intro) {
      const figure = boss ? [0, 1, 0, 7, 0, 1, 7, 8] : [0, 7, 12, 7, 3, 7, 10, 7];
      play("strings", rush ? 0.273 : 0.207, (root >= 8 ? root - 12 : root) + figure[i / 2], 2.61, true);
    }
    // An eight-bar call and response. The second half opens out above the riff.
    if (rush || bar % 16 >= 2) {
      const melody = [
        { 0: [7, 5], 6: [10, 2], 8: [12, 6] },
        { 0: [15, 5], 6: [14, 2], 8: [12, 4], 12: [10, 3] },
        { 0: [7, 4], 6: [10, 2], 8: [15, 6] },
        { 0: [14, 4], 4: [12, 2], 6: [10, 2], 8: [7, 4] },
        { 0: [12, 6], 6: [10, 2], 8: [7, 6] },
        { 0: [5, 4], 4: [7, 4], 10: [3, 2], 12: [5, 4] },
        { 0: [7, 2], 2: [8, 4], 6: [10, 2], 8: [15, 6] },
        { 0: [14, 6], 6: [10, 2], 8: [12, 4] },
      ][b][i];
      if (melody) {
        const key = melody[0] - (boss ? 12 : 0);
        play("lead", boss ? 0.247 : 0.223, key, melody[1], true, 0.006);
        if (boss || b > 4) play("horn", 0.169, key - 5, melody[1] + 0.67, true, 0.011);
      }
    }
  }
}
