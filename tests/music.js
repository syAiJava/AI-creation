// Run in the offline bundle with an unlocked AudioContext. Check real output,
// not just the state of the speaker button.
async () => {
  const check = (condition, why) => {
    if (!condition) throw Error(why);
  };
  async function until(condition, why) {
    const deadline = performance.now() + 5000;
    while (!condition()) {
      check(performance.now() < deadline, why);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  freshHorde();
  if (!sound) get("audio").click();
  const initial = playing;
  check(
    initial.cue === "trail" && initial.layers.length === 3,
    "Opening score",
  );
  const loudness = {};
  for (const { name, source } of initial.layers) {
    const track = source.buffer;
    check(source.loop && track.duration === 32, "Unsynchronized loop: " + name);
    const samples = track.getChannelData(0);
    const scale = musicLevels[name] * musicVolume;
    let energy = 0,
      peak = 0;
    for (const sample of samples) {
      energy += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    const rms = scale * Math.sqrt(energy / samples.length);
    check(rms > 0.011 && rms < 0.02 && peak * scale < 0.13, "Volume: " + name);
    check(
      Math.abs(samples[0] - samples.at(-1)) * scale < 0.003,
      "Loop seam: " + name,
    );
    loudness[name] = rms.toFixed(4);
  }
  const meter = audioContext.createAnalyser();
  master.connect(meter);
  const data = new Float32Array(meter.fftSize);
  function signal() {
    meter.getFloatTimeDomainData(data);
    return data.some((value) => Math.abs(value) > 0.0001);
  }
  const audible = (cue) =>
    playing.cue === cue &&
    playing.layers.every(
      ({ name, gain }) =>
        Math.abs(gain.value - (name === cue ? musicLevels[name] : 0)) < 0.02,
    );
  await until(() => audible("trail") && signal(), "Silent opening");
  startHorde();
  horde.age = 6;
  await until(() => audible("rush") && signal(), "Horde music");
  horde.age = bossDelay - 4;
  await until(() => audible("eclipse") && signal(), "Boss warning music");
  check(playing === initial, "Changing music restarted the transport");
  check(get("audio").title.includes("蚀日决战"), "Now playing label");

  togglePause();
  const mark = offset;
  await until(() => !playing && !signal(), "Pause did not silence output");
  get("audio").click();
  get("audio").click();
  check(!playing && offset === mark, "Music advanced while paused");
  togglePause();
  check(offset === mark && playing.cue === "eclipse", "Resume position");
  await until(signal, "Silent after resume");
  get("audio").click();
  tone(120, 720, 0.25);
  await until(() => !playing && !signal(), "Mute leaked effects or music");
  get("audio").click();
  await until(signal, "Silent after unmute");
  horde.start = horde.age;
  await until(() => audible("rush"), "Return to regular combat");

  swapMode(false);
  for (const [floor, cue] of [
    "trail",
    "trail",
    "eclipse",
    "rush",
    "eclipse",
    "rush",
    "eclipse",
  ].entries()) {
    room(floor + 1);
    state("play");
    check(playing.cue === cue, "Expedition floor " + level);
    if (level === 1) {
      hero.hp = 3;
      updateMusic();
      check(playing.cue === "rush", "Low health");
    }
  }
  updateFocus(false);
  updateFocus(true);
  check(!playing && mode === "pause", "Focus must not resume combat");
  master.disconnect(meter);
  return { music: loudness, transitions: "PASS" };
};
