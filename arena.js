// In combat the client submits controls only. For co-op, authenticate the
// character with its existing save service once before using a room token.
function setupColosseum() {
  const dialog = get("colosseum"),
    board = get("pvpCanvas"),
    rules = arenaCore;
  const isOpen = () => dialog.open;
  const actions = ["KeyJ", "KeyK", "KeyL", "KeyR", "Space", "KeyE", "KeyC"];
  const actionNames = ["J", "K", "L", "R", "空格", "E", "C"];
  const directions = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
  const pressed = new Set(),
    buttons = [],
    schools = [];
  const problems = {
    room: "房间不存在或已关闭",
    invite: "邀请链接已失效，请让房主重新复制邀请。",
    expired: "连接已过期，请重新加入",
    full: "房间已满，最多 4 人",
    duplicate: "名字已被使用，请换一个",
    profile: "请使用 1–12 位汉字、字母、数字或短横线",
    started: "本局已开始，请等房主重新开房",
    capacity: "房间已满，请稍后再试",
    unready: "需至少两名玩家，全员连接并准备后才能开战",
    rate: "操作太快，请稍候",
    state: "房间状态已改变",
    address: "请填写完整的游戏服务地址",
    offline: "无法连接，请检查网络与游戏服务版本",
    coopOnly: "这是组队房间，请从「组队地牢」加入。",
    duelOnly: "这是对战房间，请从「联机对战」加入。",
    sync: "请先在「存档」检查网络、同步状态或解决存档冲突。",
    saveLimit: "服务器存档名额已满，请读取已有角色或联系房主。",
    link: "请先连接自己的服务器存档。",
    loadout: "这棵技能树还没有存档，请先学习技能。",
    busy: "同一角色已在小队中。请使用各自的存档，掉线后请等待原席位释放。",
  };
  let style = 0,
    session = null,
    entryMode,
    info = null,
    prior = null,
    received = 0,
    raf,
    previousFrame;
  let stick = null,
    aim = null,
    touchFire = null,
    pending = 0,
    lastEvent = 0,
    feedUntil = 0,
    lastCue = "",
    lastRoster = "",
    lastScore = "",
    lastKit = "";
  let taps = [0, 0, 0, 0, 0],
    dirty = false;
  const message = (text = "") => setLabel(get("arenaError"), text);
  const announce = (text) => setLabel(get("netState"), text);
  function audio(cue) {
    if (cue === lastCue) return;
    lastCue = cue;
    duelCue = cue;
    syncAudio();
  }
  function profile() {
    const name = get("playerName").value.trim();
    if (!/^[\p{L}\p{N}_\-· ]{1,12}$/u.test(name)) throw Error("profile");
    return { name, style };
  }
  function setStyle(index) {
    style = index;
    schools.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === style)));
    const s = rules.styles[style];
    get("kitInfo").innerHTML = s.spells
      .map(
        (name, i) =>
          '<div><i class="sigil art' +
          (style + 3 * i) +
          '"></i><div><b><kbd>' +
          (i ? "L" : "K") +
          "</kbd> " +
          name +
          "</b><span>" +
          rules.kits[style][i] +
          "</span></div></div>",
      )
      .join("");
  }
  function resetControls() {
    pressed.clear();
    touchFire = null;
    stick = null;
    aim = null;
    dirty = true;
  }
  function controls(n) {
    const key = (a, b) => Number(pressed.has(a) || pressed.has(b));
    const x = key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
    const y = key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
    return {
      n,
      x: stick?.x ?? x,
      y: stick?.y ?? y,
      a: aim?.angle ?? null,
      fire: pressed.has("KeyJ") || !!aim || touchFire !== null,
      taps: [...taps],
    };
  }
  function practice() {
    const name = get("playerName").value.trim() || "旅人";
    const roster = [
      { id: 1, name, style },
      { id: 2, name: "守门人", style: (style + 1) % 3 },
    ];
    session = { local: true, id: 1, roster, round: 0 };
    againLocal();
  }
  function againLocal() {
    const s = session;
    s.sim = rules.make(s.roster);
    s.round++;
    s.debt = 0;
    s.botKeys = [0, 0, 0, 0, 0];
    receive(s, { roster: s.roster, game: rules.view(s.sim), round: s.round, owner: 1 });
  }
  function playBot(s, dt) {
    const m = s.sim;
    if (document.hidden || !foreground || get("exitConfirm").hidden === false || m.phase === "ended")
      return;
    s.debt += dt;
    while (s.debt >= rules.step) {
      const [p, b] = m.players;
      rules.command(m, p, controls(m.tick + 1));
      if (m.tick % 8 === 0) {
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
        const approach = d > 260 ? 0.8 : d < 135 ? -0.65 : 0;
        const side = Math.sin(m.seconds * 1.75) * 0.46;
        const x = (p.x - b.x) / d,
          y = (p.y - b.y) / d;
        const keys = s.botKeys;
        if (d < 290 && m.tick % 48 === 0) keys[1]++;
        if (d < 410 && m.tick % 96 === 0) keys[2]++;
        if (d < 245 && m.tick % 192 === 0) keys[3]++;
        if (m.tick % 144 === 0 && d > 370) keys[4]++;
        rules.command(m, b, {
          n: m.tick + 1,
          x: x * approach - y * side,
          y: y * approach + x * side,
          a: Math.atan2(y, x) + Math.sin(m.seconds * 3) * 0.068,
          fire: m.seconds % 2.35 < 1.1,
          taps: keys,
        });
      }
      rules.advance(m);
      s.debt -= rules.step;
      if (m.phase === "ended") break;
    }
    receive(s, { roster: s.roster, game: rules.view(m), round: s.round, owner: 1 });
  }
  async function post(s, op, extra = {}, controller = null) {
    const headers = { "Content-Type": "application/json" };
    const joining = s.coop && (op === "host" || op === "join");
    if (joining) {
      if (s.record !== record || s.url !== record.url || !record.code) throw Error("link");
      headers.Authorization = "Bearer " + record.code;
    } else if (s.token) headers.Authorization = "Bearer " + s.token;
    const timeout = controller || new AbortController();
    const timer = controller ? null : setTimeout(() => timeout.abort(), 4500);
    try {
      const res = await fetch(s.url + (joining ? "/api/save/raid" : "/api/arena"), {
        method: "POST",
        headers,
        body: JSON.stringify({ op, ...extra }),
        signal: timeout.signal,
        credentials: "omit",
        redirect: "error",
        keepalive: op === "leave",
      });
      if (!res.ok) throw Error((await res.json()).error || "offline");
      if (controller) return res.body.getReader();
      // Chromium can expose an empty stream even on a 204. Finish reading each
      // input acknowledgement so it isn't cancelled by garbage collection.
      if (res.status === 204) {
        await res.text();
        return;
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }
  const reason = (err) => problems[err.message] || problems.offline;
  function pump(s, force = false) {
    if (s.local || s !== session || !info?.game || info.game.phase === "ended" || s.lost) return;
    const now = performance.now();
    if (!force && (now - s.sent < (dirty ? 35 : 235) || s.pending >= 3)) return;
    s.sent = now;
    dirty = false;
    s.pending++;
    post(s, "input", { round: info.round, ...controls(++s.seq) })
      .catch(() => {})
      .finally(() => s.pending--);
  }
  async function connect(s) {
    while (session === s) {
      s.controller = new AbortController();
      try {
        s.last = performance.now();
        const reader = await post(s, "stream", {}, s.controller);
        const decoder = new TextDecoder();
        let buffer = "";
        while (session === s) {
          const block = await reader.read();
          if (block.done) throw Error("lost");
          buffer += decoder.decode(block.value, { stream: true });
          let end;
          while ((end = buffer.indexOf("\n")) >= 0 && session === s) {
            const snapshot = JSON.parse(buffer.slice(0, end));
            buffer = buffer.slice(end + 1);
            if (snapshot.code !== s.code || !snapshot.roster.some((p) => p.id === s.id))
              throw Error("expired");
            if (s.lost) announce("已重新连接");
            s.last = performance.now();
            s.lost = 0;
            receive(s, snapshot);
          }
          if (buffer.length > 131072) throw Error("offline");
        }
      } catch (error) {
        if (s !== session) return;
        s.controller.abort();
        if (error.message === "sync") {
          s.lost = performance.now();
          leave();
          message(problems.sync);
          return;
        }
        if (!s.lost) s.lost = performance.now();
        resetControls();
        if (error.message === "expired" || performance.now() - s.lost > 15000) {
          leave(false);
          message(problems.expired);
          return;
        }
        announce("连接中断 · 正在重连");
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
    }
  }
  async function enter(op, invite) {
    if (session || pending) return;
    const token = Symbol();
    pending = token;
    const s = {
      id: 0,
      local: false,
      coop: dialog.classList.contains("coop"),
      seq: 0,
      pending: 0,
      last: performance.now(),
      sent: 0,
      lost: 0,
    };
    try {
      const player = profile();
      const code = get("roomCode").value.trim().toUpperCase();
      if (op === "join" && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
        message("请输入 6 位房间码");
        return;
      }
      try {
        s.url = serverOrigin(s.coop ? record.url : httpGame ? location.origin : get("arenaAddress").value);
      } catch {
        throw Error("address");
      }
      for (const id of ["hostRoom", "joinRoom", "fightBot", "manageRaid"]) get(id).disabled = true;
      message();
      if (invite) {
        announce("正在核对邀请…");
        if (!httpGame || s.url !== location.origin) throw Error("invite");
        const check = await post(s, "invite", { code, invite, coop: s.coop });
        if (!isOpen() || pending !== token) return;
        if (check.ok !== true) throw Error("invite");
      }
      announce(s.coop ? "同步角色…" : "正在连接…");
      if (s.coop) showPartyBuild(true);
      const sync = s.coop ? await prepareRaid(s) : {};
      if (!isOpen() || pending !== token) return;
      const joined = await post(s, op, { ...player, code, invite, ...sync });
      if (
        !Number.isSafeInteger(joined.id) ||
        !/^[A-HJ-NP-Z2-9]{6}$/.test(joined.code) ||
        !/^[a-f0-9]{48}$/.test(joined.token)
      )
        throw Error("offline");
      s.id = joined.id;
      s.code = joined.code;
      s.token = joined.token;
      if (/^[a-f0-9]{32}$/.test(joined.invite)) s.invite = joined.invite;
      if (!isOpen() || pending !== token || session) {
        post(s, "leave").catch(() => {});
        return;
      }
      session = s;
      if (s.coop) partySession = s;
      announce("已连接");
      connect(s);
      s.heartbeat = setInterval(() => {
        if (s !== session) return;
        if (performance.now() - s.last > 5500) s.controller.abort();
        if (s.lost) return;
        const started = performance.now();
        post(s, "ping")
          .then(() => {
            if (s === session && !s.lost)
              announce("联机 · " + Math.round(performance.now() - started) + " ms");
          })
          .catch(() => {
            if (s === session) s.controller.abort();
          });
      }, 2750);
    } catch (e) {
      if (pending === token) {
        announce("");
        message(reason(e));
        if (invite) get("arenaError").scrollIntoView({ block: "nearest" });
      }
    } finally {
      if (pending === token) {
        pending = 0;
        if (!session && s.coop) showPartyBuild();
        for (const id of ["hostRoom", "joinRoom", "fightBot", "manageRaid"]) get(id).disabled = false;
      }
    }
  }
  async function action(op, body = {}) {
    const s = session;
    if (!s || s.local) return;
    message();
    try {
      await post(s, op, body);
    } catch (e) {
      if (session === s) {
        message(reason(e));
        announce(reason(e));
      }
    }
  }
  // A loopback URL in a message would direct a friend to their own machine.
  const loopback = (url) => /^(?:localhost|127(?:\.\d+){3}|\[::1\])$/.test(new URL(url).hostname);
  function showRoster(data) {
    const { owner, code, roster } = data;
    const state = JSON.stringify(roster) + code;
    if (state === lastRoster) return;
    lastRoster = state;
    const me = roster.find((p) => p.id === session.id);
    if (session.coop) {
      selectTier(data.abyss);
      showPartyBuild(true);
    } else setStyle(me.style);
    setLabel(get("inviteCode"), code);
    const list = get("roster");
    list.replaceChildren();
    for (let i = 0; i < 4; i++) {
      const seat = roster[i],
        row = document.createElement("div");
      if (!seat) {
        row.className = "emptySeat";
        row.textContent = "等待玩家加入";
        list.append(row);
        continue;
      }
      row.innerHTML = '<i class="sigil"></i><b></b><span></span><em></em>';
      row.firstElementChild.classList.add("art" + (session.coop ? 6 + seat.weapon : seat.style));
      row.querySelector("b").textContent = (seat === me ? "你 · " : "") + seat.name;
      row.querySelector("span").textContent = session.coop
        ? "Lv." + seat.level + " · 装备 " + seat.score
        : rules.styles[seat.style].name;
      row.querySelector("em").textContent = !seat.online
        ? "重连中"
        : seat.id === owner
          ? "房主"
          : seat.ready
            ? "已准备"
            : "未准备";
      row.classList.toggle("set", seat.online && seat.ready);
      list.append(row);
    }
    const host = me.id === owner;
    setLabel(get("copyInvite"), loopback(session.url) ? "复制房间码" : "复制邀请链接");
    const unready = roster.length < 2 || roster.some((p) => !p.online || !p.ready);
    get("roomAction").disabled = host && unready;
    setLabel(
      get("roomAction"),
      host ? (session.coop ? "进入地牢" : "开始对战") : me.ready ? "取消准备" : "准备",
    );
    setLabel(
      get("readyTip"),
      host
        ? roster.length === 1
          ? loopback(session.url)
            ? "其他设备需要打开服务终端显示的局域网地址，再输入房间码。"
            : "把邀请链接发给朋友，点开即可入房。请勿分享个人存档码。"
          : unready
            ? "等待全员准备…"
            : "所有玩家已就位。"
        : session.coop
          ? "点「准备」等房主出发，每层奖励自动存档。"
          : "更换流派后需要重新准备。",
    );
  }
  function showKit(me) {
    if (session.coop) {
      const id = "raid" + me.weapon + "/" + me.slots.join();
      if (lastKit !== id) {
        lastKit = id;
        partyKit(buttons, me);
      }
      return;
    }
    if (lastKit === String(me.style)) return;
    lastKit = String(me.style);
    const names = ["灵弹", ...rules.styles[me.style].spells, "格挡", "闪避"];
    const tips = [
      "长按连续射击，自动瞄准最近敌人",
      ...rules.kits[me.style],
      "抵挡 1.15 秒伤害",
      "向移动方向快速闪避，短暂无敌",
    ];
    buttons.forEach((btn, i) => {
      btn.disabled = false;
      btn.hidden = i >= 5;
      if (btn.hidden) return;
      btn.querySelector("b").textContent = names[i];
      btn.title = tips[i] + " · " + rules.cds[me.style][i] + " 秒";
      btn.firstElementChild.className =
        "sigil " +
        ["relic col3 row0", "art" + me.style, "art" + (me.style + 3), "relic col3 row1", "relic col3 row2"][
          i
        ];
    });
  }
  function results(s, m) {
    get("result").hidden = false;
    if (s.coop) partyResults(s, m);
    else setLabel(get("outcome"), m.winner === null ? "势均力敌" : m.winner === s.id ? "胜利" : "战败");
    const table = get("ranking");
    table.replaceChildren();
    const names = ["战士", "击杀", s.coop ? "救援" : "阵亡", "伤害"];
    for (const values of [
      names,
      ...[...m.players]
        .sort(
          (a, b) =>
            Number(b.id === m.winner) - Number(a.id === m.winner) ||
            b.kills - a.kills ||
            b.damage - a.damage,
        )
        .map((p) => [
          p.name + (p.id === s.id ? " · 你" : ""),
          p.kills,
          s.coop ? p.rescues : p.deaths,
          p.damage,
        ]),
    ]) {
      const row = document.createElement("div");
      for (const v of values) {
        const cell = document.createElement("span");
        cell.textContent = v;
        row.append(cell);
      }
      table.append(row);
    }
  }
  function receive(s, data) {
    const m = data.game,
      old = info?.game;
    const newRound = info?.round !== data.round;
    const transition = newRound || m?.phase !== old?.phase;
    if (s.coop) {
      if (newRound) s.drops = [];
      takeReceipt(s, data);
      if (m) showRaidGoal(m, s.drops);
    }
    prior = newRound ? null : old;
    info = data;
    received = performance.now();
    if (transition) {
      if (newRound || (m?.phase !== "play" && m?.phase !== "rest")) resetControls();
      message();
      get("entrance").hidden = true;
      get("seats").hidden = false;
      get("arenaLobby").hidden = !!m;
      get("arenaMatch").hidden = !m;
      if (!m) dialog.scrollTop = 0;
      dialog.classList.toggle("inMatch", !!m);
      get("result").hidden = true;
      if (newRound) {
        lastEvent = 0;
        lastKit = "";
        lastScore = "";
        lastRoster = "";
        taps = Array(s.coop ? 7 : 5).fill(0);
        feedUntil = 0;
        setLabel(get("killFeed"), "");
      }
      if (s.local) announce("单人练习 · AI");
      if (m?.phase === "ended") {
        results(s, m);
        get("exitConfirm").hidden = true;
      }
    }
    if (!m) {
      audio("trail");
      showRoster(data);
      return;
    }
    if (m.phase === "ended") {
      audio("trail");
      const host = data.owner === s.id;
      get("again").disabled = !host;
      setLabel(get("again"), s.local ? "再战一局" : host ? "返回备战" : "等待房主");
      return;
    }
    const me = m.players.find((p) => p.id === s.id);
    showKit(me);
    const tense =
      m.phase === "play" &&
      (m.left <= 20 ||
        (s.coop
          ? m.stage === 2 || me.hp < me.max * 0.29
          : me.hp <= 35 || m.players.some((p) => p.kills >= 2)));
    audio(tense ? "eclipse" : "rush");
    const score = m.players.map((p) => [p.id, p.kills, p.hp, p.max, p.connected].join("/")).join(";");
    if (score !== lastScore) {
      lastScore = score;
      const bar = get("scoreboard");
      if (bar.children.length !== m.players.length || newRound) {
        bar.replaceChildren();
        for (const p of m.players) {
          const row = document.createElement("div");
          row.style.setProperty("--seat", seatColors[p.slot]);
          row.innerHTML = "<span></span><b></b><i></i>";
          row.firstChild.textContent = (p.id === s.id ? "◆ " : "") + p.name;
          row.title = p.name + " · " + (s.coop ? raidRules.traits[p.weapon] : rules.styles[p.style].name);
          bar.append(row);
        }
      }
      m.players.forEach((p, i) => {
        const row = bar.children[i];
        setLabel(
          row.children[1],
          s.coop
            ? !p.connected
              ? "掉线"
              : p.hp
                ? p.hp + "/" + p.max
                : "待救援"
            : p.kills + " / " + rules.goal,
        );
        row.lastChild.style.width = (100 * p.hp) / (p.max || rules.maxHP) + "%";
      });
    }
    for (const e of m.events) {
      if (e.id <= lastEvent) continue;
      lastEvent = e.id;
      if (e.kind === "hit" && e.to === s.id) tone(140, 50, 0.14, 0.09);
      if (e.from === s.id && e.kind === "bolt") tone(610, 285, 0.115, 0.065);
      if (e.kind === "nova" || e.kind === "fire" || e.kind === "shock") tone(285, 45, 0.32, 0.11);
      if (e.kind === "arc" || e.kind === "cut" || e.kind === "fan") tone(783, 92, 0.21, 0.09);
      if (e.kind === "guard" || e.kind === "dash") tone(230, 655, 0.12, 0.076);
      if (s.coop && ["down", "spawn", "rage", "break"].includes(e.kind)) {
        const name = m.players.find((p) => p.id === (e.to ?? e.from))?.name || "队友";
        feedUntil = received + 1850;
        setLabel(
          get("killFeed"),
          {
            down: name + " 倒地，靠近金环救援",
            spawn: name + " 已获救",
            rage: "烬王召唤了守卫",
            break: "护盾已破 · 集火首领",
          }[e.kind],
        );
        tone(260, e.kind === "spawn" ? 860 : 95, 0.31);
      }
      if (e.kind === "kill") {
        const name = (id) => m.players.find((p) => p.id === id)?.name || "离场玩家";
        feedUntil = received + 2000;
        setLabel(get("killFeed"), name(e.from) + " 击败 " + name(e.to));
        tone(260, 820, 0.3);
      }
    }
  }
  function frame(now) {
    if (!isOpen()) return;
    const dt = Math.min(0.12, Math.max(0, (now - previousFrame) / 1000));
    previousFrame = now;
    const s = session;
    if (s && info?.game) {
      if (s.local) playBot(s, dt);
      else pump(s);
      const m = info.game,
        me = m.players.find((p) => p.id === s.id);
      if (me) {
        paintDuel(m, prior, received, s.id, now, stick, s.local);
        const left = !s.coop && m.phase === "countdown" ? rules.duration : Math.ceil(m.left);
        setLabel(get("timeLeft"), Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
        get("timeLeft").classList.toggle("urgent", left <= 20);
        const notice = s.lost
          ? "正在重连…"
          : m.phase === "ended"
            ? ""
            : s.coop && (m.phase === "rest" || m.phase === "countdown")
              ? raidRules.chambers[m.stage] + "　" + Math.max(1, Math.ceil(m.delay))
              : m.phase === "countdown"
                ? String(Math.max(1, Math.ceil(m.left)))
                : me.respawn > 0
                  ? "复活　" + Math.ceil(me.respawn)
                  : "";
        get("combatToast").hidden = !notice;
        if (notice) setLabel(get("combatToast"), notice);
        get("killFeed").hidden = now > feedUntil;
        buttons.forEach((btn, i) => {
          if (btn.hidden) return;
          const cd = me.cd[i];
          btn.classList.toggle("onCooldown", cd > 0.01);
          setLabel(btn.lastElementChild, cd > 0.01 ? cd.toFixed(1) + "s" : actionNames[i]);
        });
      }
    }
    raf = requestAnimationFrame(frame);
  }
  function leave(send = true) {
    const s = session;
    session = null;
    info = prior = null;
    lastRoster = "";
    pending = 0;
    if (s && !s.local) {
      clearInterval(s.heartbeat);
      s.controller?.abort();
      if (send) post(s, "leave").catch(() => {});
    }
    if (s?.coop) {
      partySession = null;
      showPartyBuild();
      if (s.lost) syncProgress(true);
    }
    resetControls();
    message();
    announce("");
    for (const id of ["hostRoom", "joinRoom", "fightBot", "manageRaid"]) get(id).disabled = false;
    get("arenaLobby").hidden = false;
    get("entrance").hidden = false;
    for (const id of ["seats", "arenaMatch", "exitConfirm", "inviteText"]) get(id).hidden = true;
    dialog.classList.remove("inMatch");
    audio("trail");
  }
  function open(coop = false) {
    if (
      isOpen() ||
      loading ||
      get("inventory").open ||
      get("archives").open ||
      get("talents").open ||
      !get("atlas").hidden
    )
      return;
    entryMode = mode;
    if (mode === "play" || mode === "ready") togglePause();
    get("modal").hidden = true;
    get("arenaAddressRow").hidden = httpGame;
    get("arenaAddress").value = get("arenaAddress").value || record.url;
    if (!get("playerName").value)
      get("playerName").value = "旅人" + (1000 + Math.floor(Math.random() * 9000));
    setLabel(get("pvpSound"), sound ? "声音开" : "声音关");
    setLabel(
      get("hostTip"),
      httpGame
        ? "双方打开同一服务，输入房间码即可。对战不继承装备、等级或作弊加成。"
        : "可离线练习。联机需启动服务器版，两人打开同一服务地址或在上方填写地址。",
    );
    configureRoom(coop);
    dialog.showModal();
    setStyle(style);
    audio("trail");
    previousFrame = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function close() {
    if (!isOpen()) return;
    leave();
    audio("");
    dialog.close();
    cancelAnimationFrame(raf);
    state(!foreground && entryMode === "play" ? "pause" : entryMode);
    showConflict();
  }
  function requestExit() {
    if (!get("exitConfirm").hidden) {
      get("exitConfirm").hidden = true;
      return;
    }
    if (info?.game && info.game.phase !== "ended") {
      resetControls();
      get("exitConfirm").hidden = false;
      get("stayBattle").focus();
    } else close();
  }
  function pickAngle(e) {
    const rect = board.getBoundingClientRect();
    const x = (960 * (e.clientX - rect.left)) / rect.width,
      y = (540 * (e.clientY - rect.top)) / rect.height;
    const p = info?.game?.players.find((p) => p.id === session.id);
    return { angle: p ? Math.atan2(y - p.y, x - p.x) : 0, x, y };
  }
  function arenaKey(e) {
    if (!isOpen()) return;
    e.stopImmediatePropagation();
    if (e.code === "Escape" && e.type === "keydown") {
      e.preventDefault();
      if (!e.repeat) requestExit();
      return;
    }
    if (
      !session &&
      e.target === get("roomCode") &&
      e.code === "Enter" &&
      e.type === "keydown" &&
      !e.isComposing
    ) {
      e.preventDefault();
      if (!e.repeat) enter("join");
      return;
    }
    if (!session || !info?.game || info.game.phase === "ended" || !get("exitConfirm").hidden) return;
    const key = e.code,
      idx = actions.indexOf(key);
    if ((idx >= 5 && !session.coop) || (idx < 0 && !directions.includes(key))) return;
    e.preventDefault();
    if (e.type === "keydown") {
      if (e.repeat) return;
      if (idx >= 0) taps[idx]++;
      pressed.add(key);
      unlockAudio();
    } else pressed.delete(key);
    dirty = true;
  }
  window.addEventListener("keydown", arenaKey, true);
  window.addEventListener("keyup", arenaKey, true);
  window.addEventListener("blur", () => {
    if (!isOpen()) return;
    resetControls();
    if (session) pump(session, true);
  });
  window.addEventListener("pagehide", () => {
    if (isOpen()) close();
  });
  board.onpointerdown = (e) => {
    if (!session || e.button !== 0 || info?.game?.phase === "ended") return;
    const pos = pickAngle(e);
    if (e.pointerType === "mouse") {
      aim = { id: e.pointerId, angle: pos.angle };
      taps[0]++;
    } else if (!stick) {
      stick = { id: e.pointerId, ox: pos.x, oy: pos.y, x: 0, y: 0 };
    } else return;
    unlockAudio();
    board.setPointerCapture(e.pointerId);
    dirty = true;
  };
  board.onpointermove = (e) => {
    if (aim?.id === e.pointerId) {
      aim.angle = pickAngle(e).angle;
      dirty = true;
    }
    if (stick?.id === e.pointerId) {
      const pos = pickAngle(e),
        dx = pos.x - stick.ox,
        dy = pos.y - stick.oy;
      const d = Math.max(42, Math.hypot(dx, dy));
      stick.x = dx / d;
      stick.y = dy / d;
      dirty = true;
    }
  };
  board.onlostpointercapture = (e) => {
    if (aim?.id === e.pointerId) aim = null;
    if (stick?.id === e.pointerId) stick = null;
    dirty = true;
  };
  actions.forEach((key, i) => {
    const btn = document.createElement("button");
    btn.innerHTML = "<i></i><b></b><kbd></kbd>";
    btn.onpointerdown = (e) => {
      if (e.button !== 0) return;
      unlockAudio();
      taps[i]++;
      dirty = true;
      if (i === 0) {
        touchFire = e.pointerId;
        btn.setPointerCapture(e.pointerId);
      }
    };
    btn.onlostpointercapture = () => {
      if (!i) {
        touchFire = null;
        dirty = true;
      }
    };
    btn.onclick = (e) => {
      if (e.detail === 0) {
        taps[i]++;
        dirty = true;
      }
    };
    buttons.push(btn);
    get("pvpActions").append(btn);
  });
  rules.styles.forEach((s, i) => {
    const btn = document.createElement("button");
    btn.style.setProperty("--tone", s.color);
    btn.innerHTML =
      '<i class="sigil art' +
      i +
      '"></i><span><b>' +
      s.name +
      "</b><small>" +
      s.role +
      "</small></span><em>◇</em>";
    btn.onclick = () => (session ? action("style", { style: i }) : setStyle(i));
    schools.push(btn);
    get("schools").append(btn);
  });
  get("arenaTab").onclick = get("coverPvP").onclick = () => open(false);
  get("coopTab").onclick = () => open(true);
  get("manageRaid").onclick = get("partyLink").onclick = () => {
    if (session || pending) return;
    const tier = partyAbyss;
    close();
    openArchives();
    get("archives").addEventListener(
      "close",
      () => {
        open(true);
        selectTier(tier);
      },
      { once: true },
    );
    if (!record.url && !httpGame) {
      get("onlineSettings").open = true;
      get("serverInput").focus();
    }
  };
  for (const [i, btn] of [...get("partyTier").children].entries())
    btn.onclick = () => {
      if (!pending && !session) selectTier(!!i);
    };
  for (const btn of get("partySource").children)
    btn.onclick = () => {
      if (pending || session) return;
      partySource = btn.dataset.source;
      showPartyBuild();
    };
  get("pvpSound").onclick = () => {
    get("audio").click();
    setLabel(get("pvpSound"), sound ? "声音开" : "声音关");
  };
  get("hostRoom").onclick = () => enter("host");
  get("joinRoom").onclick = () => enter("join");
  get("fightBot").onclick = () => {
    if (!session && !pending) practice();
  };
  get("roomAction").onclick = () => {
    if (!session || !info) return;
    if (info.owner === session.id) action("start");
    else action("ready", { ready: !info.roster.find((p) => p.id === session.id).ready });
  };
  get("roomCode").oninput = (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  };
  get("copyInvite").onclick = async () => {
    if (!session) return;
    const s = session;
    const local = loopback(session.url);
    const url = local
      ? s.code
      : s.url + (s.coop ? "/#coop=" : "/#room=") + s.code + (s.invite ? "&join=" + s.invite : "");
    const field = get("inviteText");
    field.value = url;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      if (session !== s) return;
      // Plain HTTP on an IP address usually lacks the Clipboard API.
      field.hidden = false;
      field.focus();
      field.select();
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch {}
      if (!copied) {
        announce(local ? "请复制房间码" : "请复制邀请链接");
        return;
      }
    }
    if (session !== s) return;
    field.hidden = true;
    announce(local ? "房间码已复制" : "邀请链接已复制");
  };
  get("leaveRoom").onclick = get("leaveMatch").onclick = () => leave();
  get("again").onclick = () => (session?.local ? againLocal() : action("again"));
  dialog.oncancel = (e) => {
    e.preventDefault();
    requestExit();
  };
  get("pvpClose").onclick = requestExit;
  get("quitBattle").onclick = close;
  get("stayBattle").onclick = () => {
    get("exitConfirm").hidden = true;
  };
  function invitation() {
    const link = /^#(room|coop)=([A-HJ-NP-Z2-9]{6})(?:&join=([a-f0-9]{32}))?$/i.exec(location.hash);
    if (!link) return;
    if (loading) {
      setTimeout(invitation, 150);
      return;
    }
    if (session || pending) return;
    const coop = link[1].toLowerCase() === "coop";
    if (isOpen() && dialog.classList.contains("coop") !== coop) return;
    if (!isOpen()) open(coop);
    if (!isOpen()) return;
    get("roomCode").value = link[2].toUpperCase();
    if (!link[3] || !httpGame) {
      get("joinRoom").focus();
      return;
    }
    // Consume a fresh invitation once. Reloading must not take another seat.
    history.replaceState(history.state, "", location.pathname + location.search);
    enter("join", link[3].toLowerCase());
  }
  window.addEventListener("hashchange", invitation);
  setTimeout(invitation, 0);
}
