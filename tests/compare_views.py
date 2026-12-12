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
    'rideau-lockmaster': ('3d', 'diorama.mjs'),
    'cabot-trail': ('overhead', 'overhead.js'),
    'donair-dash': ('pixels', 'pixel-shop.mjs'),
    'jellybean-row': ('miniature', 'miniature.mjs'),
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
    for slug, (key, _) in VIEWS.items():
        pair = page.locator('#' + slug)
        expect(pair.locator('.play-variant')).to_have_attribute('href', f'/play/{slug}/?view={key}')
        slider = pair.get_by_role('slider')
        expect(slider).to_have_value('50')
        pair.locator('[data-percent="0"]').click()
        expect(slider).to_have_value('0')
        slider.press('End')
        expect(slider).to_have_value('100')
        expect(pair.locator('[data-percent="100"]')).to_have_attribute('aria-pressed', 'true')
        pair.locator('[data-percent="50"]').click()
        for image in pair.locator('figure img').all():
            assert image.evaluate('async img => {await img.decode();return img.naturalWidth === +img.getAttribute("width") && img.naturalHeight === +img.getAttribute("height")}')


def check_player(page, base, slug, touch, requests):
    key, asset = VIEWS[slug]
    target = base + '/play/' + slug + '/?example=1#round'
    requests.clear()
    page.goto(target)
    group = page.locator('[data-view-group]')
    expect(group).to_be_visible()
    assert all(asset not in u and '/play/shared/three/' not in u for u in requests)
    assert page.evaluate('document.querySelector(".fa-bar nav").scrollWidth <= innerWidth')
    page.frames[-1].evaluate('window.sameGame = true')
    button = group.locator(f'[data-view-switch="{key}"]')
    button.tap() if touch else button.click()
    expect(group).to_have_attribute('data-current', key, timeout=15000)
    expect(button).to_have_attribute('aria-pressed', 'true')
    assert any(u.endswith(asset) for u in requests)
    shared = page.url
    assert parse_qs(urlsplit(shared).query) == {'view': [key], 'example': ['1']}
    assert urlsplit(shared).fragment == 'round'
    page.keyboard.press('v')
    expect(group).to_have_attribute('data-current', 'original')
    assert page.url == target and page.frames[-1].evaluate('window.sameGame')
    page.goto('about:blank')
    page.goto(shared)
    expect(group).to_have_attribute('data-current', key, timeout=15000)


def check_recovery(page, base):
    page.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
        };""")
    for slug in ('rideau-lockmaster', 'jellybean-row'):
        page.goto(f'{base}/play/{slug}/?view={VIEWS[slug][0]}')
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
