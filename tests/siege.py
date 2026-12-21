"""Run the 3D game as an offline file and over the packaged Node server."""
import json
import subprocess
import tempfile
from pathlib import Path
from urllib.request import Request, urlopen

from playwright.sync_api import sync_playwright
from saves import CHROMIUM, ROOT, api, build, service, wait
from squad import browser_squad


def state(page):
    return json.loads(page.evaluate("window.render_game_to_text()"))


def step(page, milliseconds):
    page.evaluate("ms => window.advanceTime(ms)", milliseconds)
    return state(page)


def loading_screen(browser, game):
    # Stop the HTML stream after the second of the eleven WebGL textures.
    partial = game[:game.index(b'<img id="armoryMap"')]
    assert partial.count(b'data:image/webp;base64,') == 3
    page = browser.new_page(offline=True)
    page.set_content(partial.decode() + "</div></body></html>")
    assert page.locator("#boot").is_visible() and page.is_disabled("#start")
    assert page.inner_text("#loadCount") == "2 / 11"
    assert page.evaluate("document.querySelector('#cover').naturalWidth > 0")
    page.context.close()
    print("PASS title, cover and progress before all textures arrive")


def browser_round(browser, url, touch):
    ctx = browser.new_context(
        viewport={"width": 736, "height": 414}, is_mobile=touch, has_touch=touch,
        offline=url.startswith("file:"), device_scale_factor=1,
    )
    errors = []
    ctx.on("request", lambda r: errors.append(r.url)
           if r.url.startswith("http") and r.url != url else None)
    page = ctx.new_page()
    page.set_default_timeout(25000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:180]) if m.type == "error" else None)
    page.goto(url)
    wait(page, "window.render_game_to_text && !document.querySelector('#start').disabled")
    assert state(page)["mode"] == "title", errors
    assert page.is_hidden("#squadOpen") == url.startswith("file:")
    assert page.locator("#boot").is_hidden() and page.inner_text("#loadCount") == "11 / 11"
    # On a short landscape screen, both faces occupy the right half of the cover.
    assert page.locator("#bar .tools").evaluate("node => node.getBoundingClientRect().right < innerWidth * .58")
    page.evaluate("window.advanceTime(0)")
    click = page.tap if touch else page.click
    assert state(page)["agent"] == "绯岚"
    assert state(page)["outfit"] == "海岛特勤"
    assert state(page)["targeting"]["mode"] == "off"
    click("#agent")
    assert step(page, 200)["mode"] == "wardrobe"
    click("#rightTurn")
    assert step(page, 600)["preview"]["angle"] > 1.2
    click('[data-hero="1"]')
    click('[data-clothes="1"]')
    click("#zoomIn")
    s = step(page, 600)
    assert s["agent"] == "霜翎" and s["outfit"] == "战术夹克" and s["preview"]["zoom"] > .95
    click("#acceptAgent")
    page.reload()
    wait(page, "window.render_game_to_text && !document.querySelector('#start').disabled")
    s = step(page, 0)
    assert s["agent"] == "霜翎" and s["outfit"] == "战术夹克"
    click("#agent")
    click('[data-clothes="0"]')
    click("#exitAgent")
    assert state(page)["outfit"] == "战术夹克"
    click("#settings")
    page.select_option("#quality", "low")
    for key, gain in (("volume", 70),("music", 40)):
        page.locator("#" + key).evaluate(
            "(n, v) => {n.value=v; n.dispatchEvent(new Event('input', {bubbles:true}))}", gain)
    assert state(page)["volume"] == 70 and state(page)["music"] == 40
    click("#close")
    click("#armory")
    assert state(page)["mode"] == "armory"
    assert page.locator("#loadouts button").count() == 4
    for slot, model in enumerate(["AK47","M4A1","巴雷特","加特林"]):
        click(f'[data-gun="{slot}"]')
        assert step(page, 45)["preview"]["gun"] == model
    click("#loadouts button:first-child")
    click("#acceptGun")
    assert page.get_attribute("#surge","aria-pressed")=="true"
    click("#start")
    s = step(page, 450)
    assert s["mode"] == "play" and len(s["enemies"]) >= 32
    assert s["camera"] == "shoulder"
    assert s["surge"] and s["limit"] == 6 and s["remaining"] == 72
    assert s["live"]+s["queued"] == 72 and s["beacon"] and s["player"]["ammo"] == [36,45,10,220]
    assert page.evaluate("!!audioFX.score?.gate && audioFX.bank.shots.length===4")
    assert page.evaluate("audioFX.volume === .7 && audioFX.music === .4")
    assert sum(e["kind"] == "变异猎手" for e in s["enemies"]) >= 2
    pixels = page.evaluate("""() => {
        renderFrame();
        const gl=scene.r.gl, w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
        const rgb=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
        const reds=new Set();
        for(let i=0;i<rgb.length;i+=16) reds.add(rgb[i]);
        return [gl.getError(), reds.size, scene.r.draws];
    }""")
    assert pixels[0] == 0 and pixels[1] > 50 and pixels[2] > 0, (pixels, errors)
    # Replaying a fixed pose at the same resolution must produce the same
    # pixels, whether the canvas is dedicated to that size or shared by the
    # automatic quality levels. The reticle must stay centered in both cases.
    quality = page.evaluate("""() => {
      const r = scene.r, gl = r.gl, saved = config.quality;
      const read = () => {
        renderFrame();
        const data = new Uint8Array(r.drawWidth*r.drawHeight*4);
        gl.readPixels(0,0,r.drawWidth,r.drawHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);
        return data;
      };
      try {
        const reference = read();
        config.quality = 'auto';
        chooseQuality();
        renderFrame();
        const w = canvas.width, h = canvas.height;
        adjustQuality(29);
        const next = read();
        const same = next.length===reference.length && next.every((v,i)=>v===reference[i]);
        let stable = true, centered = true, levels = [];
        for(const fps of [60,46,59,60,25,25,58,60]){
          adjustQuality(fps);
          renderFrame();
          levels.push(round2(scale));
          const rect=canvas.getBoundingClientRect(), view=gl.getParameter(gl.VIEWPORT);
          stable &&= canvas.width===w && canvas.height===h && view[0]===0 && view[1]===0 &&
            view[2]===r.drawWidth && view[3]===r.drawHeight;
          centered &&= Math.abs(rect.left+rect.width*view[2]/w/2-innerWidth/2)<1 &&
            Math.abs(rect.bottom-rect.height*view[3]/h/2-innerHeight/2)<1;
        }
        return [same,stable,centered,levels,gl.getError()];
      } finally {
        config.quality=saved;
        chooseQuality();
        renderFrame();
      }
    }""")
    assert quality == [True,True,True,[.67,.67,.67,.73,.55,.55,.55,.61],0], quality
    assert page.evaluate("!canvas.style.transform && scene.r.drawWidth===canvas.width")
    print("PASS stable auto quality, matching pixels, centered aim and delayed resolution recovery")
    # Rotate a mixed crowd past a real radar, checking the pixels and the
    # priority markers separately. Offscreen labels can reappear on a turn.
    ui = page.evaluate("""() => {
      const g = {
        player: {x: 0, z: 0}, bossCount: 3, beacon: {active: true, x: 3, z: 4},
        enemies: Array.from({length: 104}, () => ({type: 0, x: 8, z: 0})),
        pickups: [{x: -8, z: 0}], allies: [{id: 2, p: {hp: 10, x: 1, z: 4}}],
      };
      g.enemies.push({type: 5, x: 0, z: -8}, ...[0,1,2].map(bossSlot =>
        ({type: 4, x: -3 + bossSlot, z: 5, bossSlot})));
      const c = el('blips'), d = el('dots'), ctx = c.getContext('2d');
      const color = (x,z) => {
        const u = Math.round((.5 + .45 * x / 17) * c.width);
        const v = Math.round((.5 - .45 * z / 17) * c.height);
        return Array.from(ctx.getImageData(u,v,1,1).data);
      };
      const o = config.digits;
      try {
        drawRadar(g, {yaw:0});
        const count = d.querySelectorAll('i:not([hidden])').length;
        const boss = d.querySelectorAll('.elite:not([hidden])').length;
        const a = color(8,0), b = color(-8,0), h = color(0,-8);
        drawRadar(g, {yaw:Math.PI/2});
        const moved = color(0,8);
        config.digits = true;
        const v = {eye:[0,0,0],x:[1,0,0],y:[0,1,0],z:[0,0,1],fov:1};
        const value = {p:[90,0,1], bias:0, age:0, amount:123, crit:true};
        drawLabels({numbers:[value]},v);
        const label = el('labels').firstChild, hidden = label.hidden;
        value.p[0] = 0;
        drawLabels({numbers:[value]},v);
        const visible = crewView(v,1,false);
        return [c.width === 2*c.clientWidth, count, boss,
          d.querySelectorAll('.friend2:not([hidden]),.kitDot:not([hidden])').length,
          a[0]>210 && a[1]<145, b[1]>205 && b[0]<165, h[2]>195 && h[0]>200,
          moved[0]>210 && moved[1]<145, hidden && !label.hidden && label.textContent==='123',
          visible(3.5,1,6,1.39), !visible(7,1,1,1.39), !visible(0,1,-6,1.39),
          crewView(v,1,true)(2.25,1,1,1.39), !visible(0,-7,2,1.72),
          !visible(0,7,2,1.72), visible(0,.5,1,1.72)];
      } finally {
        config.digits=o;
        lastRadar=-1;
        renderFrame();
      }
    }""")
    assert ui == [True, 5, 3, 2] + [True] * 12, ui
    print("PASS batched crowd radar, special markers, label reentry and camera edge shadows")
    # Force a second palette allocation, mix live/dead actors and keep the
    # very last actor in high detail even when every earlier one is closer.
    if not touch:
        crowd = page.evaluate("""() => {
          const r = scene.r, g = new Outbreak(()=>{},921);
          g.start(1,false,true);
          g.enemies=[]; g.shoulder=false; g.player.z=-13;
          for(let i=0;i<108;i++){
            const e=g.spawn(i%6===4?0:i%6,0,-10);
            Object.assign(e,{x:(i%12-5.5)*.35,z:-11.5+Math.floor(i/12)*.45,
              size:1, yaw:.19, gait:1, step:i*.52, dead:i%3===0?.52:0});
            e.pose=poseOf(e);
          }
          const target=g.enemies.at(-1);
          g.target={e:target,ready:true,zone:'head'};
          const real=r.skin, seen=new Set();
          let near=0, focus=false;
          r.skin=function(batch,pose,...args){
            const row=this.rows;
            real.call(this,batch,pose,...args);
            if(batch.data[(batch.n-1)*16+9]!==row)throw Error("wrong bone row");
            seen.add(row);
            if(batch.length>18000){
              near++;
              if(pose===target.pose)focus=true;
            }
          };
          try{
            scene.draw(g,true);
            const small=[seen.size,near,focus,r.rows,r.gl.getError()];
            seen.clear();
            near=0;focus=false;
            r.resize(1024,576,.65);
            scene.draw(g,true);
            return [small,[seen.size,near,focus,r.rows,r.gl.getError()]];
          }finally{
            delete r.skin;
            renderFrame();
          }
        }""")
        assert crowd == [[108, 10, True, 0, 0], [108, 18, True, 0, 0]], crowd
        print("PASS 108 GPU bone rows, shadow and color passes, detail budget and target priority")

    if touch:
        click("#fire")
    else:
        page.mouse.down()
    fired = step(page, 30)
    if not touch:
        page.mouse.up()
    assert fired["player"]["ammo"][0] == 35 and fired["player"]["hits"] == 1
    assert fired["effects"]["particles"] and fired["player"]["kick"] > 0
    if touch:
        click("#pulse")
        click("#aim")
    else:
        page.keyboard.press("e")
        page.mouse.down(button="right")
    pulse = step(page, 207)
    assert pulse["player"]["aim"] > .85 and pulse["player"]["pulse"] > 9
    assert pulse["camera"] == "first"
    assert pulse["player"]["x"] == 0 and pulse["player"]["z"] == -12
    if touch:
        click("#aim")
        click("#dodge")
    else:
        page.mouse.up(button="right")
        page.keyboard.press("Space")
    assert step(page, 250)["player"]["z"] > -9
    if touch:
        click("#ammoView")
    else:
        page.keyboard.press("2")
    assert step(page, 320)["player"]["gun"] == "M4A1"
    if touch:
        click("#pause")
    else:
        page.keyboard.press("p")
    paused = state(page)
    assert paused["mode"] == "paused"
    assert page.evaluate("audioFX.score.gate===null")
    assert step(page, 1300)["time"] == paused["time"]
    click("#resume")
    assert step(page, 100)["mode"] == "play"
    assert page.evaluate("!!audioFX.score.gate")
    page.keyboard.press("m")
    assert step(page, 25)["muted"] and page.evaluate("audioFX.score.gate===null")
    page.keyboard.press("m")
    assert not step(page, 25)["muted"] and page.evaluate("!!audioFX.score.gate")
    if touch:
        page.set_viewport_size({"width": 390, "height": 844})
        step(page, 240)
        assert page.evaluate("Math.abs(scene.r.aspect-innerWidth/innerHeight)<.006")
        assert page.evaluate("document.querySelector('.wavePanel').getBoundingClientRect().right <= document.querySelector('.rightHud').getBoundingClientRect().left")
        for selector in ("#stick", "#fire", "#pause", "#pulse", "#life", "#ammoView"):
            box = page.locator(selector).bounding_box()
            assert box and box["x"] >= 0 and box["y"] >= 0
            assert box["x"] + box["width"] <= 390 and box["y"] + box["height"] <= 844
    if touch:
        click("#cycleCam")
        click("#cycleLock")
        click("#cycleAuto")
    else:
        page.keyboard.press("v")
        page.keyboard.press("g")
        page.keyboard.press("h")
    assisted = step(page, 1200)
    auto = assisted["targeting"]
    assert auto["assisted"] and auto["auto"] and auto["mode"] == "head"
    assert assisted["camera"] == "first"
    assert assisted["player"]["shots"] > 1
    if touch:
        click("#cycleLock")
        assert step(page, 50)["targeting"]["mode"] == "body"
        click("#cycleAuto")
        click("#cycleCam")
    else:
        page.keyboard.press("g")
        assert step(page, 50)["targeting"]["mode"] == "body"
        page.keyboard.press("h")
        page.keyboard.press("v")
        page.keyboard.press("t")
        assert step(page, 350)["player"]["inspecting"] > .5
        page.keyboard.press("t")
    s = step(page, 100)
    assert not s["targeting"]["auto"]
    assert s["targeting"]["target"] is None and s["camera"] == "shoulder"
    if touch:
        click("#cycleLock")
        click("#pause")
    else:
        page.keyboard.press("g")
        page.keyboard.press("p")
    click("#exit")
    click("#survive")
    click('[data-lock="head"]')
    click("#autoFire")
    click("#start")
    wave = step(page, 18500)
    assert wave["kills"] == 18 and wave["headshots"] >= 12, wave["targeting"]
    assert wave["mode"] == "upgrade" and wave["bestChain"] >= 5
    click("#cards button:first-child")
    assert step(page, 450)["wave"] == 2
    if touch:
        click("#pause")
    else:
        page.keyboard.press("p")
    click("#exit")
    click("#surge")
    click("#armory")
    click("[data-gun='3']")
    click("#acceptGun")
    click("#start")
    first=step(page,300)
    assert first["player"]["gun"]=="加特林" and first["player"]["shots"]==0
    assert first["live"]==44 and 0<first["player"]["spool"]<.46
    burst=step(page,900)
    assert burst["player"]["shots"]>=5 and burst["player"]["spool"]==1
    assert step(page,26000)["kills"] == 72
    assert state(page)["mode"] == "upgrade"
    assert page.evaluate("!localStorage.getItem('frostfire.progress.v1')")
    assert page.evaluate("scene.r.gl.getError()") == 0 and not errors, errors
    ctx.close()
    print("PASS", "touch / HTTP" if touch else "desktop / file", "WebGL, 4 weapons, music, agents, locks, camera, ADS, pulse, dash, classic and surge")


