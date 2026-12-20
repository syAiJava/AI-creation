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

// 《疾焰突围》: E minor. Off-beat answers over straight sixteenths.
const rushScore = [
  [40, [55, 59, 64], [76, 0, 71, 74, 76, 79, 78, 74]],
  [36, [55, 60, 64], [76, 0, 0, 72, 71, 67, 0, 69]],
  [43, [55, 59, 62], [71, 74, 0, 79, 0, 78, 74, 71]],
  [38, [54, 57, 62], [69, 0, 66, 69, 74, 0, 78, 74]],
  [40, [55, 59, 64], [76, 0, 71, 74, 76, 79, 83, 0]],
  [36, [55, 60, 64], [81, 79, 76, 0, 72, 76, 0, 79]],
  [45, [57, 60, 64], [81, 0, 76, 72, 69, 72, 76, 0]],
  [35, [54, 59, 63], [78, 75, 71, 0, 0, 71, 75, 78]],
  [36, [55, 60, 64], [79, 0, 0, 76, 72, 0, 76, 79]],
  [38, [54, 57, 62], [81, 0, 0, 78, 74, 0, 78, 81]],
  [40, [55, 59, 64], [83, 0, 79, 78, 76, 0, 71, 74]],
  [35, [54, 59, 62], [78, 0, 74, 71, 0, 0, 66, 71]],
  [36, [55, 60, 64], [72, 76, 79, 0, 83, 81, 79, 76]],
  [45, [57, 60, 64], [81, 0, 76, 72, 69, 0, 72, 76]],
  [35, [54, 59, 63], [75, 78, 83, 0, 81, 78, 75, 71]],
  [40, [55, 59, 64], [76, 0, 0, 71, 64, 0, 67, 71]],
];

// 《蚀日决战》: twelve subdivisions per bar. The low brass call returns
// an octave higher above rolling toms, with a B7 turnaround into E minor.
const eclipseScore = [
  [40, [52, 55, 59], [64, 0, 0, 71, 0, 67, 64, 0, 0, 63, 64, 66]],
  [40, [52, 55, 59], [67, 0, 0, 0, 0, 66, 64, 0, 0, 59, 0, 0]],
  [36, [52, 55, 60], [60, 0, 0, 67, 0, 64, 60, 0, 0, 64, 67, 71]],
  [35, [51, 54, 59], [69, 0, 0, 66, 0, 0, 63, 0, 0, 59, 0, 63]],
  [40, [52, 55, 59], [64, 0, 0, 71, 0, 67, 64, 0, 0, 67, 71, 74]],
  [38, [54, 57, 62], [78, 0, 0, 0, 0, 76, 74, 0, 0, 69, 0, 74]],
  [36, [52, 55, 60], [76, 0, 0, 72, 0, 0, 67, 0, 72, 76, 0, 0]],
  [35, [51, 54, 59], [75, 0, 0, 71, 0, 0, 0, 0, 0, 66, 69, 75]],
  [40, [55, 59, 64], [76, 0, 0, 83, 0, 79, 76, 0, 0, 75, 76, 78]],
  [36, [55, 60, 64], [79, 0, 0, 0, 0, 76, 72, 0, 0, 67, 0, 72]],
  [33, [52, 57, 60], [69, 0, 0, 76, 0, 72, 69, 0, 0, 72, 76, 81]],
  [35, [54, 59, 63], [83, 0, 0, 81, 0, 0, 78, 0, 0, 75, 0, 0]],
  [36, [55, 60, 64], [76, 0, 0, 72, 0, 0, 67, 0, 0, 64, 67, 72]],
  [38, [54, 57, 62], [74, 0, 0, 69, 0, 0, 66, 0, 0, 62, 66, 69]],
  [35, [54, 59, 63], [71, 0, 75, 78, 0, 81, 83, 0, 0, 81, 78, 75]],
  [35, [51, 54, 57], [71, 0, 0, 0, 0, 0, 59, 0, 0, 63, 0, 0]],
];

