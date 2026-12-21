"""Regression for the online-only shooter UI, using two real independent tabs."""

from saves import wait


def shared_hall(host, guest, url):
    # The original invitation-only room is gone. Enter through the IP landing
    # page with a different browser profile, without using a code or a link.
    guest.goto(url + "/")
    guest.tap("#squadLink")
    guest.wait_for_url("**/3d/#squad", wait_until="domcontentloaded")
    guest.locator("#squadBrowse").wait_for(state="visible")
    wait(guest, "squad.status()?.directory?.ready")
    for p in (host, guest):
        wait(p, "squad.status().directory.ready && !squad.status().directory.count")
        assert p.is_hidden("#roomCode") and p.is_disabled("#quickJoin")
        assert p.is_visible("#createRoom") and not p.is_checked("#privateRoom")
    guest.tap("#toggleInvite")
    assert guest.is_visible("#roomCode")
    guest.tap("#toggleInvite")
    assert guest.is_hidden("#roomCode")
    # Exercise the snapshot fallback and reconnect to the live directory.
    guest.evaluate("""() => {
      const fetch = window.fetch;
      window.fetch = (url, init) => {
        if (url === '/api/siege' && JSON.parse(init.body).op === 'watch') {
          window.fetch = fetch;
          return Promise.reject(new TypeError('stream blocked'));
        }
        return fetch(url, init);
      };
    }""")
    guest.tap("#refreshRooms")
    wait(guest, "el('linkStatus').textContent.includes('大厅在线')")
    guest.tap("#refreshRooms")
    wait(guest, "el('linkStatus').textContent.includes('实时更新')")
    host.fill("#roomTitle", "北区突围")
    host.click('#difficultyPicker [data-difficulty="hard"]')
    host.click("#createRoom")
    wait(host, "squad.status().connected")
    assert host.is_hidden("#copyCode")
    wait(guest, "squad.status().directory.open===1 && el('roomCount').textContent==='1'")
    assert guest.inner_text("#openCount") == "1"
    row = guest.locator(".publicRoom")
    assert row.count() == 1 and "北区突围" in row.inner_text() and "困难" in row.inner_text()
    assert host.inner_text("#codeLabel") not in row.inner_text()
    assert row.locator(".roomNumber").inner_text() in host.inner_text("#waitingAccess")
    guest.tap("#openRooms")
    row.tap()
    wait(host, "squad.status().members.length===2")
    wait(guest, "squad.status().connected && squad.status().difficulty==='hard'")
    assert guest.is_hidden("#copyCode")
    # Drop each request once. Then lose its successful HTTP response. The
    # independent room stream must confirm the change without a third POST.
    guest.evaluate("""() => {
      const fetch = window.fetch;
      window.seatPosts = { ready: 0, leave: 0 };
      window.fetch = async (url, init) => {
        const op = url === '/api/siege' && JSON.parse(init.body).op;
        if (op !== 'ready' && op !== 'leave') return fetch(url, init);
        const attempt = ++window.seatPosts[op];
        if (attempt === 1) throw new TypeError('request lost');
        const res = await fetch(url, init);
        if (attempt === 2 && res.ok) {
          await res.text();
          await new Promise(done => setTimeout(done, 100));
          throw new TypeError('response lost');
        }
        return res;
      };
    }""")
    guest.tap("#squadGo")
    wait(host, "!el('squadGo').disabled")
    wait(guest, "!el('squadGo').disabled && el('squadGo').textContent.includes('取消准备')")
    assert guest.evaluate("window.seatPosts.ready") == 2
    guest.tap("#squadBack")
    wait(guest, "squad.status().directory?.open===1 && squad.status().rooms[0].count===1")
    assert guest.evaluate("window.seatPosts.leave") == 2
    assert guest.get_attribute("#openRooms", "aria-pressed") == "true"
    guest.tap("#quickJoin")
    wait(guest, "squad.status().connected && squad.status().members.length===2")
    host.click("#squadBack")
    wait(guest, "squad.status().owner===squad.status().id")
    wait(host, "squad.status().directory?.open===1 && squad.status().rooms[0].count===1")
    guest.tap("#squadBack")
    for p in (host, guest):
        wait(p, "squad.status().directory?.ready && squad.status().directory.count===0")
        assert p.is_visible("#noRooms") and p.is_disabled("#quickJoin")
        assert not p.evaluate("sessionStorage.getItem('frostfire.zone07.seat')")
    assert guest.evaluate("window.seatPosts") == {"ready": 2, "leave": 3}
    print("PASS lost ready and exit requests, stream confirms both changes without duplicate retries")
    print("PASS shared hall, stream recovery, one-tap join, quick join, exit, host transfer and removal")


