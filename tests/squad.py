"""Regression for the online-only shooter UI, using two real independent tabs."""

from saves import wait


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
              window.admissions = 0;
              window.fetch = async (url, init) => {
                const response = await request(url, init);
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
        if host.evaluate("action.mode === 'play'"):
            host.keyboard.press("p")
        host.locator("#exit").wait_for(state="visible")
        if guest.evaluate("action.mode === 'paused'"):
            guest.tap("#resume")
        guest.tap("#cycleLock")
        guest.tap("#cycleAuto")
        wait(host, "action.actors[1].hits>0 && action.kills>0")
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
        assert not errors, errors
        print("PASS shooter room UI, deep link, prepare, loadout, desktop/touch co-op, host exit and seat cleanup")
    finally:
        guest.context.close()
        host.context.close()
