// Each wave entry is [creature, x, y] in the 480 × 270 playfield.
// The atlas and the actual fights share this table.
const floors = [
  {
    name: "霜炬前厅",
    color: "#70eaf7",
    tip: "按住 J 连斩，等敌人靠近后按 K 冻结再挥剑",
    guide:
      "蝙蝠追得快，软泥怪行动慢。把它们引到一起，用冰霜新星冻结，再用剑击碎。红圈填满前冲出攻击范围。",
    waves: [
      [
        ["slime", 111, 126],
        ["slime", 365, 184],
        ["bat", 135, 207],
        ["bat", 346, 106],
      ],
    ],
  },
  {
    name: "萤蕈幽林",
    color: "#85f5af",
    tip: "避开孢子毒雾，用 K 净化周围的毒圈",
    guide:
      "两侧的蘑菇会在你脚下播撒孢子，毒雾会持续数秒。趁荆棘蛙跃起时转向，冲到蘑菇身边用 K 清场。",
    waves: [
      [
        ["cap", 76, 117],
        ["cap", 397, 210],
        ["frog", 148, 205],
        ["frog", 332, 102],
        ["bat", 104, 175],
        ["bat", 395, 133],
      ],
    ],
  },
  {
    name: "骸骨王庭",
    color: "#ff99b8",
    boss: "king",
    tip: "骸冠王半血时会瞬移，用 R 清除弹幕再追击",
    guide:
      "先清理随从，留意骸冠王的重击和扇形弹幕。它受伤过半会瞬移到远端，随后停在原地连续射击。",
    waves: [
      [
        ["slime", 111, 126],
        ["slime", 365, 184],
        ["bat", 135, 211],
        ["bat", 346, 106],
        ["slime", 183, 95],
        ["slime", 277, 224],
        ["king", 240, 99],
      ],
    ],
  },
  {
    name: "赤焰铸炉",
    mechanism: "vents",
    color: "#ffb363",
    tip: "躲开冲锋，诱使敌人站在即将喷火的炉栅上",
    guide:
      "炉栅会轮流点燃，对敌人也会造成伤害。熔甲犀锁定路线后再向侧面闪避。这里有两波敌人，注意保留技能。",
    waves: [
      [
        ["boar", 74, 113],
        ["boar", 397, 207],
        ["ember", 102, 216],
        ["ember", 374, 114],
      ],
      [
        ["boar", 414, 118],
        ["boar", 70, 202],
        ["ember", 117, 104],
        ["ember", 372, 217],
        ["boar", 238, 95],
      ],
    ],
  },
  {
    name: "霜镜冰湖",
    color: "#8cdeff",
    boss: "moth",
    tip: "留意冰晶落点，认准戴金冠的蛾后",
    guide:
      "蛾后会变换位置，散射冰晶并在脚下引发冰刺。半血后出现的蓝色幻影也能攻击，击败戴金冠的真身就能破除幻术。",
    waves: [[["moth", 240, 100]]],
  },
  {
    name: "云海机枢",
    mechanism: "circuit",
    color: "#ffe28a",
    tip: "优先击碎三座雷核，切断电弧并关闭机蜂",
    guide:
      "雷核之间亮起的虚线即将通电。摧毁任意一端可立刻断开电弧。巡雷蜂会不断增援，不必追杀它们。",
    waves: [
      [
        ["core", 86, 203],
        ["core", 240, 99],
        ["core", 394, 203],
        ["drone", 134, 106],
        ["drone", 348, 112],
      ],
    ],
  },
  {
    name: "日蚀祭坛",
    color: "#ff957c",
    boss: "dragon",
    tip: "侧移避开龙息，用空格冲过扩散的震波",
    guide:
      "魔龙吸气时会锁定直线，绕到侧翼输出。半血后龙焰会覆盖更多区域，留好护盾应对陨火，用冲刺穿过震波。",
    waves: [[["dragon", 240, 106]]],
  },
];
const creatures = {
  slime: { name: "软泥怪", hp: 5, speed: 23, range: 27 },
  bat: { name: "暗翼蝠", hp: 3, speed: 43, range: 27 },
  cap: { name: "毒蕈炮手", hp: 8, fixed: true },
  frog: { name: "荆棘蛙", hp: 6 },
  king: { name: "骸冠王", hp: 30, boss: true, speed: 29, range: 52 },
  boar: { name: "熔甲犀", hp: 11 },
  ember: { name: "炉芯灵", hp: 7 },
  moth: { name: "霜镜蛾后", hp: 58, boss: true },
  mirage: { name: "霜镜幻影", hp: 5, gold: 0 },
  core: { name: "雷核", hp: 17, fixed: true, gold: 25 },
  drone: { name: "巡雷蜂", hp: 5, gold: 0 },
  dragon: { name: "蚀日魔龙", hp: 88, boss: true },
};
let stage, checkpoint;
function createFoe([kind, x, y], i, floor = level) {
  const stats = creatures[kind];
  const hp = stats.hp + (["slime", "bat"].includes(kind) ? floor - 1 : 0);
  return {
    ...stats,
    kind,
    x,
    y,
    hp,
    max: hp,
    speed: stats.speed ? stats.speed + (floor - 1) * 4 : 0,
    hit: 0,
    freeze: 0,
    wind: 0,
    rest: 0,
    motion: i * 7,
    shotDelay: 1.5,
    timer: 0.75 + (i % 4) * 0.48,
    cycle: 0,
    action: null,
    face: x < 240 ? 1 : -1,
  };
}
function waveEnemies(n, wave = 0) {
  return floors[n - 1].waves[wave].map((spawn, i) => createFoe(spawn, i, n));
}
function startFloor() {
  stage = {
    info: floors[level - 1],
    wave: 0,
    breakTime: 0,
    clock: 0,
    timer: 1.4,
    cycle: 0,
    spawn: 4,
    hazards: [],
  };
  foes = waveEnemies(level);
}
function updateObjective() {
  const info = stage.info;
  const boss = foes.find((f) => f.boss);
  const cores = foes.filter((f) => f.kind === "core").length;
  const hint = get("hint");
  let tip = info.tip;
  let status = "剩余 " + foes.length + " 只";
  if (stage.breakTime > 0) {
    tip = "下一波即将抵达";
    status = "第 2 波";
  } else if (info.waves.length > 1)
    status = "第 " + (stage.wave + 1) + " / " + info.waves.length + " 波";
  else if (info.mechanism === "circuit")
    status = "雷核 " + (3 - cores) + " / 3";
  else if (boss) {
    const second = boss.hp <= boss.max / 2;
    status = second ? "第二阶段" : "第一阶段";
    if (boss.kind === "king" && second) tip = "骸冠王已经瞬移，冲刺追击";
    if (boss.kind === "moth" && second) tip = "幻影出现，攻击戴金冠的真身";
    if (boss.kind === "dragon" && second)
      tip = "当心交叉龙息与陨火，用 R 护住自己";
  } else if (info.boss) tip = "击败剩下的随从";
  if (get("goal").textContent !== status) get("goal").textContent = status;
  if (hint.textContent !== tip) hint.textContent = tip;
  get("boss").hidden = !boss;
  if (boss) {
    get("bossName").textContent = creatures[boss.kind].name;
    get("bossValue").textContent = boss.hp + " / " + boss.max;
    get("bossFill").style.transform = "scaleX(" + boss.hp / boss.max + ")";
  }
}
function finishHits() {
  foes = foes.filter((f) => f.hp > 0);
  const outOfPower =
    stage.info.mechanism === "circuit" && !foes.some((f) => f.kind === "core");
  const illusionBroken =
    stage.info.boss === "moth" && !foes.some((f) => f.boss);
  if (outOfPower || illusionBroken) {
    for (const f of foes) burst(f, stage.info.color);
    foes = [];
  }
  stage.hazards = stage.hazards.filter(validHazard);
  if (!foes.length && stage.breakTime <= 0) {
    shots = [];
    stage.hazards = [];
    if (stage.wave + 1 < stage.info.waves.length) {
      stage.breakTime = 1.65;
      tone(320, 650, 0.25);
    } else state(practice || level === floors.length ? "won" : "clear");
  }
  updateObjective();
}
function changePhase(f) {
  f.wind = 0;
  f.freeze = 0;
  f.action = null;
  f.cycle = 0;
  stage.hazards = stage.hazards.filter((h) => h.owner !== f);
  if (f.kind === "king") {
    f.x = hero.x >= 240 ? 98 : 382;
    f.y = 156;
    f.shotDelay = 1;
  } else if (f.kind === "moth") {
    const seats = [
      [80, 143],
      [240, 100],
      [400, 195],
    ];
    const index = hero.x < 190 ? 2 : 0;
    [f.x, f.y] = seats[index];
    f.timer = 1.2;
    seats.forEach(([x, y], i) => {
      if (i !== index) foes.push(createFoe(["mirage", x, y], i));
    });
  } else {
    f.timer = 0.55;
    f.x = 240;
    f.y = 120;
  }
  burst(f, stage.info.color);
  tone(145, 75, 0.48);
}
