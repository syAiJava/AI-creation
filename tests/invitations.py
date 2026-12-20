"""Exercise actual copied links on the packaged game with isolated browser profiles."""
from pathlib import Path
import re
import tempfile

from playwright.sync_api import sync_playwright
from coop import PREPARE
from saves import CHROMIUM, ROOT, api, build, open_game, service, synced, wait


def visit(browser, url, errors):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    return open_game(page, url, errors)


def invitations(browser, origin, api_url, errors):
    host = browser.new_page(viewport={"width": 1366, "height": 768})
    # Some IP-based HTTP pages have neither of the clipboard APIs.
    host.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:undefined});
        document.execCommand = () => false;""")
    open_game(host, origin, errors)
    host.click("#coopTab")
    host.fill("#playerName", "冰河")
    host.click("#hostRoom")
    host.click("#copyInvite")
    host.wait_for_selector("#inviteText:visible")
    url = host.input_value("#inviteText")
    code = host.inner_text("#inviteCode")
    match = re.fullmatch(re.escape(origin + "/#coop=" + code) + "&join=([a-f0-9]{32})", url)
    assert match and host.evaluate("!get('inviteText').value.includes(record.code) && "
                                   "!get('inviteText').value.includes(partySession.token)")
    assert host.evaluate("get('inviteText').selectionEnd===get('inviteText').value.length")
    invite = match[1]
    wrong = ("0" if invite[0] != "0" else "1") + invite[1:]
    probe = dict(op="invite", coop=True, code=code, invite=invite)
    assert api(api_url, "", probe, "/api/arena") == (200, {"ok": True})
    assert api(api_url, "", dict(probe, coop=False), "/api/arena")[0] == 404
    backup = host.evaluate("record.code")
    assert api(api_url, backup, dict(probe, op="join", invite=wrong),
               "/api/save/raid")[1]["error"] == "invite"
    bad = visit(browser, url.replace(invite, wrong), errors)
    bad.wait_for_selector("#arenaError:not(:empty)")
    assert "失效" in bad.inner_text("#arenaError")
    assert bad.evaluate("get('arenaError').getBoundingClientRect().bottom <= "
                        "get('colosseum').getBoundingClientRect().bottom + 1")
    assert bad.evaluate("!partySession && !record.rev && !record.doc.run")
    assert api(api_url, bad.evaluate("record.code"))[1]["rev"] == 0
    bad.close()
    print("PASS shared URL, selected text on HTTP, invalid links cannot create a save")

    # A first-time visitor can sit down immediately, but is never auto-ready.
    guest = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    requests = []

    def capture(req):
        if req.method == "POST":
            requests.append((req.post_data_json.get("op"), "authorization" in req.headers))

    guest.on("request", capture)
    open_game(guest, url, errors)
    guest.wait_for_selector("#seats:visible")
    assert guest.url == origin + "/dungeon/"
    assert ("invite", False) in requests and ("join", True) in requests
    assert guest.inner_text("#inviteCode") == code and guest.inner_text("#roomAction") == "准备"
    assert host.is_disabled("#roomAction")
    assert guest.evaluate("record.rev===1 && partySession.record===record")
    for width, height in [(320, 568), (844, 390), (390, 844)]:
        guest.set_viewport_size({"width": width, "height": height})
        assert guest.evaluate("""() => {
          const dialog = get('colosseum');
          return dialog.scrollWidth <= dialog.clientWidth + 1 &&
            ['copyInvite', 'roomAction', 'leaveRoom'].every(id => {
              const btn = get(id), rect = btn.getBoundingClientRect();
              return rect.bottom <= dialog.getBoundingClientRect().bottom &&
                btn.contains(document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2));
            });
        }"""), (width, height)
    key = guest.evaluate("record.code")
    assert key != backup and api(api_url, key)[1]["doc"] == guest.evaluate("record.doc")
    guest.tap("#roomAction")
    wait(host, "!get('roomAction').disabled")
    guest.tap("#leaveRoom")
    wait(host, "get('roster').querySelectorAll('.emptySeat').length===3")
    guest.close()
    print("PASS fresh mobile visitor, individual server save, explicit ready and leave")

    # A returning player brings their existing loadout through the same link.
    veteran = visit(browser, origin, errors)
    veteran.evaluate(PREPARE, 1)
    synced(veteran)
    saved = api(api_url, veteran.evaluate("record.code"))
    veteran.tap("#coopTab")
    veteran.goto(url)
    veteran.wait_for_selector("#seats:visible")
    assert "Lv.8" in veteran.inner_text("#roster")
    assert veteran.locator("#partyGear .vacant").count() == 0
    assert api(api_url, veteran.evaluate("record.code")) == saved
    veteran.tap("#roomAction")
    wait(host, "!get('roomAction').disabled")
    host.click("#roomAction")
    veteran.wait_for_selector("#pvpCanvas:visible")
    late = visit(browser, url, errors)
    late.wait_for_selector("#arenaError:not(:empty)")
    assert "开始" in late.inner_text("#arenaError")
    assert late.evaluate("!record.rev && !partySession")
    late.close()
    veteran.close()
    host.close()
    print("PASS returning player's loadout, start, reject late guest before writing a save")


def duel(browser, origin, errors, api_url=None):
    host = open_game(browser.new_page(), origin, errors)
    host.click("#arenaTab")
    host.fill("#playerName", "烈焰")
    host.click("#hostRoom")
    host.click("#copyInvite")
    url = host.input_value("#inviteText")
    assert url.startswith(origin + "/#room=") and "&join=" in url
    guest = visit(browser, url, errors)
    guest.wait_for_selector("#seats:visible")
    assert guest.evaluate("!partySession && !record.rev")
    assert host.is_disabled("#roomAction")
    if api_url:
        request = dict(op="join", code=host.inner_text("#inviteCode"), style=0,
                       invite=url.split("&join=")[1])
        seats = [api(api_url, "", dict(request, name=name), "/api/arena")[1]
                 for name in ["旅人甲", "旅人乙"]]
        full = api(api_url, "", dict(request, op="invite", coop=False), "/api/arena")
        assert full == (409, {"error": "full"})
        for seat in seats:
            assert api(api_url, seat["token"], dict(op="leave"), "/api/arena")[0] == 200
    guest.tap("#roomAction")
    wait(host, "!get('roomAction').disabled")
    guest.tap("#leaveRoom")
    wait(host, "get('roster').querySelectorAll('.emptySeat').length===3")
    host.click("#leaveRoom")
    wait(host, "get('entrance').hidden===false")
    closed = visit(browser, url, errors)
    closed.wait_for_selector("#arenaError:not(:empty)")
    assert "关闭" in closed.inner_text("#arenaError")
    for p in [guest, host, closed]:
        p.close()
    print("PASS PvP invitation without a character and expired room")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".frostfire-tests-") as tmp:
        root = Path(tmp)
        build(root)
        with service(root, max_saves=3) as address, sync_playwright() as driver:
            engine = driver.chromium.launch(executable_path=CHROMIUM)
            errors = []
            try:
                # Chromium resolves *.localhost to loopback. Use a hostname so
                # the UI copies the full link instead of a local-only room code.
                origin = address.replace("127.0.0.1", "game.localhost")
                invitations(engine, origin, address, errors)
                duel(engine, origin, errors, address)
                extra = visit(engine, origin, errors)
                extra.tap("#coopTab")
                extra.tap("#hostRoom")
                extra.wait_for_selector("#arenaError:not(:empty)")
                assert "名额已满" in extra.inner_text("#arenaError")
                assert extra.evaluate("!partySession && record.rev===0 && readLocal().dirty")
                extra.close()
                print("PASS full rooms and save limit messages, pending local progress remains available")
                assert not errors, errors
            finally:
                engine.close()
