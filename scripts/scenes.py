"""Build the public postcard roll and the owner's scene editor from one schedule."""
import csv
from datetime import date
from html import escape
from io import StringIO
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
ART = {
    'harbour': ('Lobster Run', 'A gull with a stolen fry flies over a lobster boat chasing maple coins past the lighthouse.'),
    'puffin': ('Puffin Point', 'A puffin in a red scarf leaps between Newfoundland sea cliffs towards an arc of maple coins.'),
    'cabot': ('Cabot Trail Cruise', 'A red wagon with a yellow canoe on its roof follows a trail of maple coins along Cape Breton’s Cabot Trail in autumn.'),
    'pinball': ('Lobster Pinball', 'A lobster guards three maple leaf bumpers on a pinball table shaped like an Atlantic harbour.'),
    'winter': ('Pond Hockey', 'A skater in a red maple leaf jersey shoots on goal on a frozen pond beside a coastal village.'),
    'christmas': ('Christmas on the Wharf', 'A lobster in a Santa hat brings a boatload of presents to a snowy wharf strung with Christmas lights.'),
    'midnight': ('New Year in Halifax', 'A ferry flies the Canadian flag beneath maple leaf fireworks over Halifax’s Old Town Clock and harbour bridge.'),
}
SIZES = '(max-width: 780px) 92vw, (max-width: 1010px) 47vw, (max-width: 1490px) 53vw, 796px'


def validate(settings, games=()):
    keys = set(ART) | {'game-' + game['slug'] for game in games}
    if not isinstance(settings, dict) or settings.keys() != keys:
        raise ValueError('scenes.json must configure every illustration once')
    for key, rule in settings.items():
        mode = rule.get('mode') if isinstance(rule, dict) else None
        if mode == 'season' and set(rule) == {'mode', 'start', 'end'}:
            for field in ('start', 'end'):
                md = rule[field]
                try:
                    if date.fromisoformat(f'2000-{md}').isoformat()[5:] != md:
                        raise ValueError
                except ValueError:
                    raise ValueError(f'{key}: {field} must be a calendar date in MM-DD form') from None
        elif mode not in ('always', 'off') or len(rule) != 1:
            raise ValueError(f'{key}: choose always, season with start and end, or off')
    if not any(settings[key]['mode'] == 'always' for key in ART):
        raise ValueError('Keep at least one original postcard active all year')


def catalogue(games=()):
    settings = json.loads((ROOT / 'scenes.json').read_text())
    validate(settings, games)
    public, editor = [], []
    for key, (title, alt) in ART.items():
        rule = settings[key]
        stem = '/art/harbour-arcade' if key == 'harbour' else f'/art/scenes/{key}'
        if key == 'midnight':
            large = small = stem + '.svg'
            srcset = ''
        else:
            large, small = stem + '.webp', stem + '-small.webp'
            width = 1536 if key == 'harbour' else 1344
            srcset = f'{small} 768w, {large} {width}w'
        for asset in {small, large}:
            if not (ROOT / asset[1:]).is_file():
                raise ValueError(f'{key}: missing scene art {asset}')
        item = dict(id=key, title=title, alt=alt)
        held = key == 'midnight' and rule['mode'] == 'off'
        editor.append(dict(item, src=None if held else small))
        if rule['mode'] != 'off':
            public.append(dict(item, src=large, srcset=srcset, **rule))
    for game in games:
        slug = game['slug']
        key = 'game-' + slug
        alt = game.get('poster_alt')
        if not isinstance(alt, str) or not alt.strip():
            raise ValueError(f'{slug}: missing poster description')
        for asset in (f'art/posters/{slug}.webp', f'art/share/{slug}.jpg'):
            if not (ROOT / asset).is_file():
                raise ValueError(f'{slug}: missing poster asset {asset}')
        item = dict(id=key, game=slug, title=game['name'], alt=alt,
                    src=f'/art/posters/{slug}.webp', featured=bool(game.get('featured')))
        editor.append(item)
        if settings[key]['mode'] != 'off':
            public.append(dict(item, **settings[key]))
    return public, dict(scenes=editor, settings=settings)


def homepage(source, public):
    # Social cards and script-free visits always use an evergreen image.
    default = next(scene for scene in public if scene['mode'] == 'always')
    social = next((s for s in public if s['mode'] == 'always' and s.get('srcset')), None)
    source = source.replace('<!-- SCENE_IMAGE -->', social['src'] if social else '/art/maritime-harbour.webp')
    source = source.replace('<!-- SCENE_ALT -->', escape(social['alt']) if social else 'A fishing boat at a Canadian wharf')
    fallback = (f'<noscript><img class="harbour-print" src="{default["src"]}" '
                f'sizes="{SIZES}" width="1536" height="1024" alt="{escape(default["alt"])}"'
                + (f' srcset="{default["srcset"]}"' if default['srcset'] else '') + '></noscript>')
    data = json.dumps(public, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    return source.replace('<!-- SCENE_FALLBACK -->', fallback).replace('<!-- SCENE_DATA -->', data).replace('<!-- SCENE_SIZES -->', SIZES)


def write_editor(dist, editor):
    if editor['settings']['midnight']['mode'] == 'off':
        # Unreleased art stays in the repository, even on the admin page.
        (dist / 'art/scenes/midnight.svg').unlink()
    (dist / 'admin/scenes/catalogue.json').write_text(json.dumps(editor, ensure_ascii=False, indent=2) + '\n')


def write_press_kit(dist, games):
    # Package public cards in one reproducible download.
    copy = json.loads((ROOT / 'scripts/share-lines.json').read_text())
    table = StringIO()
    rows = csv.writer(table)
    rows.writerow(('Poster', 'Game', 'Caption', 'Play URL', 'Image description'))
    destination = dist / 'admin/scenes/funapps-posters.zip'
    with ZipFile(destination, 'w') as archive:
        for game in sorted(games, key=lambda game: game['slug']):
            slug = game['slug']
            name = f'funapps-{slug}.jpg'
            rows.writerow((name, game['name'], copy[slug], game['url'], game['poster_alt']))
            archive.writestr(ZipInfo(name), (dist / 'art/share' / (slug + '.jpg')).read_bytes())
        archive.writestr(ZipInfo('captions.csv'), table.getvalue().encode('utf-8-sig'))
    editor = destination.with_name('index.html')
    editor.write_text(editor.read_text().replace('<!-- KIT_SIZE -->', f'{destination.stat().st_size / 1e6:.1f} MB'))
