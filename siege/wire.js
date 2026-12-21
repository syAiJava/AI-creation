// Compact, self-contained snapshots. Each line can replace a dropped frame.
// Only public combat state goes on the wire. No account or seat credentials.
const enemyFields = [
  "x",
  "z",
  "yaw",
  "size",
  "step",
  "gait",
  "hp",
  "max",
  "plate",
  "plateMax",
  "dead",
  "wind",
  "frozen",
  "glow",
  "swipe",
  "prime",
  "lunge",
  "leapX",
  "leapZ",
  "lift",
  "flinch",
  "reel",
  "strike",
  "hitForce",
  "hitFront",
  "hitSide",
  "vx",
  "vz",
  "bossSlot",
  "stage",
  "bank",
  "air",
  "dive",
  "unwind",
  "fromBack",
  "fromStrike",
  "fromFollow",
  "fromCrouch",
  "look",
  "pivot",
  "turnArc",
];
const bodyZones = ["", "head", "body", "arm", "leg", "pulse", "blast"];
const playerFields = [
  "x",
  "z",
  "yaw",
  "pitch",
  "hp",
  "maxHp",
  "gun",
  "charge",
  "cd",
  "reload",
  "loadTime",
  "equip",
  "aim",
  "walk",
  "bob",
  "sideStep",
  "forwardStep",
  "spool",
  "rotor",
  "frenzy",
  "hurt",
  "hurtAngle",
  "invul",
  "dash",
  "dx",
  "dz",
  "dodgeCd",
  "pulseCd",
  "kick",
  "kickX",
  "slide",
  "flash",
  "tilt",
  "spread",
  "inspect",
  "lastShot",
  "blastAngle",
  "burst",
];
function packEnemy(e) {
  const a = [e.id, e.type, e.flinch || e.dead ? bodyZones.indexOf(e.hitZone) : 0];
  for (const field of enemyFields) {
    const value = e[field] || 0;
    // A tiny positive timer still puts a limb in a different phase.
    const event = field === "dead" || field === "wind" || field === "prime" || field === "lunge";
    a.push(event && value ? Math.max(1, Math.round(value * 100)) : Math.round(value * 100));
  }
  while (a.length > 11 && !a.at(-1)) a.pop();
  return a;
}
function unpackEnemy(a) {
  const e = { id: a[0], type: a[1], hitZone: bodyZones[a[2]], heavy: a[1] === 2 || a[1] === 4 };
  for (let i = 0; i < enemyFields.length; i++) e[enemyFields[i]] = (a[i + 3] || 0) / 100;
  e.radius = e.size * 0.309;
  return e;
}
function packPlayer(p) {
  return [p.ammo.slice(), ...playerFields.map((k) => Math.round((p[k] || 0) * 1000))];
}
function unpackPlayer(a) {
  const p = freshPlayer(0);
  p.ammo = a[0];
  for (let i = 0; i < playerFields.length; i++) p[playerFields[i]] = a[i + 1] / 1000;
  return p;
}
