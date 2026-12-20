// The party preview and the authoritative build must agree on combat caps.
const raidRules = (() => {
  const chambers = ["灰烬门廊", "寒星回廊", "余烬王座"];
  const duration = 180;
  const progression = [
    "gear",
    "gearCount",
    "lastSlot",
    "shards",
    "xp",
    "level",
    "need",
    "charge",
    "at",
    "hero",
  ];
  function limitStats(stats) {
    return {
      ...stats,
      health: Math.min(stats.health, 3500),
      attack: Math.min(stats.attack, 450),
      critPower: Math.min(stats.critPower, 320),
    };
  }
  const weapons = ["飞剑", "雷链", "火雨"];
  const casts = ["霜震", "流星", "守护", "闪避"];
  const traits = ["穿透飞剑", "跳跃雷链", "范围火雨"];
  const ranges = { 1: 4, 2: 7, 6: 5, 7: 8, 11: 4.5, 12: 7 };
  function cooldowns(build) {
    const { stats, weapon, slots } = build;
    const speed = 1 - stats.haste / 100;
    return [
      [0.32, 0.45, 0.53][weapon] / (1 + stats.rate / 100),
      5 * speed,
      6.5 * speed,
      8 * speed,
      2.1,
      ...slots.map((id) => (id < 0 ? 0 : ranges[id] * speed)),
    ];
  }
  const rescueRange = (stats) => 98 + Math.min(53, (stats.reach - 46) * 0.45);
  return { chambers, duration, progression, limitStats, weapons, casts, traits, cooldowns, rescueRange };
})();
if (typeof module !== "undefined" && module.exports) module.exports = raidRules;