async function renderScore(
  [score, rushScore, eclipseScore],
  background = false,
) {
  const rate = 24000;
  let pcm;
  const cache = new Map();
  // Reuse note samples across the whole piece. All envelopes start and end at zero.
  function sample(voice, note, held) {
    const key = voice + note + (held ? "+" : "");
    if (cache.has(key)) return cache.get(key);
    const duration = {
      bell: 0.62,
      bass: 0.39,
      strum: 0.19,
      hat: 0.064,
      kick: 0.17,
      tap: 0.115,
      pluck: 0.15,
      strings: 0.16,
      drive: 0.21,
      reed: held ? 0.47 : 0.225,
      brass: held ? 0.475 : 0.16,
      snare: 0.19,
      tom: 0.28,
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
      let env = attack * (1 - u) ** 2 * Math.exp(-2 * u);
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
      if (voice === "pluck")
        value = Math.sin(phase) + 0.46 * Math.sin(3 * phase);
      if (voice === "strings") {
        const bow = Math.min(1, t / 0.009) * (1 - u ** 2);
        env = bow * (1 - 0.4 * u);
        value =
          0.55 * Math.sin(phase * 1.005) +
          0.45 * Math.sin(phase * 0.995) +
          0.56 * Math.sin(2 * phase) +
          0.31 * Math.sin(3 * phase) +
          0.23 * Math.sin(4 * phase) +
          0.14 * Math.sin(5 * phase);
      }
      if (voice === "drive")
        value =
          Math.sin(phase) +
          0.39 * Math.sin(2 * phase) +
          0.21 * Math.sin(3 * phase) +
          0.12 * Math.sin(4 * phase);
      if (voice === "reed" || voice === "brass") {
        const p = phase + 0.14 * Math.sin(32 * t) * u;
        const edge = Math.exp(-6 * t);
        env =
          Math.min(1, t / 0.012) * (1 - 0.48 * u) * Math.min(1, (1 - u) * 5);
        value =
          voice === "reed"
            ? Math.sin(p) +
              0.28 * Math.sin(3 * p) +
              0.16 * edge * Math.sin(5 * p)
            : Math.sin(p) +
              0.52 * Math.sin(2 * p) +
              edge * (0.4 * Math.sin(3 * p) + 0.22 * Math.sin(4 * p));
      }
      if (voice === "tom") {
        const drum = phase + 6 * (1 - Math.exp(-32 * t));
        env = attack * (1 - u) ** 2;
        value = Math.sin(drum) + 0.37 * Math.sin(drum * 1.9);
      }
      if (voice === "kick")
        value = Math.sin(
          2 * Math.PI * (64 * t + 2.2 * (1 - Math.exp(-40 * t))),
        );
      if (voice === "hat" || voice === "tap" || voice === "snare") {
        seed = (seed * 16807) % 2147483647;
        const noise = seed / 1073741824 - 1;
        if (voice === "hat") value = (noise - previous) * 0.6;
        else if (voice === "tap") value = 0.48 * noise + 0.52 * Math.sin(phase);
        else value = 0.8 * noise + 0.57 * Math.sin(phase) * Math.exp(-22 * t);
        previous = noise;
      }
      samples[j] = value * env;
    }
    cache.set(key, samples);
    return samples;
  }
  function mix(voice, note, at, volume, held = false) {
    const wave = sample(voice, note, held);
    const offset = Math.round(at * rate);
    for (let j = 0; j < wave.length; j++)
      pcm[(offset + j) % pcm.length] += volume * wave[j];
  }
  function trailBar(bar, [root, chord, melody]) {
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
  function rushBar(bar, [root, chord, lead]) {
    const base = bar * 2;
    const fill = bar % 4 === 3;
    const picking = bar < 8 ? [0, 2, 1, 2] : [2, 1, 0, 1];
    for (let i = 0; i < 16; i++) {
      const at = base + i / 8;
      const beat = i % 4;
      if (!beat || (i === 11 && bar % 2)) mix("kick", 0, at, 0.86);
      if (i === 4 || i === 12) mix("snare", 52, at, 0.62);
      if (i % 2 === 0 || (fill && i > 11))
        mix("hat", 0, at, beat === 2 ? 0.25 : 0.1);
      if (fill && i >= 13) {
        mix("tom", 48 - (i - 13) * 4, at, 0.56);
      } else if (bar !== 11 || i < 8) {
        mix("pluck", chord[picking[beat]] + 12, at, beat ? 0.2 : 0.26);
      }
      if (i % 2 === 0) {
        const note = lead[i / 2];
        if (note) {
          mix("reed", note, at, 0.49, i < 14 && !lead[i / 2 + 1]);
          mix("bell", note, at + 0.375, 0.092);
        }
        const bass = root + (i === 6 ? 7 : i === 14 ? 12 : 0);
        mix("drive", bass, at, beat ? 0.46 : 0.66);
      }
    }
  }
  function eclipseBar(bar, [root, chord, lead]) {
    const base = bar * 2;
    const fill = bar % 4 === 3;
    for (let i = 0; i < 12; i++) {
      const at = base + i / 6;
      const beat = i % 3 === 0;
      if (lead[i]) {
        mix("brass", lead[i], at, 0.44, i < 11 && !lead[i + 1]);
        // In the second phrase, answer high calls with an octave below.
        if (bar >= 8 && beat) mix("reed", lead[i] - 12, at, 0.18);
      }
      if (i === 0 || i === 5 || i === 6 || (bar >= 8 && i === 8))
        mix("kick", 0, at, 0.94);
      if (i === 3 || i === 9) mix("snare", 49, at, 0.72);
      if (i === 0 || i === 8) mix("tom", 40, at, 0.48);
      if (i === 0 || i === 6)
        chord.forEach((n) => mix("brass", n, at, 0.14, true));
      if (beat || i % 3 === 2)
        mix("drive", root + (beat ? 0 : 12), at, beat ? 0.63 : 0.31);
      if (fill && i >= 8) {
        mix("tom", 54 - (i - 8) * 4, at, 0.68);
        if (i === 11) mix("snare", 52, at + 1 / 12, 0.3);
      } else {
        // Galloping low strings stagger the triplet accents under the lead.
        const step = [0, 7, 12, 0, 7, 0][i % 6];
        mix("strings", root + 12 + step, at, beat ? 0.35 : 0.23);
        if (bar >= 8) mix("pluck", chord[i % 3] + 12, at, 0.19);
        mix("hat", 0, at, beat ? 0.18 : 0.095);
      }
    }
  }
  const mixes = {};
  // Yield between bars only when rendering on the browser's main thread.
  for (const [name, bars, arrange] of [
    ["trail", score, trailBar],
    ["rush", rushScore, rushBar],
    ["eclipse", eclipseScore, eclipseBar],
  ]) {
    pcm = mixes[name] = new Float32Array(rate * 2 * bars.length);
    for (const [bar, notes] of bars.entries()) {
      if (!background) await new Promise((resolve) => setTimeout(resolve, 0));
      arrange(bar, notes);
    }
  }
  return { mixes, rate };
}

// Serialize only our own synthesizer, so file:// and the server use the same
// self-contained worker without fetching another script or any audio files.
async function prepareMusic() {
  const scores = [score, rushScore, eclipseScore];
  if (!window.Worker) return renderScore(scores);
  const program = `
    onmessage = ({ data }) => {
      (${renderScore})(data, true).then(result => {
        postMessage(result, Object.values(result.mixes).map(pcm => pcm.buffer));
      }).catch(() => postMessage(null));
    };
  `;
  let url, worker;
  try {
    url = URL.createObjectURL(new Blob([program], { type: "text/javascript" }));
    worker = new Worker(url);
    const result = await new Promise((resolve) => {
      worker.onmessage = (event) => resolve(event.data);
      worker.onerror = (event) => {
        event.preventDefault();
        resolve(null);
      };
      worker.postMessage(scores);
    });
    if (result) return result;
  } catch {
    // Some local browser policies disable workers. Use small tasks instead.
  } finally {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
  return renderScore(scores);
}

// Rendering samples doesn't open an audio device. Only a browser gesture does that.
let musicData = prepareMusic();
const musicNames = { trail: "雪灯小径", rush: "疾焰突围", eclipse: "蚀日决战" };
// Balance perceived loudness before the shared effects ducking stage.
const musicVolume = 0.046;
const musicLevels = { trail: 1, rush: 1, eclipse: 0.81 };
let audioContext,
  master,
  musicGain,
  tracks,
  playing,
  startedAt,
  offset = 0;
let duelCue = "";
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
    musicGain.gain.value = musicVolume;
    musicGain.connect(master);
    musicData.then(({ mixes, rate }) => {
      tracks = {};
      for (const [name, pcm] of Object.entries(mixes)) {
        const track = audioContext.createBuffer(1, pcm.length, rate);
        track.copyToChannel(pcm, 0);
        tracks[name] = track;
      }
      musicData = null; // The AudioBuffers now own the only copy we need.
      syncAudio();
    });
  }
  if (audioContext.state !== "running") audioContext.resume().catch(() => {});
  syncAudio();
}
function musicCue() {
  if (duelCue) return duelCue;
  if (mode !== "play") return "trail";
  if (!inHorde) {
    if (stage.info.boss) return "eclipse";
    return level >= 4 || hero.hp <= 3 ? "rush" : "trail";
  }
  // Telegraph the boss four seconds early, even if the player can kill it instantly.
  if (horde.boss || horde.age - horde.start >= bossDelay - 4) return "eclipse";
  return horde.age < 2 ? "trail" : "rush";
}
function updateMusic() {
  if (!playing) return;
  const cue = musicCue();
  if (playing.cue === cue) return;
  const now = audioContext.currentTime;
  const fade = playing.cue ? 0.16 : 0.01;
  for (const { name, gain } of playing.layers)
    gain.setTargetAtTime(name === cue ? musicLevels[name] : 0, now, fade);
  playing.cue = cue;
  get("audio").title = "关闭音乐和音效 · 正在播放《" + musicNames[cue] + "》";
}
function syncAudio() {
  if (!audioContext) return;
  const now = audioContext.currentTime;
  const audible =
    sound && foreground && !document.hidden && (duelCue || mode !== "pause");
  master.gain.setTargetAtTime(audible ? 1 : 0, now, 0.005);
  const playMusic =
    audible &&
    (duelCue || mode === "play" || mode === "ready" || mode === "clear");
  if (playing && !playMusic) {
    offset = (now - startedAt + offset) % tracks.trail.duration;
    for (const { source, gain } of playing.layers) {
      gain.setTargetAtTime(0, now, 0.005);
      source.stop(now + 0.04);
    }
    playing = null;
    get("audio").title = get("audio").ariaLabel;
  }
  if (!playMusic || !tracks) return;
  if (!playing) {
    // Start all loops on the same beat. A change of cue only adjusts gains.
    const layers = [];
    for (const [name, buffer] of Object.entries(tracks)) {
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const volume = audioContext.createGain();
      volume.gain.value = 0;
      source.connect(volume).connect(musicGain);
      layers.push({ name, source, gain: volume.gain });
    }
    startedAt = audioContext.currentTime;
    for (const { source } of layers) source.start(startedAt, offset);
    playing = { layers, cue: null };
  }
  updateMusic();
}
function tone(freq, end, duration, volume = 0.16) {
  const a = audioContext;
  if (
    !sound ||
    !a ||
    (mode === "pause" && !duelCue) ||
    document.hidden ||
    !foreground
  )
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
  musicGain.gain.setTargetAtTime(musicVolume, t + 0.09, 0.07);
}