def browser_squad(browser, url):
    errors = []
    host = browser.new_page(viewport={"width": 960, "height": 560})
    guest = browser.new_page(viewport={"width": 736, "height": 414}, is_mobile=True, has_touch=True)
    try:
        for p in (host, guest):
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on("console", lambda m: errors.append(m.text[:160]) if m.type == "error" else None)
            p.set_default_timeout(30000)
            # Deliver the first POST to the real server, then lose its response.
            # The retry must recover that exact room and seat without user input.
            p.add_init_script("""{
              const request = window.fetch.bind(window);
              window.admissions = window.liveStreams = 0;
              window.fetch = async (url, init) => {
                const response = await request(url, init);
                // Stall the first stream only. Short input replies can still
                // report how far the simulation has advanced behind it.
                if (url === '/api/siege' && JSON.parse(init.body).op === 'stream' && response.ok &&
                    ++window.liveStreams === 1) {
                  const source = response.body.getReader();
                  const slow = new ReadableStream({
                    async pull(out) {
                      const chunk = await source.read();
                      if (window.stall && !init.signal.aborted)
                        await new Promise(done => init.signal.addEventListener('abort', done, {once:true}));
                      if (init.signal.aborted || chunk.done) out.close();
                      else out.enqueue(chunk.value);
                    }
                  });
                  return new Response(slow);
                }
                if (url === '/api/siege' && ['host','join'].includes(JSON.parse(init.body).op)
                    && ++window.admissions === 1 && response.ok) {
                  await response.text();
                  return new Response('', {status: 502});
                }
                return response;
              };
            }""")

        host.goto(url + "/3d/")
        host.click("#squadOpen")
        host.fill("#callsign", "队长")
        host.fill("#roomTitle", "新房间")
        assert host.text_content("#missionSize") == "2,000–4,000 只"
        assert host.text_content("#missionBoss") == "末波 1 名首领"
        host.click('#difficultyPicker [data-difficulty="hard"]')
        assert host.text_content("#missionSize") == "2,400–4,800 只"
        assert host.text_content("#missionBoss") == "末波 2 名首领"
        host.click('#difficultyPicker [data-difficulty="hell"]')
        assert host.text_content("#missionSize") == "3,000–6,000 只"
        assert host.text_content("#missionBoss") == "末波 3 名首领"
        assert host.locator('#difficultyPicker [aria-pressed="true"]').all_text_contents() == ["地狱"]
        host.select_option("#roomMode", "endless")
        assert host.text_content("#missionBoss") == "每 6 波 3 名首领"
        assert host.text_content("#missionSize") == "无上限"
        host.select_option("#roomMode", "classic")
        assert host.text_content("#missionSize") == "544–1,088 只"
        host.click('#difficultyPicker [data-difficulty="normal"]')
        assert host.text_content("#missionSize") == "362–724 只"
        host.click('#difficultyPicker [data-difficulty="hell"]')
        host.check("#privateRoom")
        host.click("#createRoom")
        wait(host, "squad.status()?.connected && !el('squadReady').hidden")
        assert host.locator(".teamSeat").count() == 4
        assert host.is_disabled("#squadGo")
        assert host.inner_text("#waitingGoal") == "544–1,088 只"
        assert host.url.startswith(url + "/3d/#squad=")
        code = host.inner_text("#codeLabel")
        assert len(code) == 6 and code in host.url
        guest.goto(host.url)
        guest.locator("#roomCode").wait_for(state="visible")
        assert guest.input_value("#roomCode") == code
        guest.fill("#callsign", "好友")
        guest.tap("#joinCode")
        wait(guest, "squad.status().connected && squad.status().members.length===2")
        assert all(p.evaluate("window.admissions === 2") for p in (host, guest))
        assert guest.locator(".teamSeat:not(.openSlot)").count() == 2
        guest.tap("#partyGun")
        wait(host, "squad.status().members[1].gun===1")
        assert all(p.inner_text("#waitingGoal") == "2 人 · 544 只" for p in (host, guest))
        assert all(p.inner_text("#waitingTier") == "地狱" for p in (host, guest))
        assert host.is_disabled("#squadGo")
        guest.tap("#squadGo")
        wait(host, "!el('squadGo').disabled")

        # The server continues in real time. Limit rendering on software-only CI.
        for p in (host, guest):
            p.evaluate("window.advanceTime(0)")
        host.click("#squadGo")
        for p in (host, guest):
            wait(p, "action.online && action.synced && !action.delay && !!action.allies.length")
            assert p.evaluate("action.mode==='play' && !action.surge && action.wave===1")
            assert p.evaluate(
                "action.goal===544 && action.teamSize===2 && action.waveTotal===54 && action.difficulty==='hell'"
            )
        # Keep one player's menu open as the other clears a wave. Slow GPU
        # readbacks must not turn the vote into a forced menu dismissal.
        host.evaluate("window.stall = true; window.stoppedAt = action.seenTick; window.since = performance.now()")
        wait(host, """window.liveStreams === 2 && squad.status().connected &&
            action.seenTick >= window.stoppedAt + 150 && action.synced""")
        assert host.evaluate("performance.now() - window.since < 8000")
        assert guest.evaluate("window.liveStreams === 1 && action.teamSize === 2")
        assert host.evaluate("squad.status().id === 1 && action.round === 1 && action.goal === 544")
        print("PASS overdue world stream replaced, same seat and round, other player uninterrupted")
        if host.evaluate("action.mode === 'play'"):
            host.keyboard.press("p")
        host.locator("#exit").wait_for(state="visible")
        if guest.evaluate("action.mode === 'paused'"):
            guest.tap("#resume")
        guest.evaluate("""() => {
          const game = action, receive = game.receive, event = game.event;
          // Drop only a single update's own hit events. Keep the real actor
          // counters from the server and verify one cue at the correct level.
          let cues = [];
          game.event = function (name, value) {
            if (name === "hit") cues.push(value);
            return event.call(this, name, value);
          };
          game.receive = function(data, ...args) {
            const own = data.actors.find(a => a.id === this.id);
            cues = [];
            const dropped = own.hits > this.hits && !window.recovery;
            if (dropped)
              data.events = data.events.filter(([id, name]) => id !== this.id || name !== "hit");
            receive.call(this, data, ...args);
            if (dropped) window.recovery = [cues.slice(), own.lastHit];
          };
        }""")
        guest.tap("#cycleLock")
        guest.tap("#cycleAuto")
        wait(host, "action.actors[1].hits>0 && action.kills>0")
        wait(guest, "!!window.recovery")
        cues, level = guest.evaluate("window.recovery")
        assert cues == [level] and 1 <= level <= 4
        print("PASS one correct hit cue when an intermediate effect is skipped")
        guest.evaluate("window.advanceTime(40)")
        assert guest.evaluate("scene.r.gl.getError()===0 && !el('fireteam').hidden")
        assert guest.inner_text("#sweepCount").endswith(" / 544")
        guest.locator("#supplyMenu").wait_for(state="visible")
        wait(host, "action.phase==='upgrade' && action.mode==='paused'")
        assert host.is_visible("#exit") and "投票" in host.inner_text("#resume")
        guest.tap("#supplyMenu")
        assert guest.is_visible("#exit")
        host.click("#resume")
        host.click("#cards button:first-child")
        host.keyboard.press("p")
        assert host.is_visible("#exit")
        guest.tap("#resume")
        guest.tap("#cards button:first-child")
        wait(host, "action.phase==='play' && action.wave===2 && action.mode==='paused'")
        assert host.is_visible("#exit") and "继续行动" in host.inner_text("#resume")
        host.click("#exit")
        wait(host, "action.mode==='squad' && !el('squadBrowse').hidden")
        wait(guest, "squad.status().owner===2")
        if guest.evaluate("action.mode === 'play'"):
            guest.tap("#pause")
        guest.tap("#exit")
        wait(guest, "action.mode==='squad' && !el('squadBrowse').hidden")
        guest.tap("#squadBack")
        assert guest.evaluate("action.mode==='title' && !action.online && !sessionStorage.getItem('frostfire.zone07.seat')")
        shared_hall(host, guest, url)
        assert not errors, errors
        print("PASS shooter room UI, deep link, prepare, loadout, desktop/touch co-op, host exit and seat cleanup")
    finally:
        guest.context.close()
        host.context.close()
