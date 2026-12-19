// Original score "雪灯小径": G major, 120 BPM, 16 bars of lightly swung eighths.
// MIDI pitches. Zero is a rest. Each row is bass, chord voicing, melody.
const score = [
  [43, [59, 62, 67], [71, 74, 0, 76, 74, 0, 71, 69]],
  [38, [57, 62, 66], [69, 0, 66, 69, 74, 0, 0, 69]],
  [40, [59, 64, 67], [67, 71, 74, 0, 76, 74, 71, 0]],
  [36, [55, 60, 64], [72, 0, 71, 69, 67, 0, 0, 62]],
  [43, [59, 62, 67], [71, 74, 0, 76, 79, 0, 76, 74]],
  [47, [59, 62, 66], [78, 0, 74, 0, 71, 74, 0, 71]],
  [36, [55, 60, 64], [72, 76, 0, 74, 72, 71, 69, 67]],
  [38, [57, 60, 66], [69, 0, 0, 66, 62, 0, 69, 72]],
  [40, [55, 59, 64], [71, 0, 67, 71, 76, 0, 74, 71]],
  [36, [55, 60, 64], [72, 0, 0, 67, 76, 74, 72, 0]],
  [43, [59, 62, 67], [74, 79, 0, 78, 76, 74, 71, 0]],
  [38, [57, 62, 66], [69, 0, 74, 0, 78, 0, 0, 74]],
  [36, [55, 60, 64], [76, 0, 79, 76, 72, 0, 67, 69]],
  [43, [59, 62, 67], [71, 74, 0, 71, 67, 0, 0, 62]],
  [38, [57, 60, 66], [66, 69, 72, 0, 74, 72, 69, 66]],
  [43, [59, 62, 67], [67, 0, 71, 74, 79, 0, 0, 0]],
];

async function renderScore() {
  const rate = 24000;
  const pcm = new Float32Array(rate * score.length * 2);
  const cache = new Map();
  // Reuse note samples across the whole piece. All envelopes start and end at zero.
  function sample(voice, note) {
    const key = voice + note;
    if (cache.has(key)) return cache.get(key);
    const duration = {
      bell: 0.62,
      bass: 0.39,
      strum: 0.19,
      hat: 0.064,
      kick: 0.17,
      tap: 0.115,
    }[voice];
    const samples = new Float32Array(Math.round(duration * rate));
    const freq = 440 * 2 ** ((note - 69) / 12);
    let seed = 73,
      previous = 0;
    for (let j = 0; j < samples.length; j++) {
      const t = j / rate,
        u = j / (samples.length - 1),
        phase = 2 * Math.PI * freq * t;
      const attack = Math.min(1, t / (voice === "hat" ? 0.001 : 0.006));
      const env = attack * (1 - u) ** 2 * Math.exp(-2 * u);
      let value;
      if (voice === "bell")
        value =
          Math.sin(phase) +
          0.32 * Math.sin(2 * phase) * Math.exp(-10 * t) +
          0.14 * Math.sin(3 * phase) * Math.exp(-16 * t);
      if (voice === "bass")
        value = Math.sin(phase) + 0.28 * Math.sin(2 * phase);
      if (voice === "strum")
        value = Math.sin(phase) + 0.25 * Math.sin(3 * phase);
      if (voice === "kick")
        value = Math.sin(
          2 * Math.PI * (64 * t + 2.2 * (1 - Math.exp(-40 * t))),
        );
      if (voice === "hat" || voice === "tap") {
        seed = (seed * 16807) % 2147483647;
        const noise = seed / 1073741824 - 1;
        value =
          voice === "hat"
            ? (noise - previous) * 0.6
            : 0.48 * noise + 0.52 * Math.sin(phase);
        previous = noise;
      }
      samples[j] = value * env;
    }
    cache.set(key, samples);
    return samples;
  }
  function mix(voice, note, at, volume) {
    const wave = sample(voice, note);
    const offset = Math.round(at * rate);
    for (let j = 0; j < wave.length; j++)
      pcm[(offset + j) % pcm.length] += volume * wave[j];
  }
  for (const [bar, [root, chord, melody]] of score.entries()) {
    // Yield between bars so synthesis never occupies a full game frame on slow CPUs.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const base = bar * 2;
    for (let i = 0; i < 8; i++) {
      const at = base + i * 0.25 + (i % 2 ? 0.026 : 0);
      if (melody[i]) {
        mix("bell", melody[i], at, i % 2 ? 0.78 : 1);
        mix("bell", melody[i], at + 0.375, 0.105);
      }
      if (i === 0 || i === 4) {
        mix("bass", i === 0 ? root : root + 7, at, 0.79);
        mix("kick", 0, at, 0.55);
      }
      if (i === 2 || i === 6) {
        chord.forEach((note, j) => mix("strum", note, at + j * 0.011, 0.235));
        mix("tap", 76, at, 0.24);
      }
      if (i % 2 || bar >= 8) mix("hat", 0, at, i % 2 ? 0.15 : 0.075);
    }
  }
  return { pcm, rate };
}

// Rendering samples doesn't open an audio device. Only a browser gesture does that.
const musicData = renderScore();
let audioContext,
  master,
  musicGain,
  track,
  playing,
  envelope,
  startedAt,
  offset = 0;
let sound = true,
  foreground = true;
function unlockAudio() {
  if (!sound || !window.AudioContext) return;
  if (!audioContext) {
    try {
      audioContext = new AudioContext();
    } catch {
      return;
    }
    master = audioContext.createGain();
    master.gain.value = 0;
    master.connect(audioContext.destination);
    musicGain = audioContext.createGain();
    musicGain.gain.value = 0.046;
    musicGain.connect(master);
    musicData.then(({ pcm, rate }) => {
      track = audioContext.createBuffer(1, pcm.length, rate);
      track.getChannelData(0).set(pcm);
      syncAudio();
    });
  }
  if (audioContext.state !== "running") audioContext.resume().catch(() => {});
  syncAudio();
}
function syncAudio() {
  if (!audioContext) return;
  const now = audioContext.currentTime;
  const audible = sound && foreground && !document.hidden && mode !== "pause";
  master.gain.setTargetAtTime(audible ? 1 : 0, now, 0.005);
  const playMusic =
    audible && (mode === "play" || mode === "ready" || mode === "clear");
  if (playing && !playMusic) {
    offset = (now - startedAt + offset) % track.duration;
    envelope.gain.setTargetAtTime(0, now, 0.005);
    playing.stop(now + 0.04);
    playing = null;
  }
  if (!playMusic || !track || playing) return;
  playing = audioContext.createBufferSource();
  playing.buffer = track;
  playing.loop = true;
  envelope = audioContext.createGain();
  envelope.gain.value = 0;
  envelope.gain.setTargetAtTime(1, now, 0.01);
  playing.connect(envelope).connect(musicGain);
  startedAt = now;
  playing.start(now, offset);
}
function tone(freq, end, duration, volume = 0.16) {
  const a = audioContext;
  if (!sound || !a || mode === "pause" || document.hidden || !foreground)
    return;
  const o = a.createOscillator(),
    g = a.createGain(),
    t = a.currentTime;
  o.type = "triangle";
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.value = volume;
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(g).connect(master);
  o.start();
  o.stop(t + duration);
  // Frequent crowd impacts should not keep the score permanently ducked.
  if (volume < 0.1) return;
  // Briefly leave space for the attack of the original effects.
  musicGain.gain.cancelScheduledValues(t);
  musicGain.gain.setTargetAtTime(0.028, t, 0.012);
  musicGain.gain.setTargetAtTime(0.046, t + 0.09, 0.07);
}
