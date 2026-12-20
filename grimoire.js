const socketKeys = ["E", "C"];
const runePaths = [
  "M4 20 17 3l4-1-1 5L6 21M5 12l8 7M3 21l4-4",
  "M12 1v22M2 6l20 12M2 18 22 6M8 3l4 4 4-4M8 21l4-4 4 4M2 10l5-1-1-5M18 20l-1-5 5-1",
  "m14 1-10 13 8-1-2 10 10-14-8 2z",
  "M12 2 3 8l4 10 5 4 5-4 4-10ZM7 9l5 6 5-6",
  "m12 2 4 8 6-5-3 13H5L2 5l6 5ZM5 21h14",
  "M4 18 12 10 20 18M4 11 12 3 20 11M9 21l3-3 3 3",
];
function runeIcon(i) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="' +
    runePaths[i] +
    '"/></svg>'
  );
}
function skillArt(id) {
  const col = Math.floor(id / 5);
  if (spellIndex(id) >= 0) return '<i class="sigil art' + spellIcon(id) + '"></i>';
  return runeIcon(id % 5 === 0 ? col : id % 5 === 3 ? 5 : 4);
}
let treeReturn,
  selectedNode = 0,
  confirmReset = false;
const branches = [];
const sockets = [];
function setupTalents() {
  arenaCore.styles.forEach(({ name, color }, branch) => {
    const tab = document.createElement("button");
    tab.innerHTML = runeIcon(branch) + name;
    tab.style.setProperty("--tone", color);
    tab.onclick = () => {
      selectedNode = 5 * branch;
      showTalents();
    };
    get("schoolTabs").append(tab);
    const group = document.createElement("div");
    group.className = "school";
    group.style.setProperty("--tone", color);
    group.innerHTML =
      '<div class="schoolName">' +
      runeIcon(branch) +
      name +
      '<span></span></div><div class="twig"><svg class="edges" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true"><path d="M50 50V96H25V150M50 96H75V150"/><path d="M25 145V195H75V145M50 195V250"/><path d="M50 250V350"/></svg></div>';
    const twig = group.lastElementChild;
    const nodes = [];
    for (let j = 0; j < 5; j++) {
      const id = branch * 5 + j;
      const btn = document.createElement("button");
      btn.className = "skillNode node" + j;
      btn.dataset.node = id;
      btn.innerHTML =
        '<i class="nodeMark">' + skillArt(id) + "</i><b>" + talentNodes[id][0] + "</b><output></output>";
      btn.onclick = () => {
        selectedNode = id;
        showTalents();
      };
      twig.append(btn);
      nodes.push(btn);
    }
    branches.push({
      nodes,
      tab,
      group,
      links: group.querySelectorAll(".edges path"),
      count: group.querySelector("span"),
    });
    get("paths").append(group);
  });
  socketKeys.forEach((key, i) => {
    const btn = document.createElement("button");
    btn.innerHTML = "<kbd>" + key + "</kbd><i></i><b></b>";
    btn.onclick = () => assignSkill(i);
    get("assign").append(btn);
    const cast = document.createElement("button");
    cast.innerHTML = "<i></i><kbd>" + key + "</kbd><output></output>";
    cast.onclick = () => castTalent(i);
    get("loadout").append(cast);
    sockets.push(cast);
  });
  get("treeToggle").onclick = openTalents;
  get("treeClose").onclick = closeTalents;
  get("talents").oncancel = (e) => {
    e.preventDefault();
    closeTalents();
  };
  get("learn").onclick = learnNode;
  get("treeReset").onclick = () => {
    if (!confirmReset) {
      confirmReset = true;
      setLabel(get("treeReset"), "确认返还全部点数");
      return;
    }
    const t = currentTree();
    t.ranks.fill(0);
    t.slots.fill(-1);
    // Keep skill cooldowns so resetting cannot instantly refresh an attack.
    selectedNode = 0;
    talentChanged("技能点已全部返还");
  };
  updateCinders();
}
function updateCinders() {
  const holder = document.querySelector(".cinders");
  for (let i = 0; i < 28; i++) {
    const spark = document.createElement("i");
    spark.style.left = 9 + ((i * 61) % 91) + "%";
    spark.style.bottom = 5 + ((i * 17) % 55) + "%";
    spark.style.animationDelay = -((i * 2.81) % 7) + "s";
    spark.style.animationDuration = 4 + (i % 5) * 0.84 + "s";
    holder.append(spark);
  }
}
function openTalents() {
  if (
    loading ||
    get("talents").open ||
    get("archives").open ||
    get("colosseum").open ||
    get("inventory").open ||
    !get("atlas").hidden ||
    ["dead", "won", "clear"].includes(mode)
  )
    return;
  treeReturn = mode;
  if (mode !== "pause") togglePause();
  get("modal").hidden = true;
  const t = currentTree();
  selectedNode = t.slots.find((i) => i >= 0) ?? t.ranks.findIndex((n) => n > 0);
  if (selectedNode < 0) selectedNode = 0;
  showTalents();
  get("talents").showModal();
  get("treeClose").focus({ preventScroll: true });
}
function closeTalents() {
  if (!get("talents").open) return;
  get("talents").close();
  state(!foreground && treeReturn === "play" ? "pause" : treeReturn);
  showConflict();
}
function learnNode() {
  const t = currentTree(),
    i = selectedNode;
  if (
    !get("talents").open ||
    available(t) <= 0 ||
    !saveFormat.unlocked(t.ranks, i) ||
    t.ranks[i] >= saveFormat.caps[i % 5]
  )
    return;
  t.ranks[i]++;
  const slot = t.slots.indexOf(-1);
  const equip = t.ranks[i] === 1 && spellIndex(i) >= 0 && slot !== -1;
  if (equip) t.slots[slot] = i;
  talentChanged(
    equip ? "已自动装备至 " + socketKeys[slot] : "已研习 · " + talentNodes[i][0] + " " + t.ranks[i] + " 级",
  );
}
function assignSkill(slot) {
  const t = currentTree(),
    id = selectedNode;
  if (!get("talents").open || spellIndex(id) < 0 || !t.ranks[id]) return;
  const old = t.slots.indexOf(id);
  if (old === slot) return;
  if (old >= 0) t.slots[old] = t.slots[slot];
  t.slots[slot] = id;
  talentChanged(talentNodes[id][0] + " 已装备至 " + socketKeys[slot]);
}
function talentChanged(message) {
  if (inHorde) {
    refreshStats(horde);
    updateBattleUI();
    saveArena(true);
  } else if (!practice && canSave()) {
    // Keep the entry checkpoint's HP, gold and potions even in mid-combat.
    const saved = record.doc.journey ?? {
      ...packJourney("ready"),
      gold: checkpoint.gold,
      potions: checkpoint.potions,
    };
    record.doc.journey = { ...saved, at: Date.now(), tree: copyTree(journeyTree, true) };
    changed(true);
  }
  updateTalentBar();
  showTalents(message);
}
function showTalents(message = "") {
  const t = currentTree(),
    free = available(t),
    id = selectedNode,
    k = id % 5,
    branch = Math.floor(id / 5);
  const [name, desc, cd] = talentNodes[id];
  const learned = t.ranks[id],
    max = saveFormat.caps[k],
    can = saveFormat.unlocked(t.ranks, id);
  confirmReset = false;
  setLabel(get("treeReset"), "重置技能");
  get("treeReset").disabled = !pointsUsed(t);
  setLabel(get("treePoints"), free);
  setLabel(
    get("treeMode"),
    inHorde
      ? "无双割草　LV. " + horde.level
      : (practice ? "单层练习" : "七层远征") + "　第 " + level + " 层",
  );
  branches.forEach(({ nodes, links, count, tab, group }, s) => {
    tab.setAttribute("aria-pressed", String(s === branch));
    group.classList.toggle("selected", s === branch);
    const base = s * 5;
    setLabel(count, t.ranks.slice(base, base + 5).reduce((a, b) => a + b, 0) + " / 10");
    nodes.forEach((btn, j) => {
      const i = base + j,
        n = t.ranks[i],
        limit = saveFormat.caps[j];
      btn.setAttribute("aria-pressed", String(i === id));
      btn.classList.toggle("learned", !!n);
      btn.classList.toggle("locked", !saveFormat.unlocked(t.ranks, i));
      btn.classList.toggle("possible", free > 0 && n < limit && saveFormat.unlocked(t.ranks, i));
      const slot = t.slots.indexOf(i);
      setLabel(btn.lastElementChild, (slot < 0 ? "" : socketKeys[slot] + " · ") + n + "/" + limit);
      btn.title = talentNodes[i][0] + " · " + talentNodes[i][1](Math.max(1, n));
    });
    links.forEach((edge, i) =>
      edge.classList.toggle("linked", saveFormat.unlocked(t.ranks, base + [1, 3, 4][i])),
    );
  });
  const info = get("nodeInfo");
  info.style.setProperty("--tone", arenaCore.styles[branch].color);
  get("detailIcon").innerHTML = skillArt(id);
  setLabel(
    get("detailType"),
    arenaCore.styles[branch].name +
      " · " +
      (cd ? "主动 / " + Number(talentSeconds(id).toFixed(2)) + " 秒" : k === 4 ? "终阶被动" : "被动") +
      " · " +
      learned +
      "/" +
      max,
  );
  setLabel(get("detailName"), name);
  setLabel(get("detailText"), desc(Math.max(1, learned)));
  setLabel(get("nodeNext"), learned && learned < max ? "下一级　" + desc(learned + 1) : "");
  const lock =
    k === 4
      ? "需根基 2 级、两项主动与下层被动"
      : k === 3
        ? "先学习本系任一主动招式"
        : "先学习本系根基「" + talentNodes[branch * 5][0] + "」";
  setLabel(
    get("nodeMessage"),
    message ||
      (!can
        ? lock
        : learned === max
          ? "已满级"
          : !free
            ? "暂无技能点"
            : cd && !learned
              ? "学习后优先装备到空槽"
              : ""),
  );
  get("learn").disabled = !can || learned >= max || !free;
  setLabel(
    get("learn"),
    learned >= max ? "已精通" : !can ? "尚未解锁" : (learned ? "提升" : "学习") + "　·　1 技能点",
  );
  [...get("assign").children].forEach((btn, i) => {
    const assigned = t.slots[i],
      change = learned && cd && assigned !== id;
    btn.disabled = !change;
    btn.firstElementChild.nextElementSibling.innerHTML = assigned < 0 ? "" : skillArt(assigned);
    setLabel(btn.lastElementChild, assigned < 0 ? "空槽" : talentNodes[assigned][0]);
    btn.dataset.tip = change ? "装备" : assigned === id ? "已装备" : "";
  });
  setLabel(
    get("treeGuide"),
    practice
      ? "练习中的选择不写入远征存档。"
      : (inHorde ? "每升一级获得 1 点，最多 30 点。" : "每层获得 2 点，选择随远征存档。") +
          "选择已学招式后点击 E 或 C 槽位装备。重置免费。",
  );
}
let talentStamp = null;
function updateTalentBar() {
  const t = currentTree();
  const a = t.slots[0],
    b = t.slots[1];
  const remaining = (i) => (i < 0 ? 0 : Math.ceil(t.cd[spellIndex(i)] * 10));
  const free = available(t),
    ea = remaining(a),
    cb = remaining(b);
  if (
    talentStamp &&
    talentStamp.tree === t &&
    talentStamp.mode === mode &&
    talentStamp.free === free &&
    talentStamp.a === a &&
    talentStamp.b === b &&
    talentStamp.ea === ea &&
    talentStamp.cb === cb
  )
    return;
  talentStamp = { tree: t, mode, free, a, b, ea, cb };
  get("treeToggle").disabled = ["dead", "clear", "won"].includes(mode);
  setLabel(get("pointBadge"), free);
  get("pointBadge").hidden = !free;
  const bar = get("loadout");
  bar.hidden = mode !== "play" || (a < 0 && b < 0);
  if (!bar.hidden)
    sockets.forEach((btn, i) => {
      const id = t.slots[i];
      btn.hidden = id < 0;
      if (id < 0) return;
      if (btn.dataset.skill !== String(id)) {
        btn.dataset.skill = id;
        btn.firstElementChild.className = "sigil art" + spellIcon(id);
        btn.title = socketKeys[i] + " · " + talentNodes[id][0];
        btn.ariaLabel = btn.title;
      }
      btn.disabled = remaining(id) > 0;
      setLabel(btn.lastElementChild, btn.disabled ? (remaining(id) / 10).toFixed(1) : "");
    });
}
function talentKey(e) {
  if (get("talents").open) {
    if (e.code === "KeyT" || e.code === "Escape") {
      e.preventDefault();
      if (!e.repeat) closeTalents();
    }
    return true;
  }
  if (get("inventory").open || !get("atlas").hidden) return false;
  const slot = socketKeys.findIndex((k) => e.code === "Key" + k);
  if (e.code !== "KeyT" && slot < 0) return false;
  e.preventDefault();
  if (!e.repeat) {
    if (slot < 0) openTalents();
    else {
      unlockAudio();
      castTalent(slot);
    }
  }
  return true;
}
