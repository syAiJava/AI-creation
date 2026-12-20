// Small pixel icons are shared between world drops, the buff strip and gear cards.
const gearIcons = [
  [
    "..........kwk",
    ".........kwtk",
    "........kwtk.",
    ".......kwtk..",
    "..kk..kwtk...",
    "..kgkkwtk....",
    "..kgywtk.....",
    "...kgygk.....",
    "..kgkkgyk....",
    ".kgk..kgk....",
    "kgk....kk....",
    "kyk..........",
    "kk...........",
  ],
  [
    "...kk...kk...",
    "..kyskkksyk..",
    ".kswsgggswsk.",
    "kswsbwgwbswsk",
    "kbskbsysbksbk",
    "kk.kswwwsk.kk",
    "...ksbsbsk...",
    "...kbswsbk...",
    "...ksbsbsk...",
    "...kggyggk...",
    "..ksbdbdbsk..",
    "..kkkbsbkkk..",
    ".....kkk.....",
  ],
  [
    "...kkkkkk....",
    "...kswwwsk...",
    "...ktuttuk...",
    "...kdbdbk....",
    "...kgogok....",
    "...kdbdbk....",
    "...kgbggkk...",
    "..kbsbbbswkk.",
    "..kbdbbbswwsk",
    "..kdddbbbbbbk",
    "..kswsssssssk",
    "..kkkkkkkkkkk",
    ".............",
  ],
  [
    ".kgk.....kgk.",
    "..kgk...kgk..",
    "...kgk.kgk...",
    "....kgkgk....",
    "....kgygk....",
    "...kylwlyk...",
    "..kglwwllgk..",
    ".kglwplvplgk.",
    "..kgplpvpgk..",
    "...kgvpvgk...",
    "....kgvgk....",
    ".....kgk.....",
    "......k......",
  ],
];
const itemIcons = [
  [
    gearIcons[0],
    [
      "kwk.......kwk",
      "kwtk.....ktwk",
      ".kwtk...ktwk.",
      "..kwtk.ktwk..",
      "...kwtktwk...",
      "....kwtwk....",
      "..g..kwk..g..",
      "..ygkwkwkgy..",
      "...ygk.kgy...",
      "..ggyg.gygg..",
      ".go..g.g..og.",
      "gy.........yg",
      "k...........k",
    ],
    [
      "....kk...kk..",
      "...krk..kgk..",
      "..krckkkgokk.",
      ".krggyygoggk.",
      ".kgywcgogwgrk",
      "kgygggoggggck",
      "kggkgogkcgck.",
      "kk.kwgkkcck..",
      "..kgokk.kck..",
      ".kgok...kk...",
      ".kyk.........",
      "kgk..........",
      "kk...........",
    ],
  ],
  [
    gearIcons[1],
    tintSprite(gearIcons[1], { s: "r", b: "x", w: "c", g: "y" }),
    [
      "...kpppppk...",
      "..kpvlllvpk..",
      "..kvklllkvk..",
      ".kppvkkkvppk.",
      "klppplglppplk",
      "kvpkllyllkpvk",
      "kk.kvgggvk.kk",
      "..kpvlllvpk..",
      "..kppvlvppk..",
      ".klppvvvpplk.",
      ".kplpvvvplpk.",
      "kpvlpvvvplvpk",
      "kkkkkkkkkkkkk",
    ],
  ],
  [
    tintSprite(gearIcons[2], { b: "e", t: "h", d: "f" }),
    gearIcons[2],
    tintSprite(gearIcons[2], { t: "l", u: "p", b: "v" }),
  ],
  [
    [
      ".....kkk.....",
      "....ktwtk....",
      "...ktwttuk...",
      "..kkttutukk..",
      ".kgygtttgygk.",
      ".kygggggggyk.",
      "kgokkkkkkkogk",
      "kgo.......ogk",
      "kgo.......ogk",
      ".kgo.....ogk.",
      ".kyggkkkggyk.",
      "..kkggyggkk..",
      "....kkkkk....",
    ],
    [
      ".....kgk.....",
      "....kgygk....",
      "...kkgggkk...",
      "..kgyyyyygk..",
      ".kykkkkkkkyk.",
      "kyktwwkwwtkyk",
      "kgkwwwkwwwkgk",
      "kgkwwwkkkwkgk",
      "kgkwwwwwwwkgk",
      ".kyktwwwtkyk.",
      "..kykkkkkyk..",
      "...kgyyygk...",
      "....kkkkk....",
    ],
    gearIcons[3],
  ],
];
function iconFor(item) {
  return itemIcons[item.slot][item.variant];
}
const bonusIcons = [
  [
    "....kkkkk....",
    "...kswwwsk...",
    "....ksssk....",
    "....ks.sk....",
    "...ks...sk...",
    "..ksrrrrrsk..",
    ".ksrwwwrrrsk.",
    ".ksrwrrrmrsk.",
    ".ksrrrmmmmsk.",
    "..ksrmmmmsk..",
    "...ksssssk...",
    "....kkkkk....",
    ".............",
  ],
  [
    "..........kkk",
    ".......kkkhhk",
    ".....kkhhheek",
    "....khhheefk.",
    "...khhhehfkk.",
    "..kheehefk...",
    "..khheeffk...",
    ".keehffkk....",
    ".khheek......",
    ".khefk.......",
    ".khfk........",
    "kykk.........",
    "kk...........",
  ],
  [
    "......k......",
    ".....kyk.....",
    ".....kyk.....",
    "....kywyk....",
    "...kywwwyk...",
    "kkkywwwwwykkk",
    "kyyyyywyyyyyk",
    ".kkgyyyyygkk.",
    "...kgyyygk...",
    "...kgygygk...",
    "..kggkkkggk..",
    "..kk.....kk..",
    ".............",
  ],
  [
    "..kkkkkkkkk..",
    "..kwwwwwwwk..",
    "...ktuuutk...",
    "...ktttttk...",
    "....ktwtk....",
    ".....ktk.....",
    ".....ktk.....",
    "....ktwtk....",
    "...kt...tk...",
    "...ktttttk...",
    "..kwwwwwwwk..",
    "..kkkkkkkkk..",
    ".............",
  ],
  [
    "......kk..kk.",
    ".....kkkehek.",
    ".....kphhek..",
    "..kkkkpkkk...",
    "..klplplplk..",
    ".klwlpppllpk.",
    ".klwppppplpk.",
    ".klpppppvppk.",
    ".kpppppvvvpk.",
    "..kpppvvvvk..",
    "...kpvvvpk...",
    "....kkkkk....",
    ".............",
  ],
];
const dropLabels = new Map();
function labelImage(title, color) {
  if (dropLabels.has(title + color)) return dropLabels.get(title + color);
  const w = title.length * 12 + 8;
  const tile = surface(w, 15);
  const p = tile.getContext("2d");

  p.fillStyle = "#050d1cf0";
  p.fillRect(0, 0, w, 15);
  p.fillStyle = color;
  p.font = "bold 11px system-ui";
  p.textAlign = "center";
  p.fillText(title, w / 2, 11);
  dropLabels.set(title + color, tile);
  return tile;
}
function drawLoot(r) {
  for (const o of r.loot) {
    const gear = o.gear;
    const icon = gear ? iconFor(gear) : bonusIcons[boosters.indexOf(o.boost)];
    const color = gear ? rarities[gear.quality].color : o.boost.color;
    const scale = Math.max(1, Math.abs(o.x) / 282, Math.abs(o.y) / 109);
    const x = o.x / scale,
      y = o.y / scale;
    const hover = Math.sin(o.age * 5) * 2.5;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (o.age > 16 && !o.pulling)
      c.globalAlpha = 0.65 + 0.35 * Math.cos(o.age * 12);
    if (scale === 1) {
      shadow(0, 10, 14);
      glow(0, 0, 29, gear ? "255,203,81" : "74,244,230", 0.4);
      box(-4, -30, 8, 36, color + "38");
      box(-1, -31, 2, 38, color + "8a");
      ring(0, 0, 16, color, 1.4, r.animation * 3, r.animation * 3 + 4.7);
      sprite(icon, 0, 10 + hover, 1.62);
      if (!o.pulling && o.age > 0.15) {
        const tile = labelImage(gear ? gear.name : o.boost.name, color);
        c.drawImage(tile, -tile.width / 2, Math.round(-35 + hover));
      }
    } else {
      sprite(icon, 0, 7);
      c.rotate(Math.atan2(y, x));
      facet(color, [
        [17, 0],
        [10, -4],
        [10, 4],
      ]);
    }
    c.restore();
  }
}
function smallIcon(icon) {
  const node = surface(13, 13);
  node.getContext("2d").drawImage(bitmap(icon), 0, 0);
  return node;
}
function updateLootUI(r) {
  const levelUp = get("statGain");
  levelUp.hidden = r.statTime <= 0;
  if (!levelUp.hidden) {
    setLabel(
      levelUp.firstElementChild,
      "升级！生命上限 " + r.previousHealth + " → " + (r.previousHealth + 10),
    );
    setLabel(
      levelUp.lastElementChild,
      "回复 " +
        r.levelHeal +
        " 生命 · 基础攻击 +3" +
        (saveFormat.earned(r.level, false) >
        saveFormat.earned(r.level - 1, false)
          ? " · 技能点 +1"
          : ""),
    );
  }
  const gain = get("itemGain");
  gain.hidden = r.gainTime <= 0;
  if (!gain.hidden) {
    setLabel(gain.firstElementChild, r.gainText);
    setLabel(gain.lastElementChild, r.gainDetails);
    gain.style.color = r.gainColor;
  }
  for (const b of boosters) {
    const t = r.buffs[b.key];
    b.node.hidden = !t;
    if (t)
      setLabel(b.node.lastElementChild, b.short + " " + Math.ceil(t) + "s");
  }
  get("gearToggle").classList.toggle("dropAlert", r.gainTime > 0);
  get("gearToggle").disabled = mode === "dead";
}
let visibleSlot = 0,
  selection = 0,
  inventoryReturn;
