"""Play Yesterday’s Internet with keyboard and touch in Chromium.

Run with the FunApps site origin or the full published game URL. Use
CHROMIUM_PATH to select a system Chromium and BROWSER_PROXY if required.
"""
import argparse
import os
import re
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


def card(page, field, index):
    return page.locator(f"#yi-{field}-{index}")


def context_for(browser, mobile, use_proxy):
    return browser.new_context(
        viewport={"width": 360 if mobile else 1200, "height": 820},
        is_mobile=mobile,
        has_touch=mobile,
        ignore_https_errors=use_proxy,
    )


def play_series(browser, game_url, mobile, use_proxy):
    context = context_for(browser, mobile, use_proxy)
    errors = []
    try:
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("""
          Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
            writeText: async text => { window.copiedChallenge = text; },
          }});
        """)
        challenge = "north-shore_7"
        response = page.goto(f"{game_url}?challenge={challenge}")
        assert response.ok, (response.status, response.url)
        state = page.locator("#yi-game")
        expect(state).to_have_attribute("data-state", "choose")
        # Derive the answer independently of the game's selection and scoring code.
        records = page.evaluate("async () => (await import('./records.mjs')).records")
        by_title = {record["title"]: record for record in records}
        initial_titles = [card(page, "title", index).inner_text() for index in (0, 1)]
        page.reload()
        expect(card(page, "title", 0)).to_have_text(initial_titles[0])
        expect(card(page, "title", 1)).to_have_text(initial_titles[1])
        seen = set()
        for turn in range(5):
            expect(state).to_have_attribute("data-state", "choose")
            expect(page.locator("#yi-round")).to_contain_text(str(turn + 1))
            pair = []
            for index in (0, 1):
                expect(card(page, "pick", index)).to_be_enabled()
                expect(card(page, "proof", index)).to_be_hidden()
                title = card(page, "title", index).inner_text()
                assert title not in seen, title
                seen.add(title)
                pair.append(by_title[title])
            years = [int(record["date"][:4]) for record in pair]
            assert years[0] != years[1]
            earlier = years.index(min(years))
            choice = 1 - earlier if turn == 0 else earlier
            if mobile:
                card(page, "pick", choice).tap()
            else:
                page.keyboard.press(str(choice + 1))
            expect(state).to_have_attribute("data-state", "answer")
            for index, record in enumerate(pair):
                expect(card(page, "proof", index)).to_be_visible()
                expect(card(page, "date", index)).to_have_text(record["dateLabel"])
                expect(card(page, "record", index)).to_have_attribute("href", record["recordUrl"])
                expect(card(page, "source", index)).to_have_attribute("href", record["sourceUrl"])
            expect(page.locator("#yi-feedback")).not_to_be_empty()
            score = page.locator("#yi-score").inner_text()
            page.keyboard.press(str(earlier + 1))
            expect(page.locator("#yi-score")).to_have_text(score)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            advance = page.locator("#yi-next")
            if mobile:
                advance.tap()
            else:
                advance.focus()
                page.keyboard.press("Enter")
        expect(state).to_have_attribute("data-state", "complete")
        expect(page.locator("#yi-summary")).to_be_visible()
        expect(page.locator("#yi-log")).not_to_be_empty()
        expect(page.locator("#yi-score")).to_contain_text(re.compile(r"\b4\b"))
        page.locator("#yi-share").click()
        page.wait_for_function("typeof window.copiedChallenge === 'string'")
        copied = urlsplit(page.evaluate("window.copiedChallenge"))
        assert copied.netloc == "funapps.ca" and copied.path == "/play/yesterdays-internet/"
        assert parse_qs(copied.query)["challenge"] == [challenge]
        if mobile:
            page.locator("#yi-new").tap()
            expect(state).to_have_attribute("data-state", "choose")
            new_challenge = parse_qs(urlsplit(page.url).query)["challenge"][0]
            assert new_challenge and new_challenge != challenge
        else:
            page.locator("#yi-replay").click()
            expect(state).to_have_attribute("data-state", "choose")
            for index, title in enumerate(initial_titles):
                expect(card(page, "title", index)).to_have_text(title)
            assert parse_qs(urlsplit(page.url).query)["challenge"] == [challenge]
        assert not errors, errors
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", help="Site origin or full game URL")
    args = parser.parse_args()
    url = args.base.rstrip("/") + "/"
    if not url.endswith("/play/yesterdays-internet/"):
        url += "play/yesterdays-internet/"
    proxy = os.environ.get("BROWSER_PROXY")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"),
            proxy={"server": proxy} if proxy else None,
        )
        try:
            for mobile in (False, True):
                play_series(browser, url, mobile, bool(proxy))
            archive = browser.new_context(java_script_enabled=False, ignore_https_errors=bool(proxy))
            try:
                page = archive.new_page()
                page.goto(url)
                expect(page.get_by_role("link", name="FreeNet Echo")).to_be_visible()
                expect(page.get_by_role("link", name="Archive Shelf")).to_be_visible()
                expect(page.locator("#yi-pair")).to_be_hidden()
            finally:
                archive.close()
        finally:
            browser.close()
    print("Yesterday’s Internet passed five-round keyboard, touch, replay, score and evidence checks.")


if __name__ == "__main__":
    main()
