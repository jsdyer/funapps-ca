"""Run with Python Playwright and Chromium after building the FunApps site."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'dist'
VIEWS = {
    'rideau-lockmaster': {'3d': 'diorama.mjs'},
    'cabot-trail': {'overhead': 'overhead.js'},
    'donair-dash': {'pixels': 'pixel-shop.mjs', 'counter': 'counter.mjs'},
    'jellybean-row': {'miniature': 'miniature.mjs'},
}


class QuietHandler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        # Navigating away cancels in-flight image and font downloads.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, *_):
        pass


def check_gallery(page, base):
    page.goto(base + '/views/')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    expect(page.locator('.view-pair')).to_have_count(len(VIEWS))
    for slug, variants in VIEWS.items():
        pair = page.locator('#' + slug)
        slider = pair.get_by_role('slider')
        expect(slider).to_have_value('50')
        for key in variants:
            launch = pair.locator(f'.play-variant[data-umami-event-view="{key}"]')
            expect(launch).to_have_attribute('href', f'/play/{slug}/?view={key}')
            if len(variants) > 1:
                pick = pair.locator(f'[data-compare="{key}"]')
                pick.click()
                expect(pick).to_have_attribute('aria-pressed', 'true')
                expect(slider).to_have_value('50')
                expect(pair.locator('[data-percent="0"]')).to_have_text(pick.inner_text())
            expect(pair.locator('[data-angle]:visible')).to_have_attribute('data-angle', key)
            pair.locator('[data-percent="0"]').click()
            expect(slider).to_have_value('0')
            slider.press('End')
            expect(slider).to_have_value('100')
            expect(pair.locator('[data-percent="100"]')).to_have_attribute('aria-pressed', 'true')
        pair.locator('[data-percent="50"]').click()
        for image in pair.locator('figure img').all():
            assert image.evaluate('async img => {await img.decode();return img.naturalWidth === +img.getAttribute("width") && img.naturalHeight === +img.getAttribute("height")}')


def check_player(page, base, slug, touch, requests):
    variants = VIEWS[slug]
    target = base + '/play/' + slug + '/?example=1#round'
    requests.clear()
    page.goto(target)
    group = page.locator('[data-view-group]')
    expect(group).to_be_visible()
    assert all('/play/shared/three/' not in u and not u.endswith(tuple(variants.values())) for u in requests)
    assert page.evaluate('document.querySelector(".fa-bar nav").scrollWidth <= innerWidth')
    frame = page.frames[-1]
    frame.evaluate('window.sameGame = true')
    shared = {}
    for index, (key, asset) in enumerate(variants.items()):
        button = group.locator(f'[data-view-switch="{key}"]')
        if index:
            page.keyboard.press('v')
        else:
            button.tap() if touch else button.click()
        expect(group).to_have_attribute('data-current', key, timeout=15000)
        expect(button).to_have_attribute('aria-pressed', 'true')
        assert frame.evaluate('window.funappsViews.current') == key
        assert frame.evaluate('window.funappsViews.alternate')
        assert any(u.endswith(asset) for u in requests)
        shared[key] = page.url
        assert parse_qs(urlsplit(page.url).query) == {'view': [key], 'example': ['1']}
        assert urlsplit(page.url).fragment == 'round'
    page.keyboard.press('v')
    expect(group).to_have_attribute('data-current', 'original')
    assert page.url == target and frame.evaluate('window.sameGame && !window.funappsViews.alternate')
    if len(variants) > 1:
        # Choose either alternate directly, then switch between them in reverse.
        for key in reversed(variants):
            button = group.locator(f'[data-view-switch="{key}"]')
            button.tap() if touch else button.click()
            expect(group).to_have_attribute('data-current', key)
            assert page.url == shared[key] and frame.evaluate('window.sameGame')
    for key, url in shared.items():
        page.goto('about:blank')
        page.goto(url)
        expect(group).to_have_attribute('data-current', key, timeout=15000)


def check_recovery(page, base):
    page.goto(base + '/play/donair-dash/?view=unknown&example=1#round')
    expect(page.locator('[data-view-group]')).to_be_visible()
    expect(page.locator('[data-view-switch=original]')).to_have_attribute('aria-pressed', 'true')
    assert page.url == base + '/play/donair-dash/?example=1#round'

    # A failed third view must restore Classic even from a running 16-bit view.
    page.route('**/counter.mjs', lambda route: route.abort())
    page.goto(base + '/play/donair-dash/?view=pixels&example=1#round')
    expect(page.locator('[data-view-group]')).to_have_attribute('data-current', 'pixels')
    page.locator('[data-view-switch="counter"]').click()
    expect(page.locator('[data-view-group] [role=status]')).to_contain_text('original')
    expect(page.locator('[data-view-switch=original]')).to_have_attribute('aria-pressed', 'true')
    assert page.url == base + '/play/donair-dash/?example=1#round'

    page.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
        };""")
    for slug in ('rideau-lockmaster', 'jellybean-row'):
        page.goto(f'{base}/play/{slug}/?view={next(iter(VIEWS[slug]))}')
        expect(page.locator('[data-view-group] [role=status]')).to_contain_text('original', timeout=10000)
        expect(page.locator('[data-view-switch=original]')).to_have_attribute('aria-pressed', 'true')
        assert 'view=' not in page.url


def main():
    assert (ROOT / 'views/index.html').exists(), 'Build the site before running this check'
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
        for width, height, touch in [(1280, 800, False), (320, 640, True)]:
            errors, requests = [], []
            page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=touch, has_touch=touch)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('request', lambda req: requests.append(req.url))
            page.route('https://**', lambda route: route.abort())
            check_gallery(page, base)
            for slug in VIEWS:
                check_player(page, base, slug, touch, requests)
                print(width, slug, 'passed')
            check_recovery(page, base)
            page.close()
            assert not errors, errors
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    main()