function openInventory(index) {
  if (!inHorde || get("inventory").open || mode === "dead") return;
  inventoryReturn = mode;
  if (mode !== "pause") togglePause();
  get("modal").hidden = true;
  visibleSlot = index ?? horde.lastSlot;
  selection = 0;
  showInventory();
  get("inventory").showModal();
}
function closeInventory() {
  if (!get("inventory").open) return;
  get("inventory").close();
  get("gearToggle").blur();
  state(!foreground && inventoryReturn === "play" ? "pause" : inventoryReturn);
  showConflict();
}
function inventoryKey(e) {
  if (e.code === "KeyB" || e.code === "KeyI") {
    e.preventDefault();
    if (!e.repeat) get("inventory").open ? closeInventory() : openInventory();
    return true;
  }
  if (!get("inventory").open) return false;
  if (e.code === "Escape") {
    e.preventDefault();
    if (!e.repeat) closeInventory();
  } else if (/^Digit[1-4]$/.test(e.code)) {
    selectSlot(Number(e.code.slice(-1)) - 1);
  } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
    e.preventDefault();
    selectSlot((visibleSlot + (e.code === "ArrowLeft" ? 3 : 1)) % 4);
  }
  return true;
}
function setupInventory() {
  get("gearToggle").onclick = () => openInventory();
  get("backToBattle").onclick = closeInventory;
  get("inventory").oncancel = (e) => {
    e.preventDefault();
    closeInventory();
  };
  get("inventory").onclick = (e) => {
    if (e.target !== get("inventory")) return;
    const b = e.target.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      closeInventory();
  };
  boosters.forEach((b, i) => {
    const node = document.createElement("div");
    node.hidden = true;
    node.style.color = b.color;
    node.append(smallIcon(bonusIcons[i]), document.createElement("b"));
    node.title = b.name + " · " + b.desc;
    b.node = node;
    get("boosts").append(node);
  });
  get("autoGear").onclick = () => {
    const slot = horde.gear[visibleSlot];
    slot.auto = !slot.auto;
    if (slot.auto && gearScore(slot.spares[0]) > gearScore(slot.worn)) {
      wearSpare(horde, slot.spares[0]);
      slot.auto = true;
    }
    selection = 0;
    showInventory(
      gearSlots[visibleSlot] +
        (slot.auto
          ? "将自动穿戴评分最高的装备"
          : "已锁定，拾取的新装备会放进背包"),
    );
  };
}
function selectSlot(index) {
  visibleSlot = index;
  selection = 0;
  showInventory();
}
function statString(key, value, showSign = false) {
  return (showSign && value > 0 ? "+" : "") + value + attributes[key][2];
}
function itemName(item) {
  return item.name + (item.rank ? " +" + item.rank : "");
}
// Equipment uses the first three columns, utility actions the fourth.
function gearPortrait(slot, item) {
  const node = document.createElement("i");
  node.className = "sigil relic row" + slot + " col" + (item?.variant ?? 0);
  node.setAttribute("aria-hidden", "true");
  return node;
}
function itemButton(slot, item, active, click, tab = false) {
  const node = document.createElement("button");
  const color = item ? rarities[item.quality].color : "#879db9";
  node.style.setProperty("--item", color);
  node.setAttribute("aria-pressed", String(active));
  node.append(gearPortrait(slot, item));
  if (!item) node.classList.add("noItem");
  const lines = document.createElement("div");
  lines.innerHTML =
    "<b>" +
    (tab ? gearSlots[slot] : item ? itemName(item) : "空位") +
    "</b><div>" +
    (item
      ? tab
        ? itemName(item)
        : "评分 " + gearScore(item)
      : tab
        ? "未穿戴"
        : "—") +
    "</div>";
  node.append(lines);
  node.disabled = !item && !tab;
  node.onclick = click;
  return node;
}
function actionButton(label, id, onClick, disabled = false) {
  const b = document.createElement("button");
  b.id = id;
  b.textContent = label;
  b.onclick = onClick;
  b.disabled = disabled;
  return b;
}
function fillCard(container, item, isWorn) {
  const slot = horde.gear[visibleSlot];
  container.replaceChildren();
  if (!item) {
    container.style.setProperty("--item", "#96a6c0");
    container.innerHTML =
      '<div class="vacant"><b>' +
      (isWorn
        ? "尚未装备" + gearSlots[visibleSlot]
        : "暂无备用" + gearSlots[visibleSlot]) +
      "</b><div>" +
      (isWorn
        ? "击败怪物有机会掉落<br>靠近或按 F 吸附"
        : "拾取同部位装备后<br>在下方选择并比较属性") +
      "</div></div>";
    return;
  }
  const grade = rarities[item.quality];
  container.style.setProperty("--item", grade.color);
  const score = gearScore(item);
  const diff = score - gearScore(slot.worn);
  const title = document.createElement("div");
  title.className = "itemTitle";
  title.innerHTML =
    "<div>" +
    (isWorn ? "当前穿戴" : "背包对比") +
    " · " +
    grade.name +
    " · Lv." +
    item.level +
    "</div><b>" +
    itemName(item) +
    "</b><output>评分 " +
    score +
    (!isWorn ? " (" + (diff > 0 ? "+" : "") + diff + ")" : "") +
    "</output>";
  container.append(title);
  const stats = document.createElement("div");
  stats.className = "mods";
  for (const key in item.mods) {
    const row = document.createElement("div");
    row.innerHTML =
      attributes[key][0] +
      "<b>" +
      statString(key, affix(item, key), true) +
      "</b>";
    stats.append(row);
  }
  container.append(stats);
  const bar = document.createElement("div");
  bar.className = "itemActions";
  if (isWorn) {
    const cap = item.rank >= 5;
    const cost = enhanceCost(item);
    bar.append(
      actionButton(
        cap ? "已强化至 +5" : "强化　◆ " + cost,
        "enhanceItem",
        () => {
          enhance(horde, visibleSlot);
          showInventory(itemName(item) + " 强化成功 · 所有词条提升");
        },
        cap || horde.shards < cost,
      ),
    );
  } else {
    bar.append(
      actionButton("穿戴", "wearItem", () => {
        wearSpare(horde, item);
        selection = 0;
        showInventory("已穿戴" + itemName(item) + "，本部位已关闭自动换装");
      }),
      actionButton("分解 +" + recycleValue(item), "recycleItem", () => {
        recycle(horde, item);
        selection = 0;
        showInventory(
          "已分解" + itemName(item) + " · 碎晶 +" + recycleValue(item),
        );
      }),
    );
  }
  container.append(bar);
}
function showInventory(message) {
  if (message) {
    needsRedraw = true;
    saveArena(true);
  }
  const r = horde;
  const slot = r.gear[visibleSlot];
  const spare = slot.spares[selection];
  const preview = spare ? deriveStats(r, spare) : r.stats;
  setLabel(get("bagLevel"), "LV. " + r.level);
  setLabel(get("shards"), "◆ 碎晶  " + r.shards);
  setLabel(get("bagScore"), "总评分 " + r.stats.score);
  const statRows = get("statRows");
  statRows.replaceChildren();
  for (const key in attributes) {
    const row = document.createElement("div");
    const diff = preview[key] - r.stats[key];
    const extra = diff
      ? '<output class="' +
        (diff > 0 ? "up" : "down") +
        '">' +
        statString(key, diff, true) +
        "</output>"
      : "";
    row.innerHTML =
      attributes[key][0] +
      extra +
      "<b>" +
      statString(key, r.stats[key]) +
      "</b>";
    statRows.append(row);
  }
  const active = boosters
    .filter((b) => r.buffs[b.key])
    .map((b) => b.short + " " + Math.ceil(r.buffs[b.key]) + "s");
  if (r.cheat) active.unshift("无敌");
  if (pointsUsed(r.tree)) active.push("技能树 " + pointsUsed(r.tree) + " 点");
  get("livePerks").textContent = active.length
    ? "生效中 · " + active.join(" / ")
    : "挑战模式 · 当前无临时强化";
  get("parts").replaceChildren(
    ...r.gear.map(({ worn }, i) =>
      itemButton(i, worn, visibleSlot === i, () => selectSlot(i), true),
    ),
  );
  fillCard(get("worn"), slot.worn, true);
  fillCard(get("candidate"), spare, false);
  setLabel(
    get("stockTitle"),
    gearSlots[visibleSlot] + "背包  " + slot.spares.length + " / 4",
  );
  const auto = get("autoGear");
  setLabel(auto, "本栏自动换装 · " + (slot.auto ? "开" : "关"));
  auto.setAttribute("aria-pressed", String(slot.auto));
  get("stock").replaceChildren(
    ...Array.from({ length: 4 }, (_, i) =>
      itemButton(
        visibleSlot,
        slot.spares[i],
        !!spare && i === selection,
        () => {
          selection = i;
          showInventory();
        },
      ),
    ),
  );
  setLabel(
    get("bagTip"),
    message ||
      (spare
        ? "彩色数字为换装后的属性变化 · 手动穿戴会锁定该部位"
        : "每栏保留 4 件备用装备，超出后自动分解评分最低的一件 · 击败首领可得碎晶"),
  );
  updateBattleUI();
}
