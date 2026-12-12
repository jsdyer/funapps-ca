"""Play the timed game and the complete tour in the built arcade frame.

From the repository root, serve dist locally, then run
    python standalone-games/jellybean-row/test_browser.py http://localhost:8000
Set CHROMIUM_PATH to use a system Chromium. Append --miniature to exercise
the 3D view and live transitions with software WebGL.
"""
import os
import sys

from playwright.sync_api import expect, sync_playwright


def play(browser, base, size, touch, miniature=False):
    width, height = size
    context = browser.new_context(
        viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch,
        reduced_motion="reduce" if touch else "no-preference",
    )
    errors = []
    try:
        page = context.new_page()
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(12000 if miniature else 3500)
        page.route("https://cloud.umami.is/**", lambda route: route.abort())
        page.route("https://fonts.**", lambda route: route.abort())
        page.clock.install(time="2026-12-12T12:00:00Z")
        page.clock.pause_at("2026-12-12T12:01:00Z")
        page.goto(base.rstrip("/") + "/play/jellybean-row/" + ("?view=miniature" if miniature else ""))
        game = page.locator("#fa-frame").element_handle().content_frame()
        page.clock.run_for(50)
        assert game.evaluate("document.documentElement.scrollWidth <= innerWidth")
        state = lambda: game.evaluate("window.__jellybean.state")
        def press(button):
            button.tap() if touch else button.click()

        def paint(i, wrong=False):
            s = state()
            tin = s["palette"].index(s["houses"][i]["target"])
            if wrong:
                tin = (tin + 1) % len(s["palette"])
            house = game.locator(".jb-house").nth(i)
            if touch:
                press(game.locator(".jb-pot").nth(tin))
                press(house)
            else:
                page.keyboard.press(str(tin+1))
                page.keyboard.press("qwert"[i])

        if miniature:
            expect(game.locator(".jb-model")).to_be_visible(timeout=12000)
            expect(page.locator('[data-view-switch="miniature"]')).to_have_attribute("aria-pressed", "true")
        expect(game.locator(".jb-icon").last).to_be_hidden()
        press(game.get_by_role("button", name="Paint the row", exact=False))
        page.clock.run_for(60)
        assert state()["selected"] is None
        if miniature:
            press(game.locator(".jb-pot").first)
            stored = state()
            press(page.locator('[data-view-switch="original"]'))
            expect(game.locator(".jb-model")).to_have_count(0)
            assert state() == stored
            press(page.locator('[data-view-switch="miniature"]'))
            expect(game.locator(".jb-model")).to_be_visible()
            assert state() == stored
        # A missed street must not award points or count as a cleared row.
        page.clock.fast_forward(14000)
        s = state()
        assert s["missed"] == 1 and s["rowsCleared"] == 0 and s["score"] == 0, s
        press(game.get_by_role("button", name="Pause"))
        paused = state()["timeLeft"]
        page.clock.fast_forward(2000)
        assert state()["timeLeft"] == paused
        press(game.get_by_role("button", name="Keep painting"))
        for i, house in enumerate(s["houses"]):
            if house["target"]:
                paint(i)
        s = state()
        assert s["rowsCleared"] == s["perfectRows"] == 1, s
        assert abs(s["timeLeft"] - paused - 4) < .05, s
        page.clock.fast_forward(90000)
        expect(game.get_by_role("button", name="Paint again")).to_be_visible()
        best = state()["best"]
        assert best > 0
        press(game.get_by_role("button", name="Change mode"))
        press(game.get_by_role("button", name="Tour 10 streets", exact=False))
        page.clock.fast_forward(90000)
        assert state()["tour"] and state()["missed"] == 0
        streets = set()
        for row in range(10):
            page.clock.run_for(50)
            s = state()
            streets.add(s["street"])
            assert s["rowsCleared"] == row
            assert len(set(h["target"] for h in s["houses"] if h["target"])) >= 2
            assert game.evaluate("""() => [...document.querySelectorAll('.jb-pot,.jb-house:not([hidden])')].every(b => {
              const {left, right, top, bottom} = b.getBoundingClientRect();
              return left >= 0 && top >= 0 && right <= innerWidth + .1 && bottom <= innerHeight + .1;
            })""")
            for i, house in enumerate(s["houses"]):
                if not house["target"]:
                    continue
                if row == 0 and state()["rowMistakes"] == 0:
                    paint(i, wrong=True)
                    assert state()["rowMistakes"] == 1
                paint(i)
                assert state()["houses"][i]["locked"]
            page.clock.fast_forward(800)
        assert len(streets) == 10 and state()["perfectRows"] == 9
        assert state()["best"] == best
        expect(game.get_by_role("heading", name="Tour complete!")).to_be_visible()
        press(game.get_by_role("button", name="Tour again"))
        page.clock.run_for(50)
        assert state()["tour"] and state()["rowsCleared"] == 0
        page.locator("[data-open-tips]").click()
        assert state()["paused"]
        assert not errors, errors
    finally:
        context.close()


def main():
    with sync_playwright() as pw:
        miniature = "--miniature" in sys.argv
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"),
            args=["--enable-unsafe-swiftshader"] if miniature else [],
        )
        for size, touch in [((1280, 800), False), ((375, 667), True), ((667, 375), True)]:
            play(browser, sys.argv[1], size, touch, miniature)
        browser.close()
    print("Jellybean Row passed timing, scoring, pause, tour, keyboard and touch checks.")


if __name__ == "__main__":
    main()
