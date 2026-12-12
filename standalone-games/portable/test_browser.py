"""Exercise five local releases with an isolated copy of the published assets."""

import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil
import sys
import tempfile
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from scripts.game_favicons import apply_favicons
from scripts.portable_games import copy_assets, PORTABLE


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def hold(page, key, ms):
    page.keyboard.down(key)
    page.wait_for_timeout(ms)
    page.keyboard.up(key)


def play(page, slug):
    if slug == "harbour-donair":
        page.get_by_test_id("start").click()
        action = page.get_by_test_id("action-primary")
        expect(action).to_be_in_viewport(ratio=0.99)
        hold(page, "Space", 1300)
        expect(action).to_contain_text("Lay a slice")
        expect(action).to_be_in_viewport(ratio=0.99)
        action.click()
        expect(action).to_contain_text("1/6")
        page.get_by_role("button", name="Pause").click()
        page.get_by_test_id("resume").click()
    elif slug == "harbour-candlepin":
        page.get_by_role("button", name="Let's bowl").click()
        assert page.locator("canvas").bounding_box()["height"] >= 100
        hold(page, "Space", 460)
        frame = page.locator('[aria-label^="Frame 1, "]')
        expect(frame).not_to_have_attribute("aria-label", "Frame 1, not bowled", timeout=7000)
    elif slug == "parking-scramble":
        assert page.locator("h1").bounding_box()["y"] >= 0
        page.get_by_role("button", name=re.compile("Moraine Lake")).click()
        page.get_by_role("button", name="Start the scramble").click()
        expect(page.locator("body")).to_contain_text(re.compile("Moraine Lake", re.I))
        hold(page, "w", 550)
        page.keyboard.press("Space")
        page.keyboard.press("Escape")
        page.get_by_role("button", name="Keep going").click()
    elif slug == "last-spot":
        page.get_by_role("button", name="Start", exact=True).click()
        page.keyboard.down("w")
        page.wait_for_function("window.__controlsTest.getSpeed() > 0")
        page.keyboard.up("w")
        page.get_by_role("button", name="Pause").click()
        page.get_by_role("button", name="Resume").click()
    elif slug == "pepperoni-rain":
        page.wait_for_timeout(3000)
        demo = page.evaluate("window.__pepperoni.get()")
        assert demo["mode"] == "auto" and demo["lives"] == 3 and demo["score"] == 0
        hold(page, "ArrowLeft", 370)
        active = page.evaluate("window.__pepperoni.get()")
        assert active["mode"] == "keys" and active["bagX"] < active["width"] / 2
        page.locator("canvas").click()
        page.wait_for_function("window.__pepperoni.get().mode === 'pointer'")


def exercise(browser, base, w, h):
    issues = []
    page = browser.new_page(
        viewport={"width": w, "height": h},
        has_touch=w < 800, is_mobile=w < 800,
        reduced_motion="reduce" if w == 320 else "no-preference",
    )
    page.set_default_timeout(5000)
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on("response", lambda response: issues.append(response.url) if response.status >= 400 else None)
    page.on("request", lambda request: issues.append(request.url) if not request.url.startswith(base) else None)
    for slug in sorted(PORTABLE):
        print(w, h, slug, flush=True)
        page.goto(base + "play/" + slug + "/")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(350)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        play(page, slug)
        assert not issues, issues
    page.close()


def main():
    with tempfile.TemporaryDirectory() as site:
        for slug in PORTABLE:
            path = Path(site) / "play" / slug
            shutil.copytree(ROOT / "standalone-games" / slug / "web", path)
            copy_assets(slug, path)
            apply_favicons(slug, path)
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=site)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            base = f"http://127.0.0.1:{server.server_port}/"
            try:
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
                    for size in ((320, 510), (375, 610), (1280, 760)):
                        exercise(browser, base, *size)
                    browser.close()
            finally:
                server.shutdown()


if __name__ == "__main__":
    main()