def lobby_round(browser, url, local):
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            has_touch=True, offline=local)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if "/api/" in r.url else None)
    page.goto(url)
    assert page.title() == "霜火 · 游戏大厅"
    assert page.evaluate("document.images.length===2 && [...document.images].every(i=>i.naturalWidth>0)")
    for width, height in ((320, 568), (390, 844), (844, 390), (1366, 768)):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("""() => document.body.scrollWidth<=innerWidth &&
           [...document.querySelectorAll('main a:not([hidden])')].every(el=>{
              const rect=el.getBoundingClientRect()
              return rect.bottom<=innerHeight+1 && rect.left>=0 && rect.right<=innerWidth+1 &&
                     el.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))
            })"""), (width, height)
    assert not errors, errors
    assert page.is_hidden("#squadLink") == local
    if not local:
        assert page.get_attribute("#squadLink", "href") == "/3d/#squad"
    page.tap("#siege")
    page.wait_for_url("**/Frostfire-3D.html" if local else "**/3d/", timeout=12000)
    page.go_back()
    page.keyboard.press("1")
    page.wait_for_url("**/Frostfire-Save.html" if local else "**/dungeon/", timeout=12000)
    assert "霜火地牢" in page.title()
    page.context.close()
    print("PASS lobby, both games, keyboard and mobile", "file" if local else "HTTP")


