// A party uses the active horde character, with either saved skill tree.
// Only a connected save can be sent to its original service. A room address
// typed in the duel panel is never a destination for a personal save code.
let partySource = "run";
function partyTree() {
  return partySource === "journey" ? record.doc.journey?.tree : horde.tree;
}
function showPartyBuild(locked = false) {
  if (!record.doc.journey?.tree) partySource = "run";
  const tree = partyTree();
  const stats = raidRules.limitStats(deriveStats({ ...horde, tree, cheat: false, buffs: {} }));
  setLabel(get("partyLevel"), "无双  Lv." + horde.level);
  setLabel(get("partyStats"), "生命 " + stats.health + "　攻击 " + stats.attack + "　装备 " + stats.score);
  const gear = get("partyGear");
  gear.replaceChildren();
  horde.gear.forEach(({ worn }, i) => {
    const cell = document.createElement("div");
    const name = document.createElement("span");
    const text = worn ? itemName(worn) : gearSlots[i] + "空位";
    name.textContent = text;
    cell.title = text;
    if (worn) cell.style.color = rarities[worn.quality].color;
    else cell.className = "vacant";
    cell.append(gearPortrait(i, worn), name);
    gear.append(cell);
  });
  for (const btn of get("partySource").children) {
    const journey = btn.dataset.source === "journey";
    btn.disabled = locked || (journey && !record.doc.journey?.tree);
    btn.title = journey && !record.doc.journey?.tree ? "先在远征学习一项技能" : "携带该技能树的被动和招式";
    btn.setAttribute("aria-pressed", String(btn.dataset.source === partySource));
  }
  const moves = get("partySkills");
  moves.replaceChildren();
  [horde.weapon, ...tree.slots].forEach((id, i) => {
    const line = document.createElement("div");
    const icon = document.createElement("i");
    const key = document.createElement("kbd");
    key.textContent = ["J", "E", "C"][i];
    icon.className = id < 0 ? "emptyCast" : "sigil art" + (i ? spellIcon(id) : 6 + id);
    const skill = id < 0 ? "未装备" : i ? talentNodes[id][0] : raidRules.traits[id];
    line.title = skill + (i && id >= 0 ? " · " + tree.ranks[id] + " 级" : "");
    line.append(icon, key, skill);
    moves.append(line);
  });
  const points = pointsUsed(tree);
  setLabel(
    get("partyHint"),
    points +
      " 点技能生效 · " +
      (tree.slots.includes(-1) ? "在单人模式按 T 装备招式。" : "已带入被动和招式。") +
      "作弊和药剂无效。",
  );
}
let partyAbyss = false;
function selectTier(abyss) {
  partyAbyss = abyss;
  for (const [i, btn] of [...get("partyTier").children].entries()) {
    btn.setAttribute("aria-pressed", String(!!i === abyss));
  }
  setLabel(
    get("tierHint"),
    abyss
      ? "前两层各四波强敌，烬王狂暴。经验 +50%，基础碎晶翻倍。"
      : "适合初次组队。靠近倒地的队友即可救援。",
  );
  setLabel(get("raidTier"), (abyss ? "深渊" : "普通") + "　/　三层挑战　/　2–4 人");
}
function configureRoom(coop) {
  get("colosseum").classList.toggle("coop", coop);
  get("pvpClose").setAttribute("aria-label", coop ? "退出组队地牢" : "退出竞技场");
  get("raidBuild").hidden = !coop;
  document.querySelector(".chooseSchool").hidden = coop;
  const canLink = coop && !record.url;
  get("manageRaid").hidden = !coop || canLink;
  get("partyLink").hidden = !canLink;
  get("hostRoom").hidden = get("joinRoom").parentElement.hidden = canLink;
  get("fightBot").hidden = coop;
  get("raidDifficulty").hidden = !coop || canLink;
  get("arenaAddressRow").hidden = coop || httpGame;
  get("raidRewards").hidden = get("raidPrize").hidden = get("raidObjective").hidden = true;
  setLabel(get("lobbyMode"), coop ? "FROSTFIRE　 /　CO-OP" : "FROSTFIRE　 /　PVP");
  setLabel(get("pvpTitle"), coop ? "组队地牢" : "联机对战");
  setLabel(get("lobbyName"), coop ? "召集队友" : "断冠竞技场");
  setLabel(
    get("lobbyRules"),
    coop
      ? "每层各得经验、装备和碎晶，自动存入各自的无双角色。"
      : "2–4 人自由对战 · 90 秒 · 率先击杀 3 次获胜",
  );
  setLabel(get("resultRoom"), coop ? "烬王圣堂" : "断冠竞技场");
  setLabel(get("leaveMatch"), coop ? "退出小队" : "退出对战");
  setLabel(get("exitTitle"), coop ? "离开当前小队？" : "离开当前对战？");
  setLabel(
    get("exitNote"),
    coop
      ? "已通关楼层的奖励保留。退出后将失去本局席位，队友仍能继续挑战。"
      : "离开将放弃本局，单人进度不受影响。",
  );
  setLabel(get("stayBattle"), coop ? "继续挑战" : "继续对战");
  setLabel(
    get("battleHelp"),
    coop
      ? "WASD 或拖动移动 · 长按 J 攻击 · R 群体守护 · 靠近 1.6 秒救援"
      : "WASD / 方向键移动 · 按住 J 自动瞄准 · 鼠标按住定向射击 · 触屏拖动移动",
  );
  if (coop) {
    selectTier(false);
    const hasJourney = record.doc.journey?.tree?.ranks.some(Boolean);
    partySource = hasJourney && (!inHorde || !horde.tree.ranks.some(Boolean)) ? "journey" : "run";
    setLabel(
      get("hostTip"),
      canLink
        ? "组队需要服务器存档。可在存档管理中连接可信的游戏服务，或在服务网页导入你的离线存档。"
        : "请在同一服务器使用各自的存档。只分享房间码，切勿分享存档码。全员倒地或超时将结束挑战。",
    );
    showPartyBuild();
  }
}
async function prepareRaid(s) {
  if (!record.url || s.url !== record.url) throw Error("link");
  const target = record;
  const deadline = performance.now() + 14000;
  while (syncing && performance.now() < deadline) await new Promise((r) => setTimeout(r, 40));
  if (record !== target || syncing || pendingChoice) throw Error("sync");
  // Even a fresh level-one character needs a real checkpoint before joining.
  if (!record.doc.run) {
    record.doc.run = packRun(horde);
    changed();
  }
  await syncProgress(true);
  if (offline && saveLimitHit) throw Error("saveLimit");
  if (
    record !== target ||
    offline ||
    pendingChoice ||
    syncing ||
    target.dirty ||
    !target.rev ||
    !target.doc.run
  )
    throw Error("sync");
  s.record = target;
  return { source: partySource, rev: target.rev, abyss: partyAbyss };
}
function takeReceipt(s, data) {
  const grant = data.receipt;
  if (!grant || partySession !== s || record !== s.record) return;
  if (!Number.isSafeInteger(grant.rev) || grant.rev < record.rev) return;
  if (grant.rev > record.rev) {
    const keys = raidRules.progression;
    const run = { ...record.doc.run, ...pickFields(grant.patch, keys) };
    const doc = { ...record.doc, run };
    if (!saveFormat.valid(doc) || record.dirty) throw Error("sync");
    // Preserve the solo battlefield, expedition, backup and live cooldowns.
    const updated = unpackRun(run);
    for (const k of keys) if (k !== "hero" && k !== "at") horde[k] = updated[k];
    horde.hero.hp = updated.hero.hp;
    horde.stats = updated.stats;
    restoredRun = true;
    lastStats = horde.stats;
    record.doc = doc;
    record.rev = grant.rev;
    record.at = run.at;
    writeLocal();
    updateSaveUI();
    if (inHorde) updateBattleUI();
    updateTalentBar();
  }
  if (grant.round === data.round) s.drops = grant.drops;
}
function partyKit(buttons, me) {
  const names = [
    raidRules.weapons[me.weapon],
    ...raidRules.casts,
    ...me.slots.map((id) => (id < 0 ? "空槽" : talentNodes[id][0])),
  ];
  const icons = [
    "art" + (6 + me.weapon),
    "art4",
    "art3",
    "relic col3 row1",
    "relic col3 row2",
    ...me.slots.map((id) => (id < 0 ? "emptyCast" : "art" + spellIcon(id))),
  ];
  const tips = [
    "长按连续攻击",
    "冻结周围敌人并消除弹幕",
    "在三个敌人脚下召唤流星",
    "保护自己和附近队友 1.65 秒",
    "朝移动方向快速闪避",
  ];
  buttons.forEach((btn, i) => {
    btn.hidden = false;
    btn.disabled = i >= 5 && me.slots[i - 5] < 0;
    btn.querySelector("b").textContent = names[i];
    btn.firstElementChild.className = "sigil " + icons[i];
    btn.title = tips[i] ?? (btn.disabled ? "在技能树中装备主动招式" : names[i]);
  });
}
function prizeName(drop) {
  return rarities[drop.quality].name + " · " + blueprints[drop.slot][drop.variant][0];
}
function showRaidGoal(m, drops) {
  if (get("pvpField").dataset.stage !== String(m.stage)) get("pvpField").dataset.stage = m.stage;
  const boss = m.foes.find((f) => f.kind === 4);
  const el = get("raidObjective"),
    bar = get("raidBossTrack");
  el.hidden = m.phase === "ended";
  bar.hidden = !boss;
  const title = boss
    ? boss.veil
      ? "护盾 · 击败两侧守卫"
      : boss.angry
        ? "烬王 · 狂怒"
        : "烬王 · 莫尔迦"
    : raidRules.chambers[m.stage] + "　" + (m.pack + 1) + "/" + m.packs + " 波";
  if (boss) {
    bar.firstElementChild.style.width = ((100 * boss.hp) / boss.max).toFixed(2) + "%";
    bar.classList.toggle("sealed", !!boss.veil);
  }
  setLabel(
    get("raidGoal"),
    (m.abyss ? "深渊　" : "") +
      "0" +
      (m.stage + 1) +
      "　" +
      title +
      "　" +
      (boss ? boss.hp + " / " + boss.max : "余 " + m.foes.length),
  );
  const note = get("raidPrize");
  note.hidden = m.phase !== "rest" || !drops?.length;
  if (!note.hidden) {
    const d = drops.at(-1);
    setLabel(note, "个人奖励已存档　经验 +" + d.xp + "　" + prizeName(d) + "　◆ +" + d.shards);
  }
}
function partyResults(s, m) {
  const titles = { won: "圣堂已肃清", wipe: "小队覆灭", time: "挑战超时", save: "本层未能保存" };
  setLabel(get("resultRoom"), m.abyss ? "深渊 · 烬王圣堂" : "普通 · 烬王圣堂");
  setLabel(get("outcome"), titles[m.outcome] || "挑战结束");
  const rewards = get("raidRewards");
  rewards.hidden = false;
  rewards.replaceChildren();
  const list = s.drops || [];
  const lead = document.createElement("b");
  lead.textContent = list.length
    ? "Lv." +
      list[0].prior +
      " → " +
      horde.level +
      "　经验 +" +
      list.reduce((sum, d) => sum + d.xp, 0) +
      "　◆ +" +
      list.reduce((sum, d) => sum + d.shards, 0)
    : "未完成楼层，原有装备和进度保留";
  rewards.append(lead);
  for (const d of list) {
    const row = document.createElement("div"),
      item = document.createElement("span"),
      state = document.createElement("em");
    item.textContent = prizeName(d);
    item.style.color = rarities[d.quality].color;
    state.textContent = { worn: "已穿戴", bag: "已入包", recycled: "已分解" }[d.status];
    row.append(gearPortrait(d.slot, d), item, state);
    rewards.append(row);
  }
  const status = document.createElement("p");
  status.textContent =
    m.outcome === "save"
      ? "服务器写入失败，保留已结算楼层。"
      : list.length
        ? "个人奖励已保存到" + (storageOK ? "服务器和本机" : "服务器")
        : "靠近倒地队友可救援，注意避开红色预警。";
  rewards.append(status);
}
