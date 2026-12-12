"""After a site build, run python3 tests/studio.py with Playwright and Chromium."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from compare_views import QuietHandler, ROOT

GAMES = ('cabot-trail', 'donair-dash', 'jellybean-row')
OPTIONS = {'style': ('postcard', 'pixel', 'paper'),
           'time': ('day', 'dusk', 'night'), 'weather': ('clear', 'snow', 'stars')}
PRESET = 'view=studio&style=paper&time=night&weather=snow'


def press(button, touch):
    if touch:
        button.tap()
    else:
        button.click()


def check_look(page):
    group = page.locator('[data-view-group]')
    expect(group).to_have_attribute('data-current', 'studio')
    expect(group).not_to_have_attribute('aria-busy', 'true')
    expect(group.locator('[data-studio]')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('[data-studio-panel]')).to_be_visible()
    query = parse_qs(urlsplit(page.url).query)
    assert query['view'] == ['studio']
    look = {key: query[key] for key in OPTIONS}
    for key, (value,) in look.items():
        assert value in OPTIONS[key]
        expect(page.locator(f'[data-pick="{value}"]')).to_have_attribute('aria-pressed', 'true')
    # End-of-round challenge links read the current mix from the child.
    assert parse_qs(page.frames[-1].evaluate('window.funappsViews.studioQuery')) == look
    return look


def paint_house(frame, touch):
    house = frame.locator('.jb-house:visible').first
    number = house.get_attribute('aria-label').split('tin ')[1]
    press(frame.locator(f'.jb-pot[aria-keyshortcuts="{number}"]'), touch)
    press(house, touch)


def check_mix(page, base, slug, touch):
    extra = 'mode=sprint&day=2026-12-12&' if slug == 'donair-dash' else ''
    target = f'{base}/play/{slug}/?{extra}example=1#round'
    page.goto(target)
    frame = page.frames[-1]
    frame.evaluate('window.sameGame = true')
    # Start in an existing camera. A new look must preserve active and paused games.
    if slug == 'jellybean-row':
        press(frame.locator('.jb-tour:visible'), touch)
        paint_house(frame, touch)
        expect(frame.locator('.jb-stat strong').first).to_have_text('100')
    else:
        press(frame.locator('#go' if slug == 'donair-dash' else '#start'), touch)
        if slug == 'donair-dash':
            expect(frame.locator('#timeLabel')).to_have_text('Race')
        else:
            expect(frame.locator('#time')).not_to_have_text('55')

    studio = page.locator('[data-studio]')
    panel = page.locator('[data-studio-panel]')
    press(studio, touch)
    assert check_look(page) == {key: [choices[0]] for key, choices in OPTIONS.items()}
    assert page.evaluate("""[document.querySelector('.fa-bar nav'),document.querySelector('[data-studio-panel]')]
        .every(el => el.scrollWidth <= innerWidth)""")
    if slug == 'jellybean-row':
        paint_house(frame, touch)
        expect(frame.locator('.jb-stat strong').first).to_have_text('225')
    else:
        expect(frame.locator('#break' if slug == 'donair-dash' else '#card')).to_be_hidden()
        press(frame.locator('#pause'), touch)
        paused_time = frame.locator('#time').inner_text()

    for key, values in OPTIONS.items():
        control = panel.locator(f'[data-mix="{key}"]' if touch else f'[data-pick="{values[1]}"]')
        press(control, touch)
        look = check_look(page)
        assert look[key] == [values[1]]
    press(panel.locator('[data-shuffle]'), touch)
    shuffled = check_look(page)
    assert shuffled != look
    press(panel.locator('[data-copy-look]'), touch)
    page.wait_for_function('!!window.copiedLook')
    copied = urlsplit(page.evaluate('window.copiedLook'))
    assert copied.path == urlsplit(target).path and not copied.fragment
    assert parse_qs(copied.query) == {'view': ['studio'], **shuffled, **parse_qs(extra)}
    press(studio, touch)
    expect(panel).to_be_hidden()
    press(studio, touch)
    assert check_look(page) == shuffled

    page.keyboard.press('v')
    expect(page.locator('[data-view-group]')).to_have_attribute('data-current', 'original')
    expect(panel).to_be_hidden()
    assert page.url == target and frame.evaluate('window.sameGame')
    if slug == 'jellybean-row':
        expect(frame.locator('.jb-stat strong').first).to_have_text('225')
        expect(frame.locator('.jb-house:visible')).to_have_count(1)
    else:
        expect(frame.locator('#time')).to_have_text(paused_time)
        resume = frame.locator('#resume' if slug == 'donair-dash' else '#start')
        expect(resume).to_have_text('Resume')
        press(resume, touch)
        expect(frame.locator('#time')).not_to_have_text(paused_time)

    page.goto(f'{base}/play/{slug}/?{PRESET}')
    assert check_look(page) == {key: parse_qs(PRESET)[key] for key in OPTIONS}
    # Keyboard users can tab into the toolbar, edit, then leave with V.
    choice = panel.locator('[data-mix=style]' if touch else '[data-pick=postcard]')
    choice.press('Enter')
    assert check_look(page)['style'] == ['postcard']
    page.keyboard.press('v')
    expect(page.locator('[data-view-group]')).to_have_attribute('data-current', 'original')
    assert page.url == f'{base}/play/{slug}/'


def check_gallery(page, base, touch):
    page.goto(base + '/views/?time=night&weather=snow&example=1#studio')
    gallery = page.locator('#studio')
    expect(gallery.locator('canvas:visible')).to_have_count(len(GAMES))
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    # Compare thumbnails to check that all three scenes redraw when the mix changes.
    def thumbnails():
        return gallery.locator('canvas').evaluate_all("""items => items.map(item => {
            const thumb = document.createElement('canvas')
            thumb.width = 32
            thumb.height = 18
            thumb.getContext('2d').drawImage(item, 0, 0, 32, 18)
            return thumb.toDataURL()
        })""")

    before = thumbnails()
    press(gallery.locator('[data-mix=style]' if touch else '[data-pick=pixel]'), touch)
    after = thumbnails()
    assert all(a != b for a, b in zip(before, after)) and len(set(after)) == len(GAMES)
    mix = {'style': ['pixel'], 'time': ['night'], 'weather': ['snow']}
    for slug in GAMES:
        link = urlsplit(gallery.locator(f'[data-preview="{slug}"] a').get_attribute('href'))
        assert link.path == f'/play/{slug}/' and parse_qs(link.query) == {'view': ['studio'], **mix}

    press(gallery.locator('[data-copy-look]'), touch)
    page.wait_for_function('!!window.copiedLook')
    link = urlsplit(page.evaluate('window.copiedLook'))
    assert link.fragment == 'studio' and link.path == '/views/' and parse_qs(link.query) == mix
    with page.expect_download() as result:
        press(gallery.locator('[data-preview=donair-dash] [data-save-card]'), touch)
    card = result.value
    assert card.suggested_filename == 'donair-dash-pixel-night-snow.png'
    with card.path().open('rb') as image:
        assert image.read(8) == b'\x89PNG\r\n\x1a\n'
    card.delete()


def check_failure(page, base):
    # An unknown look should never load an unexpected module or break the player.
    page.goto(base + '/play/cabot-trail/?view=studio&style=missing&time=invalid&weather=0')
    assert check_look(page) == {key: [choices[0]] for key, choices in OPTIONS.items()}
    page.route('**/arcade/studio.mjs', lambda route: route.abort())
    page.goto(f'{base}/play/donair-dash/?mode=sprint&{PRESET}#round')
    expect(page.locator('[data-view-group] [role=status]')).to_contain_text('original')
    expect(page.locator('[data-studio-panel]')).to_be_hidden()
    assert page.url == base + '/play/donair-dash/?mode=sprint#round'
    frame = page.frames[-1]
    frame.locator('#go').click()
    expect(frame.locator('#timeLabel')).to_have_text('Race')


def main():
    assert (ROOT / 'arcade/studio.mjs').exists(), 'Build the site first'
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        for width, height, touch in [(1280, 800, False), (320, 640, True)]:
            errors = []
            page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=touch, has_touch=touch)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route('https://**', lambda route: route.abort())
            page.add_init_script("""Object.defineProperty(navigator,'clipboard',{
                value:{writeText:async text=>{window.top.copiedLook=text}}})""")
            check_gallery(page, base, touch)
            print(width, 'gallery passed')
            for slug in GAMES:
                check_mix(page, base, slug, touch)
                print(width, slug, 'passed')
            check_failure(page, base)
            page.close()
            assert not errors, errors
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    main()
