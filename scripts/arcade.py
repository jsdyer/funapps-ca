"""Publish FunApps' directory, shared player bar and self-contained game surfaces."""
from html import escape
from pathlib import Path
import json
import re
import shutil

from scripts import portable_games
from scripts.game_favicons import apply_favicons

ROOT = Path(__file__).resolve().parents[1]
# Preserve direct documents for the shared CoolCode embeds and the dated curling links.
NATIVE = {
    "harbour-lights": ".masthead",
    "yesterdays-internet": ".mast",
    "last-rock-curling": ".game-links a",
}


def picks(games, chosen=None):
    if chosen is None:
        chosen = json.loads((ROOT / "featured.json").read_text())
    if (not isinstance(chosen, list) or not 1 <= len(chosen) <= 9 or
            any(not isinstance(item, str) for item in chosen) or len(set(chosen)) != len(chosen)):
        raise ValueError("Choose one to nine unique games in featured.json")
    available = {game["slug"] for game in games if game.get("published", True)}
    if set(chosen) - available:
        raise ValueError("Unpublished or unknown featured game")
    return chosen


def write_directory(dist, games, chosen):
    shutil.copytree(ROOT / "arcade", dist / "arcade")
    shutil.copytree(ROOT / "admin", dist / "admin")
    rows = [{k: g[k] for k in ("slug", "name", "description", "category")} for g in games]
    (dist / "arcade" / "games.json").write_text(json.dumps(
        {"featured": chosen, "games": rows}, ensure_ascii=False, separators=(",", ":")) + "\n")


def assets():
    return '<link rel="stylesheet" href="/arcade/bar.css"><script defer src="/arcade/bar.js"></script>'


def finder():
    return ('<button type="button" class="fa-find" data-find-games aria-haspopup="dialog" '
            'aria-label="Search games" hidden><svg width="18" height="18" viewBox="0 0 24 24" '
            'fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">'
            '<circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg>'
            '<span>Search games</span><kbd>/</kbd></button>')


def bar(game=None, guide=None):
    info, tools, panel = "", "", ""
    if game:
        slug = game["slug"]
        info = (f'<span class="fa-name"><img src="/icons/{slug}.png" width="26" height="26" alt="">'
                f'<span>{escape(game["name"])}</span></span>')
        tools = ('<button type="button" data-open-tips aria-haspopup="dialog" hidden>Tips</button>'
                 '<button type="button" data-focus-game aria-label="Hide game bar" title="Hide game bar" hidden>'
                 '<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5" aria-hidden="true">'
                 '<path d="M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15"/></svg></button>')
        controls = ''.join(f'<li>{escape(line)}</li>' for line in game.get('controls', []))
        panel = f'''<dialog class="fa-modal" id="fa-tips" aria-labelledby="fa-tips-title">
<div class="fa-top"><h2 id="fa-tips-title">{escape(game["name"])}</h2><button type="button" class="fa-close" aria-label="Close tips">×</button></div>
<div class="fa-notes"><h3>How to play</h3><ul>{controls}</ul>
<h3>{escape(guide["heading"])}</h3><p>{escape(guide["strategy"])}</p>
<h3>Try this round</h3><p>{escape(guide["challenge"])}</p>
<a href="/games/{slug}/" target="_top">Full guide &amp; related games</a></div></dialog>'''
    return f'''<div class="fa-bar" data-embed-hide>
<nav aria-label="Arcade navigation"><a class="fa-home" href="/" target="_top" aria-label="FunApps home">
<img src="/arcade/maple.svg" width="29" height="29" alt=""><span>funapps<b>.ca</b></span></a>
<a class="fa-list" href="/#arcade" target="_top">All games</a>{info}
<div class="fa-options">{finder()}{tools}</div></nav></div>{panel}'''


def poster_description(game):
    return f"{game['name']} game poster. {game.get('poster_alt') or 'Canadian arcade artwork from FunApps.ca.'}"


def card_dimensions():
    return ('<meta property="og:image:type" content="image/jpeg">'
            '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">')


