let noticeTimeout = 0;
function teamNotice(message, ms = 2600) {
  clearTimeout(noticeTimeout);
  label(el("teamMessage"), message);
  show("teamMessage", !!message);
  if (message && ms) noticeTimeout = setTimeout(() => show("teamMessage", false), ms);
}

const squad = (() => {
  const online = /^https?:$/.test(location.protocol);
  const storage = "frostfire.zone07.seat";
  const modes = { classic: "经典生存", surge: "千人狂潮", endless: "无尽尸潮" };
  const colors = ["#ffc16a", "#69deff", "#93ebb0", "#e8a0ff"];
  const messages = {
    missing: "找不到房间，请核对房间码或向房主索取新链接",
    full: "这间房已有四人，请换一间",
    expired: "原席位已过期，请重新加入房间",
    name: "昵称可用 1–12 个汉字、字母、数字、空格或短横线",
    difficulty: "请选择普通、困难或地狱难度",
    title: "房间名可用 1–12 个汉字、字母、数字、空格或短横线",
    ready: "需要至少两人，且所有队友都已准备",
    owner: "只有房主可以操作",
    playing: "小队已经出发，等本局结束后再加入",
    busy: "战场暂时已满，请稍后再出发",
    capacity: "房间暂时已满，请稍后重试",
    rate: "操作太快，请稍后重试",
    seated: "该席位已连接，请返回原来的页面",
    offline: "正在恢复连接，请稍后再试",
    leavingOffline: "已返回大厅，未确认退出的席位会在断线后自动释放",
    replaced: "已在其他页面接管这个席位",
    removed: "房主已将你移出小队",
    stale: "席位连接已更新，请重新操作",
    state: "投票已经结束",
    unavailable: "未能连接组队服务，请刷新重试",
  };
  let difficulty = "normal";
  let me = 0,
    token = "",
    generation = 0,
    room = null,
    invitation = null,
    rooms = [];
  let leaving = false,
    lobby = false,
    connected = false,
    busy = false,
    opening = false,
    initiated = false;
  let active = null,
    retry = 0,
    interrupted = 0,
    lastPacket = 0,
    lastPoll = 0,
    lastPing = 0,
    lastInput = 0;
  let retries = 0,
    flights = 0,
    lastLayout = "",
    lastRoster = "",
    listRequest = null,
    nextWatch = 0,
    onlyOpen = false,
    listReady = false,
    listError = false;
  let forceSync = false,
    oldMode = "",
    lag = 0,
    ticker = 0,
    pendingRemove = 0;
  const saved = () => {
    try {
      return JSON.parse(sessionStorage.getItem(storage));
    } catch {
      return null;
    }
  };
  function remember() {
    try {
      if (token && room)
        sessionStorage.setItem(
          storage,
          JSON.stringify({ token, id: me, code: room.code, ticket: room.ticket }),
        );
      else sessionStorage.removeItem(storage);
    } catch {}
  }
  function locationHash(hash) {
    try {
      history.replaceState(null, "", location.pathname + location.search + hash);
    } catch {}
  }
  function service(status, ok) {
    label(el("linkStatus").querySelector("span"), status);
    el("linkStatus").classList.toggle("ok", ok);
  }
  function link() {
    return location.origin + location.pathname + "#squad=" + room.code + "-" + room.ticket;
  }
  async function copy(value, what) {
    let copied = false;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {}
    if (!copied) {
      const node = document.createElement("textarea");
      node.value = value;
      node.style.cssText = "position:fixed;left:0;top:0;opacity:.01;font-size:16px";
      document.body.append(node);
      node.focus();
      node.select();
      node.setSelectionRange(0, node.value.length);
      try {
        copied = document.execCommand("copy");
      } catch {}
      node.remove();
    }
    if (copied) teamNotice(what + "已复制");
    else {
      const dialog = el("manualCopy"),
        field = dialog.querySelector("input");
      field.value = value;
      if (!dialog.open) dialog.showModal();
      field.select();
    }
  }
  const inFlight = new Set();
  const timeouts = { input: 2400, host: 4800, join: 4800, ready: 2600, leave: 2000 };
  function api(op, data, signal, auth) {
    const response = request(op, data, signal, auth);
    if (op !== "stream" && op !== "list") {
      inFlight.add(response);
      const done = () => inFlight.delete(response);
      response.then(done, done);
    }
    return response;
  }
  async function request(op, data = {}, signal, auth = token) {
    const controller = signal ? null : new AbortController();
    const timeout = timeouts[op] || 9000;
    const timer = controller ? setTimeout(() => controller.abort(), timeout) : 0;
    try {
      const res = await fetch("/api/siege", {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        headers: { "Content-Type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}) },
        body: JSON.stringify({ op, generation, ...data }),
        signal: signal || controller.signal,
      });
      if (
        res.ok &&
        (op === "stream" || (op === "watch" && res.headers.get("content-type")?.includes("application/x-ndjson")))
      )
        return res.body.getReader();
      if (res.status === 502 || res.status === 504) throw new TypeError("gateway");
      const result = await res.json();
      if (!res.ok) throw new Error(result?.error || "unavailable");
      return result;
    } finally {
      clearTimeout(timer);
    }
  }
  function temporary(error) {
    return error instanceof TypeError || error instanceof SyntaxError || error.name === "AbortError";
  }
  function explain(error) {
    if (error.message === "expired" && token) return reset("expired");
    teamNotice(messages[error.message] || messages.unavailable);
  }
  function toggleLobby(on) {
    lobby = on;
    if (on) {
      release();
      action = solo;
      action.mode = "squad";
      setMode("squad");
      audioFX.active = false;
      audioFX.sync();
      if (!ticker) ticker = setInterval(tick, 65);
      lastLayout = "";
    } else {
      stopList();
      clearInterval(ticker);
      ticker = 0;
      locationHash("");
      menu();
    }
  }
  function showRoom(inRoom) {
    show("squadBrowse", !inRoom);
    show("squadReady", inRoom);
    label(el("teamBackText"), inRoom ? "退出到大厅" : "返回主界面");
  }
  function revealInvite(on) {
    show("inviteEntry", on);
    el("toggleInvite").setAttribute("aria-expanded", on);
    if (on && !invitation) el("roomCode").focus({ preventScroll: true });
  }
  function browse() {
    if (!lobby || action.mode !== "squad") toggleLobby(true);
    lastLayout = "";
    showRoom(false);
    if (!invitation) locationHash("#squad");
    el("roomMode").value = config.endless ? "endless" : config.surge ? "surge" : "classic";
    el("privateRoom").checked = false;
    preview();
    el("roomCode").value = invitation?.code || "";
    el("joinCode").classList.toggle("invited", !!invitation);
    revealInvite(!!invitation);
    if (!el("missionImg").getAttribute("src")) el("missionImg").src = el("cover").src;
    el("squad").scrollTop = 0;
    rooms = [];
    listError = listReady = false;
    showList();
    refresh();
  }
  const joinable = (r) => r.phase === "waiting" && r.count < 4;
  function joinPublic(r) {
    enter("join", { code: r.code, directory: true });
  }
  function roomRow(r) {
    const row = document.createElement("button");
    row.className = "publicRoom";
    row.dataset.code = r.code;
    row.dataset.difficulty = r.difficulty || "normal";
    row.innerHTML =
      '<span class="roomNumber"></span><span class="roomMark">' +
      icon(r.mode === "classic" ? "shield" : r.mode === "surge" ? "fire" : "infinite") +
      '</span><span class="roomName"><b></b><small><em></em><span></span></small></span>' +
      '<span class="slots" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
      '<strong></strong><span class="roomAction"><b></b><small></small></span>';
    label(row.querySelector(".roomNumber"), r.number ? num(r.number, 3) : "");
    label(row.querySelector("b"), r.title);
    label(row.querySelector("em"), difficulties[row.dataset.difficulty].name);
    label(row.querySelector("small span"), modes[r.mode]);
    row.onclick = () => joinPublic(r);
    return row;
  }
  function showList() {
    const open = rooms.filter(joinable);
    const visible = onlyOpen ? open : rooms;
    label(el("roomCount"), listReady ? rooms.length : "—");
    label(el("openCount"), listReady ? open.length : "—");
    el("allRooms").setAttribute("aria-pressed", !onlyOpen);
    el("openRooms").setAttribute("aria-pressed", onlyOpen);
    el("quickJoin").disabled = !open.length || opening;
    show("noRooms", !visible.length);
    show("clearRoomFilter", !visible.length && rooms.length > 0);
    if (!visible.length) {
      const [title, hint] = listError
        ? ["暂时无法连接组队服务", "点击刷新重试，或返回主界面玩单人模式"]
        : !listReady
          ? ["正在搜索公开房间", "其他玩家创建的公开房间会自动出现在这里"]
          : rooms.length
            ? ["暂时没有空位", "房间已满或正在战斗，有空位时会自动更新"]
            : ["还没有公开房间", "创建公开房，其他玩家就能在这里直接加入"];
      label(el("emptyTitle"), title);
      label(el("emptyHint"), hint);
    }
    // Keep the same buttons and focus when other rooms change or advance a wave.
    const box = el("roomList");
    const old = new Map([...box.children].map((n) => [n.dataset.code, n]));
    for (const [index, r] of visible.entries()) {
      const row = old.get(r.code) || roomRow(r);
      old.delete(r.code);
      row.disabled = !joinable(r) || opening;
      row.dataset.state = r.phase === "playing" ? "playing" : r.count === 4 ? "full" : "open";
      [...row.querySelectorAll("i")].forEach((n, i) => n.classList.toggle("filled", i < r.count));
      label(row.querySelector("strong"), r.count + " / 4");
      const playing = r.phase === "playing";
      label(row.querySelector(".roomAction b"), playing ? "战斗中" : r.count === 4 ? "已满" : "加入");
      label(row.querySelector(".roomAction small"), playing ? "第 " + r.wave + " 波" : "");
      if (box.children[index] !== row) box.insertBefore(row, box.children[index] || null);
    }
    for (const row of old.values()) row.remove();
  }
  function updateDirectory(result, live) {
    if (!Array.isArray(result.rooms)) throw new Error("unavailable");
    rooms = result.rooms.sort(
      (a, b) => Number(joinable(b)) - Number(joinable(a)) || a.number - b.number,
    );
    listError = false;
    listReady = true;
    el("refreshRooms").disabled = false;
    service(live ? "实时更新" : "大厅在线", true);
    showList();
  }
  function stopList() {
    listRequest?.abort();
    listRequest = null;
    el("refreshRooms").disabled = false;
  }
  async function readFeed(reader, signal, consume, heartbeat) {
    const decoder = new TextDecoder();
    let rest = "";
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) break;
      heartbeat?.();
      const rows = (rest + decoder.decode(value, { stream: true })).split("\n");
      rest = rows.pop();
      for (const row of rows) if (row && !signal.aborted) consume(JSON.parse(row));
    }
  }
  async function refresh() {
    if (!lobby || token || opening || document.hidden) return;
    stopList();
    const task = (listRequest = new AbortController());
    lastPoll = performance.now();
    el("refreshRooms").disabled = true;
    if (!listReady) service("正在连接大厅", false);
    const watch = lastPoll >= nextWatch;
    try {
      const result = await request(watch ? "watch" : "list", {}, task.signal, "");
      if (task !== listRequest) return;
      if (result.read) {
        await readFeed(result, task.signal, (data) => updateDirectory(data, true),
          () => { lastPoll = performance.now(); });
        if (task === listRequest) throw new Error("offline");
      } else {
        if (watch) nextWatch = performance.now() + 30000;
        updateDirectory(result, false);
      }
    } catch {
      if (task !== listRequest) return;
      // A proxy may cut or buffer a live stream. Recover a fresh snapshot
      // immediately and poll until we can subscribe again.
      if (watch) {
        nextWatch = performance.now() + 30000;
        return refresh();
      }
      listReady = false;
      listError = true;
      rooms = [];
      service("连接中断", false);
      showList();
    } finally {
      if (task === listRequest) {
        stopList();
        lastPoll = performance.now();
      }
    }
  }
  const gear = () => ({ gun: config.gun, hero: config.hero, outfit: config.outfit, lock: config.lockMode });
  let pendingSeat = null;
  async function reserve(op, data) {
    // Keep the same opaque key across automatic and manual retries of this
    // form. A short outage must not leave a second room or a phantom player.
    const form = JSON.stringify([op, data]);
    if (pendingSeat?.form !== form) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      const attempt = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
      pendingSeat = { form, attempt };
    }
    const payload = { ...data, attempt: pendingSeat.attempt };
    for (const delay of [0, 550, 1650]) {
      if (delay) {
        teamNotice(op === "host" ? "网络不稳，正在确认房间…" : "网络不稳，正在确认席位…", 0);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      try {
        const result = await api(op, payload);
        pendingSeat = null;
        return result;
      } catch (e) {
        if (!temporary(e)) {
          pendingSeat = null;
          throw e;
        }
      }
    }
    throw new Error("unavailable");
  }
  async function enter(op, opts) {
    if (token || opening) return;
    const name = el("callsign").value.trim();
    if (!name) {
      el("callsign").focus();
      return teamNotice("请先输入昵称");
    }
    opening = true;
    stopList();
    showList();
    el("squadBack").disabled = true;
    el("createRoom").disabled = el("joinCode").disabled = true;
    audioFX.activate();
    try {
      const result = await reserve(op, { ...opts, ...gear(), name });
      token = result.token;
      me = result.id;
      room = result.room;
      invitation = null;
      try {
        localStorage.setItem("frostfire.zone07.name", name);
      } catch {}
      remember();
      teamNotice("");
      locationHash("#squad=" + room.code + "-" + room.ticket);
      displayRoom();
      stream();
    } catch (e) {
      if (opts.directory && e.message === "missing") teamNotice("房间已关闭，请选择其他房间");
      else explain(e);
    } finally {
      opening = false;
      if (!token) {
        showList();
        refresh();
      }
      el("squadBack").disabled = false;
      el("createRoom").disabled = el("joinCode").disabled = false;
    }
  }
  function seat(id) {
    const m = room.members.find((s) => s.id === id);
    const tile = document.createElement(m ? "article" : "button");
    tile.className = m ? "teamSeat" : "teamSeat openSlot";
    tile.dataset.seat = id;
    tile.style.setProperty("--seat", colors[id - 1]);
    if (!m) {
      tile.innerHTML =
        '<span class="unitNumber">' +
        num(id) +
        '</span><span class="crossBox">' +
        icon("add") +
        (room.private
          ? "</span><b>邀请队友</b><small>空闲席位</small>"
          : "</span><b>等待加入</b><small>点击邀请好友</small>");
      tile.onclick = () => copy(link(), "邀请链接");
      return tile;
    }
    const owner = m.id === room.owner,
      local = m.id === me;
    tile.classList.toggle("mine", local);
    tile.classList.toggle("isReady", m.ready && m.online);
    tile.classList.toggle("gone", !m.online);
    tile.innerHTML =
      '<div class="unitImage"><div class="unitFace"></div><span class="unitNumber">' +
      num(id) +
      "</span>" +
      '<span class="unitState"></span></div><div class="unitData"><h3><b></b><small></small></h3>' +
      '<div class="unitRole"></div><div class="unitWeapon">' +
      weaponIcon(m.gun) +
      '<span></span></div><div class="unitRecap" hidden></div></div>';
    tile.querySelector(".unitFace").style.backgroundPosition =
      (m.hero ? "100%" : "0%") + " " + (m.outfit ? "100%" : "0%");
    const flag = tile.querySelector(".unitState");
    if (!m.online) label(flag, "重连中");
    else if (owner) flag.innerHTML = icon("crown") + " 房主";
    else if (m.ready) flag.innerHTML = icon("ready") + " 已准备";
    else label(flag, "未准备");
    label(tile.querySelector("h3 b"), m.name);
    if (local) label(tile.querySelector("h3 small"), "我");
    label(tile.querySelector(".unitRole"), roster[m.hero].name + " · " + (m.outfit ? "战术夹克" : "海岛特勤"));
    label(tile.querySelector(".unitWeapon span"), guns[m.gun].model);
    tile.querySelector(".unitWeapon svg").style.color = "#" + guns[m.gun].color;
    const score = room.result?.crew.find((c) => c.id === id && c.name === m.name);
    if (score) {
      const recap = tile.querySelector(".unitRecap");
      recap.hidden = false;
      label(recap, score.kills + " 击杀　" + score.heads + " 爆头　" + score.revives + " 救援");
    }
    if (!local && room.owner === me) {
      const kick = document.createElement("button");
      kick.className = "kick";
      kick.title = "移出队伍";
      kick.setAttribute("aria-label", "移出 " + m.name);
      kick.innerHTML = icon("close");
      kick.onclick = () => {
        if (pendingRemove === id) {
          pendingRemove = 0;
          command("remove", { id });
        } else {
          pendingRemove = id;
          teamNotice("再次点击移出 " + m.name);
          setTimeout(() => {
            if (pendingRemove === id) pendingRemove = 0;
          }, 2600);
        }
      };
      tile.append(kick);
    }
    return tile;
  }
  function bossBrief(mode, tier) {
    return (mode === "endless" ? "每 6 波 " : "末波 ") + difficulties[tier].bosses + " 名首领";
  }
  function preview() {
    const mode = el("roomMode").value;
    label(el("createLabel"), el("privateRoom").checked ? "创建私密房" : "创建公开房");
    label(el("missionSize"), squadGoal(mode, 0, difficulty));
    label(el("missionBoss"), bossBrief(mode, difficulty));
    el("missionBoss").dataset.difficulty = difficulty;
    for (const button of el("difficultyPicker").children)
      button.setAttribute("aria-pressed", button.dataset.difficulty === difficulty);
  }
  function squadGoal(mode, size, tier) {
    if (mode === "endless") return "无上限";
    const quota = (seats) => missionQuota(mode === "surge", seats, 0, tier).toLocaleString("zh-CN");
    return (size < 2 ? quota(2) + "–" + quota(4) : size + " 人 · " + quota(size)) + " 只";
  }
  function displayRoom() {
    if (!room || room.phase === "playing") return;
    if (action.mode !== "squad") {
      finishView();
      toggleLobby(true);
      if (room.result) audioFX.cue(room.result.win ? "won" : "dead");
    }
    showRoom(true);
    if (!lastLayout) el("squad").scrollTop = 0;
    const local = room.members.find((m) => m.id === me);
    if (!local) return;
    const key = JSON.stringify(room);
    const owner = me === room.owner;
    const all = room.count >= 2 && room.members.every((m) => m.ready && m.online);
    if (key !== lastLayout) {
      lastLayout = key;
      label(el("waitingTitle"), room.title);
      const tier = room.difficulty || "normal";
      el("waitingTier").dataset.difficulty = tier;
      label(el("waitingTier"), difficulties[tier].name);
      label(el("teamBrief"), bossBrief(room.mode, tier) + (tier === "normal" ? "" : "同时来袭"));
      label(el("waitingMode"), modes[room.mode]);
      show("copyCode", room.private);
      const access = room.number ? "公开房 " + num(room.number, 3) : "公开房间";
      label(el("waitingAccess"), room.private ? "私密房" : access);
      label(el("waitingGoal"), squadGoal(room.mode, room.count, tier));
      label(el("codeLabel"), room.code);
      show("lastMatch", !!room.result);
      if (room.result) {
        const r = room.result;
        label(
          el("lastMatch"),
          (r.win ? "任务完成" : "防线失守") +
            "　·　第 " +
            r.wave +
            " 波　·　" +
            r.kills +
            " 击杀" +
            (r.bossKills ? "　·　" + r.bossKills + " 首领" : "") +
            "　·　" +
            r.score.toLocaleString("zh-CN") +
            " 分　·　" +
            elapsed(r.time),
        );
      }
      el("teamSeats").replaceChildren(...[1, 2, 3, 4].map(seat));
      el("partyHero").innerHTML = icon("user") + roster[local.hero].name + icon("swap");
      el("partySuit").innerHTML =
        icon(local.outfit ? "jacket" : "swim") + (local.outfit ? "战术夹克" : "海岛特勤") + icon("swap");
      el("partyGun").innerHTML = icon("ammo") + guns[local.gun].model + icon("swap");
    }
    for (const n of el("squadReady").querySelectorAll(".teamKit button")) n.disabled = busy || !connected;
    const count = room.members.filter((m) => m.online && m.ready).length;
    label(
      el("readyHint"),
      !connected
        ? "正在连接房间"
        : room.count < 2
          ? room.private
            ? "再邀请 1 位队友即可出发"
            : "已在大厅公开，等待队友加入"
          : all
            ? owner
              ? "全员就绪"
              : "等待房主出发"
            : "已就绪 " + count + " / " + room.count,
    );
    const go = el("squadGo");
    go.disabled = busy || !connected || (owner && !all);
    go.classList.toggle("cancel", !owner && local.ready);
    go.innerHTML = owner
      ? (room.result ? "再来一局" : "开始行动") + icon("go")
      : local.ready
        ? "取消准备"
        : icon("ready") + "准备";
  }
  function gearSync(m) {
    if (!m) return;
    if (config.gun !== m.gun || config.hero !== m.hero || config.outfit !== m.outfit) {
      config.hero = m.hero;
      config.outfit = m.outfit;
      config.gun = m.gun;
      persist();
      reflectKit();
    }
  }
  function finishView() {
    if (action.online) {
      action.mode = "squad";
      release();
      if (el("modal").open) el("modal").close();
      action = solo;
      solo.mode = "squad";
      solo.setLock(config.lockMode, config.autoFire);
      setMode("squad");
      audioFX.active = false;
      audioFX.sync();
      el("supplyHint").textContent = "选择一项强化，立即进入下一波。";
      label(el("break").querySelector("h2"), "行动暂停");
      label(el("exit"), "返回主界面");
      el("pause").setAttribute("aria-label", "暂停");
      for (const k of ["fireteam", "allyTags", "teamBanner"]) show(k, false);
      show("retry", true);
      show("supplyMenu", false);
      label(el("resume").firstChild, "继续行动 ");
      document.body.classList.remove("squadPlay");
      lastRoster = lastLayout = oldMode = "";
      aspectCache = prevTick = stepDebt = 0;
      teamNotice("");
    }
  }
  function world(data) {
    if (!room || data.round !== room.round || room.phase !== "playing") return;
    if (!action.online || data.round !== action.round) {
      if (el("manualCopy").open) el("manualCopy").close();
      gearSync(room.members.find((m) => m.id === me));
      action = new TeamView(room, me, send);
      oldMode = lastRoster = "";
      reflectKit();
      chooseQuality();
      document.body.classList.add("squadPlay");
      el("pause").setAttribute("aria-label", "小队菜单");
      label(el("break").querySelector("h2"), "小队作战中");
      label(el("exit"), "退出到大厅");
      show("retry", false);
      show("supplyMenu", true);
      audioFX.score?.reset();
    }
    const g = action;
    g.receive(data, room, forceSync);
    forceSync = false;
    // The menu is local. Network phase changes may update it but never
    // dismiss it, even when a vote starts and ends while a player is away.
    g.phase = data.mode;
    if (oldMode !== data.mode) {
      previousInput = "";
      oldMode = data.mode;
      label(el("resume").firstChild, data.mode === "upgrade" ? "返回投票 " : "继续行动 ");
      if (data.mode === "upgrade") {
        showSupply(g);
        if (g.mode !== "paused") {
          release();
          g.mode = "upgrade";
          setMode("upgrade");
          audioFX.cue("upgrade");
        }
      } else if (g.mode !== "paused") {
        g.mode = "play";
        audioFX.cue("wave");
        enterPlay(true);
        send();
      }
    }
    if (data.mode === "upgrade") {
      label(el("supplyHint"), "全队投票 · " + Math.ceil(g.decision) + " 秒后出发 · 平票听房主的");
      [...el("cards").children].forEach((b, i) => {
        const n = g.actors.filter((a) => a.vote === i).length;
        b.setAttribute("aria-pressed", String(g.me.vote === i));
        label(b.querySelector("b"), g.options[i].name + (n ? "　" + n + " 票" : ""));
      });
    }
    if (g.mode === "paused")
      label(
        el("pausedStats"),
        data.mode === "upgrade"
          ? "补给投票进行中　·　剩余 " + Math.ceil(g.decision) + " 秒"
          : "队友仍在战斗　·　第 " + g.wave + " 波　·　" + g.kills + " 击杀",
      );
    tagRoster(g);
  }
  function message(msg) {
    lastPacket = performance.now();
    if (msg.kind === "welcome") {
      me = msg.id;
      generation = msg.generation;
      connected = true;
      service("已连接", true);
      retries = 0;
      interrupted = 0;
      forceSync = true;
      teamNotice("");
    } else if (msg.kind === "room") {
      if (!msg.members.some((m) => m.id === me)) return;
      room = msg;
      remember();
      gearSync(room.members.find((m) => m.id === me));
      if (room.phase === "waiting") {
        finishView();
        displayRoom();
      }
    } else if (msg.kind === "world") world(msg);
    else if (msg.kind === "left" && leaving) reset();
    else if (["expired", "removed", "replaced"].includes(msg.kind)) reset(msg.kind);
  }
  async function stream() {
    if (!token) return;
    clearTimeout(retry);
    active?.abort();
    const abort = (active = new AbortController());
    lastPacket = performance.now();
    try {
      const reader = await api("stream", {}, abort.signal);
      await readFeed(reader, abort.signal, message);
    } catch (error) {
      if (abort !== active || !token) return;
      if (error.message === "expired") return reset("expired");
      if (error instanceof ReferenceError || error instanceof RangeError) console.error(error);
    }
    if (leaving || !token || active !== abort) return;
    abort.abort();
    active = null;
    connected = false;
    service("连接中断，正在重连", false);
    if (!interrupted) interrupted = performance.now();
    if (room?.phase === "waiting") displayRoom();
    if (action.online) {
      clearInput();
      action.synced = false;
    }
    if (!action.online || action.mode !== "play") teamNotice("网络中断，正在重连…", 0);
    retry = setTimeout(stream, Math.min(3600, 450 * 2 ** retries++));
  }
  // Only retry explicit seat states. The stream can confirm a change before
  // its POST reply arrives. Never repeat a start, kick, vote or combat action.
  async function changeSeat(op, data = {}) {
    const key = token,
      gen = generation,
      round = room?.round;
    function done() {
      if (token !== key) return true;
      if (op === "leave") return false;
      return (
        leaving ||
        !connected ||
        gen !== generation ||
        room?.round !== round ||
        room?.phase !== "waiting" ||
        room.owner === me ||
        room.members.find((m) => m.id === me)?.ready === data.ready
      );
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, attempt * 350));
      if (done()) return;
      try {
        return await api(op, data);
      } catch (error) {
        if (done()) return;
        if (attempt === 2 || !temporary(error)) throw error;
      }
    }
  }
  async function command(op, data = {}) {
    if (leaving || busy || !connected) return;
    busy = true;
    displayRoom();
    try {
      if (op === "ready") await changeSeat(op, data);
      else await api(op, data);
    } catch (e) {
      explain(e);
    } finally {
      busy = false;
      displayRoom();
    }
  }
  function vote(pick) {
    if (action.online && action.mode === "upgrade")
      command("vote", { round: action.round, wave: action.wave, pick });
  }
  let previousInput = "";
  function checkProgress(view, reply, now) {
    if (view !== action || !connected || leaving || reply.round !== view.round || !active) return;
    // Compare two server ticks, not device clocks. Give a short burst time to
    // drain. If the stream keeps replaying old poses, ask for the latest one
    // through the normal seat recovery path, preserving the current round.
    if (!reply.ended && !(reply.tick - view.seenTick >= 150)) {
      view.behindSince = 0;
      return;
    }
    if (!view.behindSince) view.behindSince = now;
    if (now - view.behindSince < (reply.ended ? 400 : 800)) return;
    if (!reply.ended && view.lastRefresh && now - view.lastRefresh < 8000) return;
    view.behindSince = 0;
    view.lastRefresh = now;
    connected = false;
    stream();
  }
  function send() {
    if (leaving || !connected || !action.online || !action.synced || action.phase === "upgrade" || flights >= 4)
      return;
    const gen = generation,
      key = token;
    const u = action.input,
      p = action.player;
    const pattern = [
      action.round,
      action.wave,
      action.mode,
      u.x,
      u.z,
      u.sprint,
      u.fire,
      u.ads,
      action.lockMode,
      action.autoFire,
      action.assist,
      action.autoFire ? 0 : p.yaw,
      action.autoFire ? 0 : p.pitch,
    ].join("/");
    // Held controls need only a heartbeat. Changes and unacknowledged one-shot
    // actions are sent immediately, including trigger release and pause.
    const idling = !u.x && !u.z && !p.dash && !action.pending.length;
    if (idling && pattern === previousInput && performance.now() - lastInput < 185) return;
    previousInput = pattern;
    const time = (lastInput = performance.now());
    const view = action;
    flights++;
    api("input", view.packet())
      .then((reply) => {
        if (key !== token || gen !== generation || view !== action) return;
        const now = performance.now();
        lag = lag ? lag * 0.85 + (now - time) * 0.15 : now - time;
        checkProgress(view, reply, now);
      })
      .catch((e) => {
        if (key === token && gen === generation && e.message === "expired") reset("expired");
      })
      .finally(() => {
        flights = Math.max(0, flights - 1);
      });
  }
  function tick() {
    if (leaving) return;
    const now = performance.now();
    if (!token) {
      if (lobby && !opening && !document.hidden) {
        if (listRequest && now - lastPoll > (listReady ? 13000 : 6000)) listRequest.abort();
        if (!listRequest && now - lastPoll > 4400) refresh();
      }
      return;
    }
    if (active && now - lastPacket > 8500) active.abort();
    if (interrupted && now - interrupted > 32000) return reset("expired");
    if (!connected) return;
    if (
      action.online &&
      ((action.mode === "play" && now - lastInput >= 50) ||
        (action.mode === "paused" && now - lastInput >= 550))
    )
      send();
    else if (now - lastPing > 8000) {
      lastPing = now;
      const key = token;
      api("ping").catch((e) => {
        if (key === token && e.message === "expired") reset("expired");
      });
    }
  }
  async function leave() {
    if (!token || leaving) return;
    leaving = true;
    const key = token;
    try {
      // Finish outstanding input first so it cannot arrive after the seat is released.
      await Promise.allSettled([...inFlight]);
      if (key !== token) return;
      await changeSeat("leave");
    } catch (e) {
      if (key !== token) return;
      if (e.message === "stale") {
        leaving = false;
        return explain(e);
      }
      if (e.message !== "expired") return reset("leavingOffline");
    }
    if (key === token) reset();
  }
  function reset(reason) {
    clearTimeout(retry);
    active?.abort();
    active = null;
    token = "";
    generation = me = 0;
    room = null;
    leaving = connected = busy = false;
    interrupted = retries = pendingRemove = 0;
    remember();
    finishView();
    showRoom(false);
    lastLayout = lastRoster = "";
    browse();
    teamNotice(reason ? messages[reason] : "已离开房间");
  }
  function tagRoster(g) {
    const mates = g.actors.filter((m) => m.id !== me && m.name);
    const members = mates.map((m) => m.id + " " + m.name).join("/");
    if (members !== lastRoster) {
      lastRoster = members;
      el("fireteam").replaceChildren();
      el("allyTags").replaceChildren();
      for (const mate of mates) {
        const row = document.createElement("div");
        row.style.setProperty("--seat", colors[mate.id - 1]);
        row.id = "mate" + mate.id;
        row.innerHTML = "<span>" + num(mate.id) + "</span><b></b><small></small><i></i>";
        label(row.querySelector("b"), mate.name);
        el("fireteam").append(row);
        const tag = document.createElement("div");
        tag.id = "tag" + mate.id;
        tag.style.setProperty("--seat", colors[mate.id - 1]);
        tag.innerHTML = "<b></b><i></i>";
        tag.hidden = true;
        el("allyTags").append(tag);
      }
      show("fireteam", !!mates.length);
      show("allyTags", !!mates.length);
    }
    for (const m of mates) {
      const row = el("mate" + m.id);
      row.classList.toggle("red", !m.p.hp || !m.connected);
      row.querySelector("i").style.transform = "scaleX(" + clamp(m.p.hp / m.p.maxHp) + ")";
      label(row.querySelector("small"), !m.connected ? "离线" : !m.p.hp ? "救援" : m.kills + " 杀");
      const tag = el("tag" + m.id);
      tag.classList.toggle("red", !m.p.hp);
      label(
        tag.querySelector("b"),
        m.p.hp
          ? m.name
          : "✚ " + (m.aid ? "救援中" : "靠近救援") + " " + Math.ceil(m.down / (m.aid ? 4 : 1)) + "s",
      );
      tag.hidden = !m.connected;
    }
  }
  function hud(g, view) {
    for (const mate of g.allies) {
      const tag = el("tag" + mate.id);
      if (!tag) continue;
      const delta = sub([mate.p.x, mate.p.hp ? 2.16 : 0.93, mate.p.z], view.eye);
      const depth = dot(delta, view.z);
      tag.hidden = depth <= 0.35;
      if (!tag.hidden) {
        const k = (0.5 * innerHeight) / (Math.tan(view.fov * 0.5) * depth);
        const left = 0.5 * innerWidth + k * dot(delta, view.x),
          top = 0.5 * innerHeight - k * dot(delta, view.y);
        tag.hidden = left < 18 || left > innerWidth - 18 || top < 8 || top > innerHeight - 12;
        tag.style.opacity =
          Math.abs(left - innerWidth / 2) < 85 && Math.abs(top - innerHeight / 2) < 60 ? "0.34" : "1";
        tag.style.transform =
          "translate3d(" + Math.round(left) + "px," + Math.round(top) + "px,0) translate(-50%,-100%)";
      }
    }
    const own = g.me;
    const text = !connected
      ? "正在重新连接"
      : g.delay > 0
        ? "小队出发　" + Math.ceil(g.delay)
        : own && !own.p.hp
          ? (own.aid ? "队友正在救援　" : "等待救援　") + Math.ceil(own.down / (own.aid ? 4 : 1)) + " 秒"
          : !touchMode && !captured() && g.clock < 6
            ? "点击战场锁定鼠标，也可以按住鼠标拖动"
            : "";
    show("teamBanner", !!text);
    if (text) label(el("teamBanner"), text);
  }
  function status() {
    if (!lobby) return undefined;
    const battle = action.online ? action : null;
    return {
      id: me,
      connected,
      code: room?.code,
      owner: room?.owner,
      mode: room?.mode,
      difficulty: room?.difficulty || difficulty,
      round: room?.round,
      phase: room?.phase || "browse",
      rooms: token ? undefined : rooms,
      directory: token ? undefined : {
        ready: listReady,
        count: rooms.length,
        open: rooms.filter(joinable).length,
        onlyOpen,
      },
      result: room?.result,
      ping: Math.round(lag),
      delay: battle?.delay,
      members: room?.members.map((m) => {
        const a = battle?.actors.find((s) => s.id === m.id);
        return {
          ...m,
          kills: a?.kills,
          hits: a?.hits,
          shots: a?.shots,
          hp: a?.p.hp,
          x: a ? round2(a.p.x) : undefined,
          z: a ? round2(a.p.z) : undefined,
          down: a?.down,
          vote: a?.vote,
          weapon: a ? guns[a.p.gun].model : guns[m.gun].model,
        };
      }),
    };
  }
  function bind() {
    if (!online) return;
    show("squadOpen", true);
    label(el("start").querySelector("span"), "单人行动");
    document.body.classList.add("hasTeam");
    el("sitePlan").innerHTML = objects
      .map(
        (o) =>
          '<rect x="' + o.l + '" y="' + -o.t + '" width="' + (o.r - o.l) + '" height="' + (o.t - o.b) + '"/>',
      )
      .join("");
    let nickname;
    try {
      nickname = localStorage.getItem("frostfire.zone07.name");
    } catch {}
    el("callsign").value = nickname || "特工" + Math.floor(1000 + Math.random() * 9000);
    el("callsign").onfocus = (e) => e.target.select();
    el("squadOpen").onclick = browse;
    el("squadFull").onclick = fullScreen;
    el("squadBack").onclick = () => (token ? leave() : toggleLobby(false));
    for (const button of el("difficultyPicker").children)
      button.onclick = () => {
        difficulty = button.dataset.difficulty;
        preview();
      };
    el("roomMode").onchange = el("privateRoom").onchange = preview;
    preview();
    el("createRoom").onclick = () =>
      enter("host", {
        mode: el("roomMode").value,
        difficulty,
        title: el("roomTitle").value.trim(),
        private: el("privateRoom").checked,
      });
    el("toggleInvite").onclick = () => revealInvite(el("inviteEntry").hidden);
    el("roomCode").oninput = (e) => {
      e.target.value = e.target.value
        .toUpperCase()
        .replace(/[^A-Z2-9]/g, "")
        .slice(0, 6);
      if (invitation && invitation.code !== e.target.value) invitation = null;
      el("joinCode").classList.toggle("invited", !!invitation);
    };
    el("roomCode").onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) el("joinCode").click();
    };
    el("joinCode").onclick = () => {
      const code = el("roomCode").value.trim().toUpperCase();
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return teamNotice("请输入 6 位房间码");
      enter("join", { code, ticket: invitation?.code === code ? invitation.ticket : undefined });
    };
    for (const id of ["allRooms", "openRooms", "clearRoomFilter"]) {
      el(id).onclick = () => {
        onlyOpen = id === "openRooms";
        el("roomList").scrollTop = 0;
        showList();
      };
    }
    el("quickJoin").onclick = () => {
      const best = rooms.filter(joinable).sort((a, b) => b.count - a.count)[0];
      if (best) joinPublic(best);
    };
    el("refreshRooms").onclick = () => {
      nextWatch = 0;
      refresh();
    };
    el("copyCode").onclick = () => copy(room.code, "房间码");
    el("inviteTeam").onclick = () => copy(link(), "邀请链接");
    el("manualCopy").querySelector("button").onclick = () => el("manualCopy").close();
    for (const [id, prop, n] of [
      ["partyHero", "hero", 2],
      ["partySuit", "outfit", 2],
      ["partyGun", "gun", 4],
    ]) {
      el(id).onclick = () => command("loadout", { ...gear(), [prop]: (config[prop] + 1) % n });
    }
    el("squadGo").onclick = () => {
      audioFX.activate();
      if (me === room.owner) return command("start");
      command("ready", { ready: !room.members.find((m) => m.id === me).ready });
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopList();
      else if (lobby && !token) refresh();
    });
    window.addEventListener("pagehide", () => {
      stopList();
      active?.abort();
      active = null;
      connected = false;
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted && token) stream();
      else if (e.persisted && lobby) refresh();
    });
    window.addEventListener("offline", () => {
      active?.abort();
      listRequest?.abort();
    });
    window.addEventListener("online", () => {
      nextWatch = 0;
      if (token && !connected) stream();
      else if (lobby && !token) refresh();
    });
  }
  function available() {
    if (!online) return;
    el("squadOpen").disabled = false;
    if (initiated) return;
    initiated = true;
    const match = /^#squad(?:=([A-HJ-NP-Z2-9]{6})(?:-([a-f0-9]{16}))?)?$/i.exec(location.hash);
    if (!match) return;
    const prev = saved();
    if (match[1] && prev?.code === match[1] && prev?.ticket === match[2] && /^[a-f0-9]{48}$/.test(prev.token)) {
      token = prev.token;
      me = prev.id;
      toggleLobby(true);
      showRoom(false);
      el("squadBrowse").hidden = true;
      service("正在返回原房间", false);
      stream();
      return;
    }
    invitation = match[1] ? { code: match[1].toUpperCase(), ticket: match[2] } : null;
    browse();
    if (invitation) {
      teamNotice("收到好友邀请，点击「加入房间」即可进队", 4500);
      el("joinCode").focus({ preventScroll: true });
    }
  }
  return { bind, available, send, leave, vote, hud, status };
})();
