"""After a site build, run python3 tests/studio.py with Playwright and Chromium."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from compare_views import QuietHandler, ROOT, SCENES, cameras, choose_view

OPTIONS = {'style': ('postcard', 'pixel', 'paper'),
           'time': ('day', 'dusk', 'night'), 'weather': ('clear', 'snow', 'stars')}
PRESET = 'view=studio&style=paper&time=night&weather=snow'
DEFAULTS = {key: [values[0]] for key, values in OPTIONS.items()}


def press(button, touch):
    if touch:
        button.tap()
    else:
        button.click()


def angle_query(view):
    return {} if view == 'original' else {'view': [view]}


def check_look(page, view, native=False):
    group = page.locator('[data-view-group]')
    expect(group).to_have_attribute('data-current', view, timeout=15000)
    expect(group).not_to_have_attribute('aria-busy', 'true')
    studio = page.locator('[data-studio]')
    expect(studio).to_have_attribute('aria-expanded', 'true')
    expect(page.locator('[data-studio-panel]')).to_be_visible()
    expect(page.locator('[data-reset-look]')).to_have_attribute('aria-pressed', str(native).lower())
    query = parse_qs(urlsplit(page.url).query)
    assert query.get('view') == angle_query(view).get('view')
    if native:
        expect(studio).not_to_have_attribute('data-active', 'true')
        assert not OPTIONS.keys() & query.keys()
        look = {}
    else:
        expect(studio).to_have_attribute('data-active', 'true')
        look = {key: query[key] for key in OPTIONS}
    for key, (value,) in look.items():
        assert value in OPTIONS[key]
        expect(page.locator(f'[data-pick="{value}"]')).to_have_attribute('aria-pressed', 'true')
    # End-of-round challenge links read the current mix from the child.
    frame = page.frames[-1]
    assert parse_qs(frame.evaluate('window.funappsViews.studioQuery')) == look
    assert parse_qs(frame.evaluate('window.funappsViews.viewQuery')) == {**angle_query(view), **look}
    return look


def playfield(page, slug):
    # Sample the paused game beneath its pause screen. The untimed street
    # uses both a WebGL and a 2D layer, so check the composited street there.
    if slug == 'jellybean-row':
        return page.locator('#fa-frame').screenshot()
    canvas = page.frames[-1].locator('#road' if slug == 'cabot-trail' else '#c')
    return canvas.evaluate("""source => {
        const thumb = document.createElement('canvas');
        thumb.width = 32;
        thumb.height = 18;
        thumb.getContext('2d').drawImage(source, 0, 0, 32, 18);
        return thumb.toDataURL();
    }""")


def paint_house(frame, touch):
    house = frame.locator('.jb-house:visible').first
    number = house.get_attribute('aria-label').split('tin ')[1]
    press(frame.locator(f'.jb-pot[aria-keyshortcuts="{number}"]'), touch)
    press(house, touch)


def check_mix(page, base, slug, touch):
    scene = SCENES[slug]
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
    check_look(page, 'original', native=True)
    assert page.url == target
    press(panel.locator('[data-mix=style]' if touch else '[data-pick=postcard]'), touch)
    assert check_look(page, 'original') == DEFAULTS
    assert page.evaluate("""[document.querySelector('.fa-bar nav'),document.querySelector('[data-studio-panel]')]
        .every(el => el.scrollWidth <= innerWidth)""")
    if slug == 'jellybean-row':
        paint_house(frame, touch)
        expect(frame.locator('.jb-stat strong').first).to_have_text('225')
    else:
        expect(frame.locator('#break' if slug == 'donair-dash' else '#card')).to_be_hidden()
        if touch:
            # Native menus take focus, unlike Playwright's select_option.
            # A round running before the picker must continue after a tap.
            select = page.locator('[data-view-select]')
            for angle in (scene, 'original'):
                select.dispatch_event('pointerdown', {'pointerType':'touch'})
                select.focus()
                choose_view(page, angle, touch)
                assert check_look(page, angle) == DEFAULTS
                expect(frame.locator('#break' if slug == 'donair-dash' else '#card')).to_be_hidden()
        press(frame.locator('#pause'), touch)
        paused_time = frame.locator('#time').inner_text()

    for key, values in OPTIONS.items():
        control = panel.locator(f'[data-mix="{key}"]' if touch else f'[data-pick="{values[1]}"]')
        press(control, touch)
        look = check_look(page, 'original')
        assert look[key] == [values[1]]

    # Exercise the same controls in every real renderer. Changing Light must
    # repaint the playfield in place and keep Art, Sky and score intact.
    for view in ('original', *cameras(slug)):
        if view != 'original':
            choose_view(page, view, touch)
            assert check_look(page, view) == look
        before = playfield(page, slug)
        times = OPTIONS['time']
        next_time = times[(times.index(look['time'][0]) + 1) % len(times)]
        press(panel.locator('[data-mix=time]' if touch else f'[data-pick="{next_time}"]'), touch)
        look = {**look, 'time': [next_time]}
        assert check_look(page, view) == look
        assert playfield(page, slug) != before, (slug, view, 'unchanged light')

    # Reset the artwork without resetting the camera. Shuffle from native.
    press(panel.locator('[data-reset-look]'), touch)
    check_look(page, scene, native=True)
    press(panel.locator('[data-shuffle]'), touch)
    look = check_look(page, scene)
    press(panel.locator('[data-shuffle]'), touch)
    shuffled = check_look(page, scene)
    assert shuffled != look
    # Share an alternate view that previously had no access to Studio.
    alternate = next(iter(cameras(slug)))
    choose_view(page, alternate, touch)
    assert check_look(page, alternate) == shuffled
    press(panel.locator('[data-copy-look]'), touch)
    page.wait_for_function('!!window.copiedLook')
    copied = urlsplit(page.evaluate('window.copiedLook'))
    assert copied.path == urlsplit(target).path and not copied.fragment
    assert parse_qs(copied.query) == {'view': [alternate], **shuffled, **parse_qs(extra)}
    press(studio, touch)
    expect(panel).to_be_hidden()
    expect(studio).to_have_attribute('aria-expanded', 'false')
    expect(studio).to_have_attribute('data-active', 'true')
    choose_view(page, 'original', touch)
    expect(panel).to_be_hidden()
    press(studio, touch)
    assert check_look(page, 'original') == shuffled
    press(panel.locator('[data-reset-look]'), touch)
    check_look(page, 'original', native=True)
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

    page.goto(copied.geturl())
    assert check_look(page, alternate) == shuffled
    # Links shared before the camera had its own name still open that shot.
    page.goto(f'{base}/play/{slug}/?{PRESET}')
    assert check_look(page, scene) == {key: parse_qs(PRESET)[key] for key in OPTIONS}
    # Keyboard users can tab into the toolbar, edit, then switch with V.
    choice = panel.locator('[data-mix=style]' if touch else '[data-pick=postcard]')
    choice.press('Enter')
    look = check_look(page, scene)
    assert look['style'] == ['postcard']
    page.keyboard.press('v')
    assert check_look(page, 'original') == look
    page.reload()
    assert check_look(page, 'original') == look
    press(panel.locator('[data-reset-look]'), touch)
    check_look(page, 'original', native=True)
    assert page.url == f'{base}/play/{slug}/'


def check_gallery(page, base, touch):
    page.goto(base + '/views/?time=night&weather=snow&example=1#studio')
    gallery = page.locator('#studio')
    expect(gallery.locator('canvas:visible')).to_have_count(len(SCENES))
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
    assert all(a != b for a, b in zip(before, after)) and len(set(after)) == len(SCENES)
    mix = {'style': ['pixel'], 'time': ['night'], 'weather': ['snow']}
    for slug, scene in SCENES.items():
        card = gallery.locator(f'[data-preview="{slug}"]')
        expect(card.locator('a[data-angle-link]').first).to_have_attribute('data-angle-link', scene)
        for view in ('original', *cameras(slug)):
            link = urlsplit(card.locator(f'a[data-angle-link="{view}"]').get_attribute('href'))
            assert link.path == f'/play/{slug}/' and parse_qs(link.query) == {**angle_query(view), **mix}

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
    assert check_look(page, 'driver') == DEFAULTS
    # When a camera fails, keep the chosen look if the original can draw it.
    page.route('**/overhead.js', lambda route: route.abort())
    page.goto(base + '/play/cabot-trail/?view=overhead&time=night')
    expect(page.locator('[data-view-group] [role=status]')).to_contain_text('original')
    assert check_look(page, 'original') == {**DEFAULTS, 'time': ['night']}
    # A failure of Studio itself must leave the native game playable.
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
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
        for width, height, touch in [(1280, 800, False), (320, 640, True)]:
            errors = []
            page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=touch, has_touch=touch,
                                    reduced_motion='reduce' if touch else 'no-preference')
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route('https://**', lambda route: route.abort())
            page.add_init_script("""Object.defineProperty(navigator,'clipboard',{
                value:{writeText:async text=>{window.top.copiedLook=text}}})""")
            check_gallery(page, base, touch)
            print(width, 'gallery passed')
            for slug in SCENES:
                check_mix(page, base, slug, touch)
                print(width, slug, 'passed')
            check_failure(page, base)
            page.close()
            assert not errors, errors
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    main()