def build_play(dist, game, guide, rewrites, analytics):
    slug = game["slug"]
    place = dist / "play" / slug
    shutil.copytree(ROOT / "standalone-games" / slug / "web", place,
                    ignore=shutil.ignore_patterns("robots.txt", "sitemap.xml", "_headers", "_redirects", "netlify.toml"))
    portable_games.copy_assets(slug, place)
    for filename in place.rglob("*"):
        if filename.suffix not in {".html", ".js", ".mjs"}:
            continue
        contents = original = filename.read_text()
        for old, new in rewrites.items():
            if old.rstrip("/") in contents:
                contents = contents.replace(old, new)
                # Some early cross-links omitted the trailing slash.
                contents = re.sub(re.escape(old.rstrip("/")) + r"""(?=['"])""", new, contents)
        if contents != original:
            filename.write_text(contents)
    file = place / "index.html"
    body = file.read_text()
    # Set one identity and canonical address even when reusing standalone metadata.
    body = re.sub(r"""<(?:link\b[^>]*rel=["']canonical|meta\b[^>]*name=["']funapps-game-id)["'][^>]*>\s*""", "", body, flags=re.I)
    head = (f'<link rel="canonical" href="{game["url"]}">\n<meta name="funapps-game-id" content="{slug}">\n')
    title = escape(game["name"])
    description = escape(game["description"])
    photo = f'https://funapps.ca/art/share/{slug}.jpg'
    poster_alt = escape(poster_description(game))
    socials = (f'<meta property="og:title" content="{title}"><meta property="og:description" content="{description}">'
               f'<meta property="og:image" content="{photo}"><meta property="og:url" content="{game["url"]}">'
               f'{card_dimensions()}<meta property="og:image:alt" content="{poster_alt}">'
               f'<meta name="twitter:image:alt" content="{poster_alt}">'
               f'<meta property="og:site_name" content="FunApps"><meta property="og:type" content="website">'
               f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{photo}">')
    menu = bar(game, guide)
    if slug in NATIVE:
        body = re.sub(r'<meta [^>]*(?:property="og:|name="twitter:)[^>]*>', '', body)
        body = body.replace('<!-- OPTIONAL_GAME_ANALYTICS -->','')
        hide = f'<style>html:not([data-embed]) {NATIVE[slug]}{{display:none}}html[data-embed] .fa-bar{{display:none}}</style>'
        body = body.replace("</head>", head + socials + assets() + hide + analytics + "</head>", 1)
        body = re.sub(r'(<body\b[^>]*>)', lambda m:m[1] + menu, body, count=1)
    else:
        # Keep legacy canvas, fixed-position games and framework CSS in their own
        # viewport, so the bar never covers a game's HUD or steals its input.
        child = body.replace('<!-- OPTIONAL_GAME_ANALYTICS -->','')
        # These games include the page address in shared scores. Point recipients
        # to the public player and preserve any challenge parameters.
        if slug in {"loonie-meltdown", "return-chute", "boardwalk-bandit", "great-maritime-gauntlet"}:
            child = child.replace("location.href", f'("{game["url"]}" + location.search + location.hash)')
        child = child.replace('</head>', head + '<meta name="robots" content="noindex"><script src="/arcade/inside.js"></script></head>', 1)
        (place / "game.html").write_text(child)
        for other in place.glob('*.html'):
            if other.name not in ('game.html','index.html'):
                other.write_text(other.read_text().replace('</head>', '<script src="/arcade/inside.js"></script></head>', 1))
        body = f'''<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title} | FunApps</title><meta name="description" content="{description}">
<meta name="theme-color" content="#12374b">{head}{socials}{assets()}{analytics}</head>
<body class="fa-player">{menu}
<main><h1 class="fa-sr">{title}</h1>
<iframe id="fa-frame" title="{title} game" allow="fullscreen; autoplay; gamepad" allowfullscreen></iframe>
<script src="/arcade/load.js"></script>
<noscript><p>{description}</p><p>Enable JavaScript to play. <a href="/games/{slug}/">Read the game guide</a>.</p></noscript>
</main></body></html>'''
    file.write_text(body)
    apply_favicons(slug, place)