def main():
    subprocess.run(["node", ROOT / "tests/siege.cjs"], check=True, timeout=90)
    with tempfile.TemporaryDirectory(prefix=".frostfire-tests-", dir=ROOT) as tmp:
        root = Path(tmp)
        classic = build(root)
        siege = root / "Frostfire-3D.html"
        game = siege.read_bytes()
        assert b'<script src=' not in game and game.count(b'data:image/webp;base64,') == 12
        with sync_playwright() as pw, service(root) as url:
            assert urlopen(url, timeout=10).read() == (root / "Frostfire-Lobby.html").read_bytes()
            for route in ("/dungeon/", "/dungeon", "/dungeon/index.html", "/Frostfire-Save.html"):
                assert urlopen(url + route, timeout=10).read() == classic
            for route in ("/3d", "/3d/", "/3d/index.html", "/Frostfire-3D.html"):
                assert urlopen(url + route, timeout=10).read() == game
            head = urlopen(Request(url + "/3d/", method="HEAD"), timeout=10)
            assert not head.read() and int(head.headers["Content-Length"]) == len(game)
            assert api(url, "", path="/3d/combat.js")[0] == 404
            print("PASS independent routes, original page and packaged offline 3D game")
            subprocess.run(["node", ROOT / "tests/zone.mjs", root, url], check=True, timeout=70)
            browser = pw.chromium.launch(executable_path=CHROMIUM,
                                         args=["--enable-unsafe-swiftshader", "--no-proxy-server"])
            try:
                loading_screen(browser, game)
                lobby_round(browser, (root / "Frostfire-Lobby.html").as_uri(), True)
                lobby_round(browser, url, False)
                browser_round(browser, siege.as_uri(), False)
                browser_round(browser, url + "/3d/", True)
                browser_squad(browser, url)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
