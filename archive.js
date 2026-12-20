// The archive dialog shares the battle pause behavior. Opening it from an
// existing pause, reward screen or game over screen returns to that screen.
let archiveReturn,
  connecting = false;
function saveTime(at) {
  return new Date(at).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
function describeRun(r) {
  if (!r) return "尚未开战";
  const count = r.gear.reduce(
    (n, s) => n + Number(!!s.worn) + s.spares.length,
    0,
  );
  return (
    "Lv." +
    r.level +
    " · 第 " +
    r.wave +
    " 波 · " +
    count +
    " 件装备 · " +
    r.shards +
    " 碎晶" +
    (r.tree && pointsUsed(r.tree)
      ? " · 已投入 " + pointsUsed(r.tree) + " 技能点"
      : "")
  );
}
function describeJourney(j) {
  if (!j) return "七层远征 · 尚未出发";
  return (
    "远征 0" +
    j.level +
    " · " +
    floors[j.level - 1].name +
    { won: " · 已通关", clear: " · 待强化", ready: " · 楼层入口" }[j.stage]
  );
}
function saveStatus() {
  if (pendingChoice?.kind === "conflict")
    return ["进度冲突", "服务器有另一份进度，已暂停同步。"];
  if (offline && saveLimitHit)
    return [
      "存档已满",
      "服务器暂时无法新建存档。请先导出进度，或读取已有的服务器存档。",
    ];
  if (offline)
    return [
      "待同步",
      storageOK
        ? "服务器暂时不可用。进度已保留在本机，连接恢复后自动重试。"
        : "服务器和本机存储均不可用，请立即导出存档。",
    ];
  if (!storageOK && !record.url)
    return ["临时存档", "浏览器不允许保存。关闭页面前请导出存档。"];
  if (damaged && !record.dirty && !record.rev)
    return ["存档异常", "未能读取原存档，可导入备份继续。"];
  if (!record.url)
    return ["本机存档", "本机自动保存 · 换浏览器或移动文件前，请先导出。"];
  if (syncing) return ["同步中", "正在同步服务器进度…"];
  if (!storageOK)
    return ["请记存档码", "本机无法记住存档码，请先复制并妥善保管。"];
  if (record.dirty) return ["待同步", "本机已保存 · 等待上传服务器"];
  if (!record.rev) return ["云存档", "服务器已连接 · 开战后自动保存"];
  return ["已同步", "服务器已同步 · " + saveTime(record.at)];
}
function updateSaveUI() {
  const [short, status] = saveStatus();
  setLabel(get("syncFlag"), short);
  get("saveToggle").classList.toggle("named", short.includes("存档"));
  get("saveToggle").title = status;
  get("saveToggle").classList.toggle(
    "warning",
    offline || !storageOK || !!pendingChoice || damaged,
  );
  get("expeditionTab").title = describeJourney(record.doc.journey);
  if (!get("archives").open) return;
  setLabel(get("saveStatus"), status);
  const { run, journey, backup } = record.doc;
  setLabel(get("runStamp"), run ? saveTime(run.at) : "");
  setLabel(get("runInfo"), describeRun(run));
  setLabel(get("journeyInfo"), describeJourney(journey));
  const block = !!pendingChoice || connecting;
  get("saveNow").disabled = block || syncing;
  get("backupRun").disabled = block || !backup || !inHorde;
  get("backupRun").title = backup
    ? describeRun(backup)
    : "新开一局后可恢复上一次战斗";
  get("resetRun").disabled = block || (!inHorde && practice);
  setLabel(get("resetRun"), inHorde ? "新开一局" : "重开远征");
  get("importSave").disabled = block || syncing;
  get("joinCloud").disabled = block || syncing;
  get("startCloud").disabled = block || syncing;
  get("codeSection").hidden = !record.url;
  get("addressField").hidden = httpGame;
  get("startCloud").hidden = !!record.url;
  get("leaveCloud").hidden = httpGame || !record.url;
  get("leaveCloud").disabled = block || syncing;
  get("onlineSettings").hidden = httpGame && !record.url;
  get("joinCode").placeholder = record.url
    ? "输入另一台设备上的 FF 存档码"
    : "已有存档码时填写";
  get("myCode").value = record.code;
  setLabel(
    get("serverLabel"),
    record.url ? new URL(record.url).host : "未连接",
  );
  setLabel(
    get("serverHint"),
    record.url
      ? record.url.startsWith("http:")
        ? "当前为 HTTP 连接，请仅在可信网络中使用。"
        : "通过同一服务器和存档码在其他设备上续玩。"
      : "可选。填写自己部署的游戏服务地址，首次使用请选择连接并新建存档。",
  );
  const choice = pendingChoice;
  get("resolution").hidden = !choice;
  if (!choice) return;
  let title,
    info,
    confirm = "确认载入",
    cancel = "取消";
  if (choice.kind === "disconnect") {
    title = "停止自动同步？";
    info =
      "本机进度和服务器上的存档都会保留。请先复制存档码，以后凭码重新连接。";
    confirm = "断开连接";
  } else if (choice.kind === "reset") {
    title = inHorde ? "从第 1 波重新开始？" : "从第 1 层重新开始？";
    info = inHorde
      ? "当前装备与等级将移至上局备份，原有备份会被替换。"
      : "远征强化和金币将重置，无双割草不受影响。";
    confirm = "确定重开";
  } else if (choice.kind === "backup") {
    title = "恢复上局并交换备份？";
    info = describeRun(backup);
  } else {
    const source = choice.doc || choice.remote.doc || emptyDoc();
    title = {
      file: "导入文件中的存档？",
      link: "切换到另一份服务器存档？",
      conflict: "选择要继续的进度",
    }[choice.kind];
    info =
      (choice.kind === "file" ? "文件" : "服务器") +
      " · " +
      describeRun(source.run) +
      " / " +
      describeJourney(source.journey);
    if (choice.kind === "conflict") {
      confirm = "采用服务器进度";
      cancel = "用本机覆盖服务器";
    }
    info += "。载入将替换本机进度，可先导出当前存档。";
  }
  setLabel(get("resolveTitle"), title);
  setLabel(get("resolveInfo"), info);
  setLabel(get("useIncoming"), confirm);
  setLabel(get("keepMine"), cancel);
}
function openArchives() {
  if (
    loading ||
    get("inventory").open ||
    get("talents").open ||
    get("colosseum").open ||
    !get("atlas").hidden ||
    get("archives").open
  )
    return;
  archiveReturn = mode;
  if (mode === "ready" || mode === "play") togglePause();
  get("modal").hidden = true;
  get("saveMessage").textContent = "";
  get("serverInput").value = record.url;
  get("joinCode").value = "";
  get("onlineSettings").open = false;
  get("archives").showModal();
  updateSaveUI();
}
function closeArchives(restore = true) {
  if (!get("archives").open) return;
  get("archives").close();
  if (pendingChoice?.kind !== "conflict") pendingChoice = null;
  get("myCode").type = "password";
  get("showCode").textContent = "显示";
  get("joinCode").value = "";
  if (restore)
    state(!foreground && archiveReturn === "play" ? "pause" : archiveReturn);
  if (record.dirty) scheduleSync(800);
}
function showConflict() {
  if (pendingChoice?.kind !== "conflict") return;
  openArchives();
  updateSaveUI();
}
function selectProgress(useIncoming) {
  const choice = pendingChoice;
  if (!choice) return;
  pendingChoice = null;
  if (choice.kind === "conflict") {
    if (useIncoming) acceptRemote(choice.remote);
    else {
      record.rev = choice.remote.rev;
      record.sent = "";
      changed(true);
    }
  } else if (useIncoming) {
    if (choice.kind === "disconnect") {
      const doc = record.doc;
      record = newRecord();
      record.doc = doc;
      offline = needsRead = false;
      changed();
      return closeArchives();
    } else if (choice.kind === "reset") {
      if (inHorde) newArena();
      else room(1);
    } else if (choice.kind === "link") {
      record = choice.target;
      offline = false;
      acceptRemote(choice.remote);
    } else if (choice.kind === "backup") {
      const d = record.doc;
      restoreDocument({ ...d, run: d.backup, backup: d.run });
      changed(true);
    } else {
      restoreDocument(choice.doc);
      changed(true);
    }
  }
  if (useIncoming) closeArchives(false);
  else {
    updateSaveUI();
    if (record.dirty) scheduleSync(300);
  }
}
async function connectCloud(create) {
  if (connecting || syncing || pendingChoice) return;
  const code = create ? newCode() : get("joinCode").value.trim().toUpperCase();
  const note = get("saveMessage");
  note.textContent = "";
  if (!codePattern.test(code)) {
    note.textContent = "请输入完整存档码，包含 FF 和分隔符。";
    return;
  }
  connecting = true;
  updateSaveUI();
  try {
    const origin = serverOrigin(
      httpGame ? location.origin : get("serverInput").value,
    );
    const target = newRecord(origin, code);
    const remote = await requestSave(target);
    if (!get("archives").open) return;
    if (create && remote.rev === 0) {
      target.doc = record.doc;
      record = target;
      offline = false;
      changed(true);
      note.textContent = "已连接，请复制存档码以便换设备时使用。";
    } else if (remote.rev === 0)
      note.textContent = "此服务器上没有对应存档，请核对地址和存档码。";
    else {
      pendingChoice = { kind: "link", target, remote };
      get("onlineSettings").open = false;
    }
  } catch {
    note.textContent = "无法连接。请检查服务器地址、网络和服务是否已启动。";
  } finally {
    connecting = false;
    updateSaveUI();
  }
}
function exportProgress() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(record.doc)], { type: "application/json" }),
  );
  a.download =
    "霜火地牢-Lv" + (record.doc.run?.level || 1) + "-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function readExport() {
  const input = get("importFile");
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > saveFormat.limit) throw Error();
    const doc = JSON.parse(await file.text());
    if (!saveFormat.valid(doc)) throw Error();
    if (!get("archives").open || pendingChoice) return;
    pendingChoice = { kind: "file", doc };
    get("saveMessage").textContent = "";
    updateSaveUI();
  } catch {
    get("saveMessage").textContent = "文件无效或版本不兼容，当前进度未改变。";
  }
}
function setupArchives() {
  get("saveToggle").onclick = openArchives;
  get("closeArchives").onclick = () => closeArchives();
  get("archives").oncancel = (e) => {
    e.preventDefault();
    closeArchives();
  };
  get("saveNow").onclick = async () => {
    get("saveMessage").textContent = "";
    if (!record.url) writeLocal();
    else if (!record.rev && !record.dirty) changed();
    if (record.url) await syncProgress(true);
    updateSaveUI();
    if (!offline && !pendingChoice && (storageOK || record.url))
      get("saveMessage").textContent = record.url
        ? "同步检查完成"
        : "已保存到本机";
  };
  get("newRun").onclick = () => {
    if (!pendingChoice) pendingChoice = { kind: "reset" };
    openArchives();
  };
  get("backupRun").onclick = () => {
    pendingChoice = { kind: "backup" };
    updateSaveUI();
  };
  get("resetRun").onclick = () => {
    pendingChoice = { kind: "reset" };
    updateSaveUI();
  };
  get("useIncoming").onclick = () => selectProgress(true);
  get("keepMine").onclick = () => selectProgress(false);
  get("showCode").onclick = () => {
    const input = get("myCode");
    input.type = input.type === "text" ? "password" : "text";
    get("showCode").textContent = input.type === "text" ? "隐藏" : "显示";
  };
  get("copyCode").onclick = async () => {
    try {
      await navigator.clipboard.writeText(record.code);
      get("saveMessage").textContent = "存档码已复制，请勿分享给他人。";
    } catch {
      if (get("myCode").type === "password") get("showCode").click();
      get("myCode").select();
      get("saveMessage").textContent =
        "浏览器不允许自动复制，请手动复制选中的存档码。";
    }
  };
  get("leaveCloud").onclick = () => {
    pendingChoice = { kind: "disconnect" };
    updateSaveUI();
  };
  get("startCloud").onclick = () => connectCloud(true);
  get("joinCloud").onclick = () => connectCloud(false);
  get("exportSave").onclick = exportProgress;
  get("importSave").onclick = () => get("importFile").click();
  get("importFile").onchange = readExport;
}
