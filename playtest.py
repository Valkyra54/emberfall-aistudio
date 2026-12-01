#!/usr/bin/env python3
"""EMBERFALL rebuild playtest + staged screenshots.

Real inputs only for gathering (mouse clicks on nodes, keyboard for the
craft modal and the beacon). The __emberfall debug hook is used for test
acceleration (teleport next to a node, grant resources, jump the clock) —
never to fake a mechanic: every gather still goes through the click path,
every craft through the modal button, the beacon through the E key.
"""
import json
import os
import subprocess
import sys
import time

WORKDIR = "/home/hatch/workspace/makefun/emberfall-aistudio"
CHROME = "/home/hatch/workspace/tools/playwright/browsers/chromium-1255/chrome-linux/chrome"
BASE = "http://localhost:8080"

failures = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    if not ok:
        failures.append(name)


def main():
    from playwright.sync_api import sync_playwright

    server = subprocess.Popen(
        ["node", "serve.ts", "--port", "8080"],
        cwd=WORKDIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(30):
            try:
                import urllib.request

                urllib.request.urlopen(BASE + "/", timeout=1)
                break
            except Exception:
                time.sleep(0.3)
        else:
            print("FAIL server did not come up")
            return 1

        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=CHROME, args=["--no-sandbox", "--disable-gpu"]
            )
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            console_errors = []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(str(e)))

            # ---- load + title screen ----
            page.goto(BASE + "/?seed=7")
            page.wait_for_timeout(1200)
            check("page loads, canvas present", page.locator("#ef-canvas").count() == 1)
            check("title screen visible", page.locator("#ef-title").is_visible())
            check("title shows EMBERFALL", "EMBERFALL" in page.locator("#ef-title").inner_text())

            # ---- start with Enter ----
            page.keyboard.press("Enter")
            page.wait_for_timeout(600)
            hud = page.evaluate("window.__emberfall.hud()")
            check("game starts, HUD visible", page.locator("#ef-hud").is_visible())
            check("day 1, full bars", hud["day"] == 1 and hud["hp"] == 100 and hud["hunger"] == 100,
                  f"day={hud['day']} hp={hud['hp']} hunger={hud['hunger']}")

            # ---- genuine gathering: click a tree, then a rock ----
            def nearest_node(kind):
                return page.evaluate(
                    """(kind) => {
                      const w = window.__emberfall.world;
                      let best = null, bd = 1e9;
                      for (const n of w.nodes) {
                        if (n.kind !== kind || n.depleted) continue;
                        const d = Math.hypot(n.x - w.player.x, n.y - w.player.y);
                        if (d < bd) { bd = d; best = n; }
                      }
                      return best ? {id: best.id, x: best.x, y: best.y} : null;
                    }""",
                    kind,
                )

            def screen_pos(wx, wy):
                cam = page.evaluate(
                    """() => { const w = window.__emberfall.world;
                      return {x: w.camera.x, y: w.camera.y}; }"""
                )
                # Inverse of the renderer's zoom transform (CAMERA_ZOOM 1.75):
                # screen = (world - camera) * ZOOM + viewport centre.
                return ((wx - cam["x"]) * 1.75 + 640, (wy - cam["y"]) * 1.75 + 360)

            def click_gather(kind, clicks):
                # Re-find the nearest node before every click: a node depletes
                # after 3 hits, so a fixed target would waste later clicks.
                for _ in range(clicks):
                    node = nearest_node(kind)
                    assert node, f"no {kind} node found"
                    page.evaluate(
                        """(n) => { window.__emberfall.teleport(n.x - 60, n.y); }""", node
                    )
                    page.wait_for_timeout(250)
                    sx, sy = screen_pos(node["x"], node["y"])
                    page.mouse.click(sx, sy)
                    page.wait_for_timeout(650)
                return page.evaluate("window.__emberfall.hud()")

            hud = click_gather("tree", 3)
            check("click-gather tree: wood increases", hud["wood"] >= 3, f"wood={hud['wood']}")
            floats = page.evaluate("window.__emberfall.world.floats.length")
            hud = click_gather("rock", 3)
            check("click-gather rock: stone increases", hud["stone"] >= 3, f"stone={hud['stone']}")

            # ---- craft via the real modal ----
            page.keyboard.press("c")
            page.wait_for_timeout(400)
            check("craft modal opens", page.locator("#ef-craft").is_visible())
            check("modal lists 5 recipes", page.locator(".ef-recipe").count() == 5)
            page.click('[data-craft="axe"]')
            page.wait_for_timeout(300)
            hud = page.evaluate("window.__emberfall.hud()")
            check("axe crafted via modal button", hud["made"]["axe"] is True,
                  f"wood={hud['wood']} stone={hud['stone']}")
            # M2: campfire now costs 6 wood + 4 stone — the modal must show
            # the new cost, and it must still be affordable by real clicks
            # well before dark (winnability is the priority, not the tax).
            fire_row = page.locator(".ef-recipe").nth(1).inner_text()
            check("campfire cost is 6 wood + 4 stone", "6 Wood" in fire_row and "4 Stone" in fire_row,
                  fire_row.replace("\n", " / ")[:90])
            # The modal swallows canvas clicks while open: close it to
            # gather, then reopen it to craft the fire.
            page.keyboard.press("c")
            page.wait_for_timeout(300)
            hud = click_gather("tree", 5)
            hud = click_gather("rock", 2)
            check("real clicks afford the new campfire cost",
                  hud["wood"] >= 6 and hud["stone"] >= 4,
                  f"wood={hud['wood']} stone={hud['stone']}")
            page.keyboard.press("c")
            page.wait_for_timeout(300)
            cycle_before_fire = page.evaluate("window.__emberfall.world.cycle")
            page.click('[data-craft="fire"]')
            page.wait_for_timeout(300)
            hud = page.evaluate("window.__emberfall.hud()")
            check("campfire crafted via modal (real clicks only)",
                  hud["made"]["fire"] is True and hud["fireBuilt"] and hud["fireLit"])
            check("campfire affordable well before dark",
                  cycle_before_fire < 60, f"cycle={cycle_before_fire:.1f}s of 90s")
            # grant the rest so the full chain can be exercised through the UI
            page.evaluate("window.__emberfall.grant(30, 20, 5)")
            for rid in ["torch", "fence", "beacon"]:
                page.click(f'[data-craft="{rid}"]')
                page.wait_for_timeout(250)
            hud = page.evaluate("window.__emberfall.hud()")
            check("full chain crafted via modal", all(hud["made"].values()), str(hud["made"]))
            check("campfire built and lit", hud["fireBuilt"] and hud["fireLit"])
            page.keyboard.press("c")
            page.wait_for_timeout(300)
            check("craft modal closes", not page.locator("#ef-craft").is_visible())

            # ---- L1: dusk banner in the last 10 s of daylight ----
            page.evaluate("window.__emberfall.setCycle(82)")
            page.wait_for_timeout(300)
            check("dusk banner shows in last 10s of daylight",
                  page.locator("#ef-dusk").is_visible())
            page.evaluate("window.__emberfall.setCycle(30)")
            page.wait_for_timeout(300)
            check("dusk banner hides earlier in the day",
                  not page.locator("#ef-dusk").is_visible())

            # ---- night falls naturally: wolves spawn, darkness reads ----
            page.evaluate("window.__emberfall.setCycle(89.5)")
            page.wait_for_timeout(2500)
            night = page.evaluate(
                """() => { const w = window.__emberfall.world;
                  return {night: w.night, alpha: w.nightAlpha, wolves: w.wolves.length}; }"""
            )
            check("night falls, wolves spawn", night["night"] and night["wolves"] == 3,
                  f"night={night['night']} wolves={night['wolves']} alpha={night['alpha']:.2f}")
            check("player safe in firelight at night",
                  page.evaluate("window.__emberfall.world.player.inLight") is True)
            page.wait_for_timeout(2000)
            hud = page.evaluate("window.__emberfall.hud()")
            check("no darkness drain inside firelight", hud["hp"] >= 99, f"hp={hud['hp']}")

            # ---- day/night clock advances in real time ----
            c0 = page.evaluate("window.__emberfall.world.cycle")
            page.wait_for_timeout(3000)
            c1 = page.evaluate("window.__emberfall.world.cycle")
            check("clock advances in real time", 2.0 < c1 - c0 < 4.5, f"{c0:.1f} -> {c1:.1f}")

            # ---- victory: day 5, E at the beacon ----
            page.evaluate("window.__emberfall.setDay(5)")
            page.evaluate(
                """() => { const w = window.__emberfall.world;
                  window.__emberfall.teleport(w.camp.beaconX, w.camp.beaconY + 60); }"""
            )
            page.wait_for_timeout(300)
            page.keyboard.press("e")
            page.wait_for_timeout(700)
            end_visible = page.locator("#ef-end").is_visible()
            end_text = page.locator("#ef-end").inner_text() if end_visible else ""
            check("RESCUED screen on beacon light", end_visible and "RESCUED" in end_text,
                  end_text[:80].replace("\n", " / "))
            check("phase is victory",
                  page.evaluate("window.__emberfall.world.phase") == "victory")

            # ---- second run: fresh game, gather again, no errors ----
            page.goto(BASE + "/?seed=11")
            page.wait_for_timeout(1000)
            page.keyboard.press("Enter")
            page.wait_for_timeout(500)
            hud = click_gather("tree", 3)
            check("second run gathers wood", hud["wood"] >= 3, f"wood={hud['wood']}")
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            check("pause modal opens", page.locator("#ef-pause").is_visible())
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            check("pause modal closes", not page.locator("#ef-pause").is_visible())

            check("zero console errors across both runs", len(console_errors) == 0,
                  "; ".join(console_errors[:3]))

            # ---- staged screenshots ----
            shots = json.load(open(os.path.join(WORKDIR, "shots.json")))
            os.makedirs(os.path.join(WORKDIR, "screenshots"), exist_ok=True)
            for shot in shots:
                page.goto(BASE + "/" + shot["query"])
                page.wait_for_timeout(1600)
                path = os.path.join(WORKDIR, "screenshots", shot["name"])
                page.screenshot(path=path, type="jpeg", quality=82)
                size = os.path.getsize(path)
                check(f"shot {shot['name']} <= 256 KiB", size <= 262144, f"{size} B")
                print(f"      {shot['name']}: {size} B")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    print()
    if failures:
        print(f"FAILED: {len(failures)} — {failures}")
        return 1
    print("ALL PLAYTEST CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
