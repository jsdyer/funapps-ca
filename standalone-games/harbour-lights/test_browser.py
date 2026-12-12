"""Play the built Harbour Lights game in Chromium.

Start an HTTP server for dist, then run:
    python standalone-games/harbour-lights/test_browser.py http://localhost:8000
The same check accepts the published site origin. Set CHROMIUM_PATH to use a
system Chromium and BROWSER_PROXY if the published site needs a proxy.
"""
import argparse
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


# These three official patterns are selected by taking the first light in each
# difficulty group. Durations include the final dark interval.
ROUNDS = (
    ("Peggy's Point", "atl-487", (1500, 3500)),
    ("Alarm Rock", "pac-294", (500, 1000, 500, 4000)),
    ("Cape George", "atl-892", (1000, 2000, 1000, 2000, 1000, 5000)),
)


def activate(page, selector):
    button = page.locator(selector)
    expect(button).to_be_enabled()
    button.focus()
    page.keyboard.press("Enter")


def watch(page, pattern):
    activate(page, "#hl-watch")
    game = page.locator("#hl-game")
    expect(game).to_have_attribute("data-state", "watch")
    page.clock.run_for(700)
    expect(game).to_have_attribute("data-lit", "on")
    expect(page.locator("#hl-flash")).to_have_text("Light on")
    steady = page.locator("#hl-steady").is_checked()
    expect(page.locator(".lamp")).to_have_css("opacity", "0" if steady else "1")
    page.clock.run_for(pattern[0])
    expect(game).to_have_attribute("data-lit", "off")
    expect(page.locator(".lamp")).to_have_css("opacity", "0")
    page.clock.run_for(sum(pattern) - pattern[0] + 100)
    expect(game).to_have_attribute("data-state", "ready")
    expect(page.locator("#hl-dial")).to_be_visible()
    expect(page.locator("#hl-pattern span[data-lit=on]")).to_have_count(len(pattern) // 2)


def send_pattern(page, pattern, input_method):
    key = page.locator("#hl-key")
    expect(key).to_be_enabled()
    key.focus()
    box = key.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    session = None
    if input_method == "touch":
        session = page.context.new_cdp_session(page)
    elif input_method == "mouse":
        page.mouse.move(x, y)
    try:
        for i, duration in enumerate(pattern[:-1]):
            if i % 2 == 0:
                if session:
                    session.send("Input.dispatchTouchEvent", {
                        "type": "touchStart", "touchPoints": [{"x": x, "y": y}],
                    })
                elif input_method == "mouse":
                    page.mouse.down()
                else:
                    page.keyboard.down("Space")
                expect(page.locator("#hl-game")).to_have_attribute("data-state", "record")
                page.clock.run_for(duration)
                if session:
                    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                elif input_method == "mouse":
                    page.mouse.up()
                else:
                    page.keyboard.up("Space")
            else:
                page.clock.run_for(duration)
    finally:
        if session:
            session.detach()
    expect(page.locator("#hl-game")).to_have_attribute("data-state", "result")


def check_result(page, name, record_id, perfect):
    expect(page.locator("#hl-result")).to_be_visible()
    expect(page.locator("#hl-name")).to_contain_text(name)
    score = page.locator("#hl-score").inner_text()
    assert score.endswith("%")
    percentage = int(score[:-1])
    assert percentage == 100 if perfect else 0 <= percentage < 100, score
    assert page.locator("#hl-record").get_attribute("href") == (
        f"https://coolcode.ca/lightkeeper/records/{record_id}/"
    )
    source = urlsplit(page.locator("#hl-original").get_attribute("href"))
    assert source.hostname == "notmar.gc.ca" and "/list-lights/" in source.path
    assert source.fragment.startswith(":~:text="), source
    expect(page.locator("#hl-data")).not_to_be_empty()
    assert page.locator("#hl-reference > *").count() and page.locator("#hl-attempt > *").count()


def play_session(browser, url, mobile, use_proxy):
    context = browser.new_context(
        viewport={"width": 360 if mobile else 1200, "height": 850},
        is_mobile=mobile, has_touch=mobile, reduced_motion="reduce" if mobile else "no-preference",
        ignore_https_errors=use_proxy,
    )
    errors = []
    try:
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("https://cloud.umami.is/**", lambda route: route.abort())
        page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async text => { window.challengeText = text; } }
        })""")
        page.add_init_script("Math.random = () => 0;")
        page.clock.install(time="2026-12-01T12:00:00Z")
        page.clock.pause_at("2026-12-01T12:01:00Z")
        response = page.goto(url)
        assert response.ok, (url, response.status)
        game = page.locator("#hl-game")
        expect(game).to_have_attribute("data-state", "idle")
        robots = page.locator("meta[name=robots]")
        assert all("noindex" not in (tag.get_attribute("content") or "").lower() for tag in robots.all())
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if mobile:
            expect(page.locator("#hl-steady")).to_be_checked()
            expect(game).to_have_attribute("data-steady", "true")
        else:
            expect(page.locator("#hl-steady")).not_to_be_checked()

        for index, (name, record_id, pattern) in enumerate(ROUNDS):
            expect(page.locator("#hl-round")).to_contain_text(f"{index + 1} of 3")
            watch(page, pattern)
            if index == 0:
                send_pattern(page, (200, 3500), "touch" if mobile else "keyboard")
                check_result(page, name, record_id, perfect=False)
                watch(page, pattern)
            send_pattern(page, pattern, "touch" if mobile else ("mouse" if index == 1 else "keyboard"))
            check_result(page, name, record_id, perfect=True)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            activate(page, "#hl-next")
        expect(game).to_have_attribute("data-state", "complete")
        expect(page.locator("#hl-prompt")).to_contain_text("average: 100%")
        activate(page, "#hl-share")
        challenge = page.evaluate("window.challengeText")
        assert "100%" in challenge and challenge.endswith("#watch=atl-487,pac-294,atl-892")
        expect(page.locator("#hl-copied")).to_have_text("Challenge copied.")
        activate(page, "#hl-retry")
        expect(page.locator("#hl-prompt")).to_contain_text("Challenge watch")
        # A link opens on the same deck, even if the random choice changes.
        page.add_init_script("Math.random = () => 0.99;")
        page.goto(url + "#watch=atl-487,pac-294,atl-892")
        page.reload()
        expect(page.locator("#hl-prompt")).to_contain_text("Challenge watch")
        expect(page.locator("#hl-time")).to_contain_text("5 s")
        activate(page, "#hl-watch")
        page.clock.run_for(5900)
        page.locator("#hl-guide").uncheck()
        expect(page.locator("#hl-dial")).to_be_hidden()
        page.locator("#hl-key").focus()
        page.keyboard.down("Space")
        page.clock.run_for(700)
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        page.keyboard.up("Space")
        expect(game).to_have_attribute("data-state", "idle")
        expect(game).to_have_attribute("data-lit", "off")
        expect(page.locator("#hl-key")).to_have_attribute("aria-pressed", "false")
        assert not errors, errors
        expect(page.locator("#hl-round")).to_contain_text("1 of 3")
        expect(page.locator("#hl-result")).to_be_hidden()
    finally:
        context.close()


def check_lookout_and_log(browser, url, use_proxy, storage_blocked=False):
    """Play today's three identifications, revisit a station and check its best echo."""
    context = browser.new_context(viewport={"width": 375, "height": 667}, is_mobile=True, has_touch=True, ignore_https_errors=use_proxy)
    if storage_blocked:
        context.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw Error('blocked')}})")
    try:
        page = context.new_page()
        page.route("https://cloud.umami.is/**", lambda route: route.abort())
        page.clock.install(time="2026-12-01T12:00:00Z")
        page.clock.pause_at("2026-12-01T12:01:00Z")
        page.goto(url)
        launch = page.locator("#hl-watch").bounding_box()
        assert launch["y"] + launch["height"] <= 667, launch
        deck = page.evaluate("""async () => {
            const {lights} = await import('./signals.mjs');
            const {dailyWatch} = await import('./keeper.mjs');
            return dailyWatch(lights, '2026-12-01').map(({name, colour, period}) => ({name, colour, period}));
        }""")
        activate(page, "#hl-lookout")
        for i, light in enumerate(deck):
            activate(page, "#hl-watch")
            page.clock.run_for(690)
            expect(page.locator("#hl-dial")).to_be_hidden()
            expect(page.locator("#hl-flash")).to_have_text(light["colour"] + " light")
            page.clock.run_for(light["period"] * 1000)
            options = page.locator("#hl-choices button")
            expect(options).to_have_count(3)
            if i == 0:
                # Replays before answering preserve the same choices.
                names = options.all_text_contents()
                activate(page, "#hl-watch")
                page.clock.run_for(800 + light["period"] * 1000)
                assert names == options.all_text_contents()
                wrong = next(option for option in options.all() if option.locator("strong").inner_text() != light["name"])
                wrong.click()
                expect(page.locator("#hl-score")).to_have_text("Missed")
            else:
                options.filter(has=page.get_by_text(light["name"], exact=True)).click()
                expect(page.locator("#hl-score")).to_have_text("Identified")
            expect(page.locator("#hl-field-note")).not_to_be_empty()
            expect(page.locator("#hl-attempt-row")).to_be_hidden()
            activate(page, "#hl-next")
        expect(page.locator("#hl-prompt")).to_contain_text("2 of 3 identified")
        expect(page.locator("#hl-progress")).to_have_text("0/8 echoed · 2/8 identified")
        page.locator("#hl-log-link").click()
        expect(page.locator(".station-card")).to_have_count(8)
        station = page.locator(".station-card").filter(has=page.get_by_role("heading", name="Peggy's Point"))
        station.get_by_role("button").click()
        page.clock.run_for(5900)
        send_pattern(page, (1500,3500), "keyboard")
        check_result(page, "Peggy's Point", "atl-487", True)
        expect(station).to_contain_text("Best echo 100%")
        watch(page, (1500,3500))
        send_pattern(page, (100,3500), "keyboard")
        expect(station).to_contain_text("Best echo 100%")
        activate(page, "#hl-next")
        expect(page.locator("#hl-round")).to_have_text("Round 1 of 3")
        page.reload()
        expected = "0/8 echoed · 0/8 identified" if storage_blocked else "1/8 echoed · 2/8 identified"
        expect(page.locator("#hl-progress")).to_have_text(expected)
    finally:
        context.close()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", help="Site origin or published /play/harbour-lights/ URL")
    parser.add_argument("--game-url", action="store_true", help="Treat base as the exact game URL")
    args = parser.parse_args()
    url = args.base.rstrip("/") + "/"
    if not args.game_url and not url.endswith("/play/harbour-lights/"):
        url += "play/harbour-lights/"
    proxy = os.environ.get("BROWSER_PROXY")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"), proxy={"server": proxy} if proxy else None,
        )
        try:
            for mobile in (False, True):
                play_session(browser, url, mobile, bool(proxy))
            check_lookout_and_log(browser, url, bool(proxy))
            check_lookout_and_log(browser, url, bool(proxy), storage_blocked=True)
            offline = browser.new_context(java_script_enabled=False, ignore_https_errors=bool(proxy))
            page = offline.new_page()
            page.goto(url)
            expect(page.locator("noscript a[href='https://coolcode.ca/lightkeeper/']")).to_be_visible()
            offline.close()
        finally:
            browser.close()
    print("Harbour Lights passed keyboard, pointer, touch, reduced-motion and source-link checks.")


if __name__ == "__main__":
    main()
