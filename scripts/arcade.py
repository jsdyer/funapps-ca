"""Publish FunApps' directory, shared player bar and self-contained game surfaces."""
from html import escape
from pathlib import Path
from urllib.parse import urljoin
import json
import re
import shutil

from scripts import portable_games, views
from scripts.game_favicons import apply_favicons

ROOT = Path(__file__).resolve().parents[1]
PLAY_COPY = json.loads((ROOT / "scripts/play-copy.json").read_text())
OBJECTIVES = json.loads((ROOT / "scripts/share-lines.json").read_text())
# Preserve direct documents for the shared CoolCode embeds and the dated curling links.
NATIVE = {
    "harbour-lights": ".masthead",
    "yesterdays-internet": ".mast",
    "last-rock-curling": ".game-links a",
}

# Directly playable second games with their own rules, controls and search pages.
# The private game.html implementation frames are intentionally absent.
MODES = {
    "cabot-tower-signals": "classic.html",
    "cabot-trail": "classic.html",
    "fundy-tidekeeper": "puzzles.html",
    "kouchibouguac-cycle": "planner.html",
    "prairie-windrider": "planner.html",
    "quebec-bonjour": "classic.html",
}
MODE_COPY = {
    "cabot-tower-signals": {
        "name": "Signal Hill Harbour Watch",
        "description": "Read the flashes in a fictional Newfoundland harbour and send six friendly messages from Signal Hill. Play with visual clues even if you’re new to Morse code."
    },
    "cabot-trail": {
        "name": "Cabot Trail — The Scenic Route",
        "description": "Take a leisurely drive around Cape Breton. Slow down at each of four coastal lookoffs and pull over to fill your photo album."
    },
    "fundy-tidekeeper": {
        "name": "Fundy Tidekeeper — Causeway Puzzles",
        "description": "Plan your crossing around a six-step tide. Keep an island community connected through six chapters of turn-based Bay of Fundy puzzles."
    },
    "kouchibouguac-cycle": {
        "name": "Kouchibouguac — A Good Day to Ride",
        "description": "Choose a cycling route through forest, marsh, lagoon and river. Photograph four landscapes and pedal back to the trailhead before dusk."
    },
    "prairie-windrider": {
        "name": "Prairie Windrider — Wind Puzzles",
        "description": "Read the breeze and set your sail to deliver postcards by land yacht. Plan a route across five prairie puzzles with a limited number of moves."
    },
    "quebec-bonjour": {
        "name": "Bonjour, voisin! — A Québec Village Adventure",
        "description": "Explore the fictional village of Port-Lumière. Follow French clues and trade parcels for a neighbourhood supper, with English hints whenever you need them."
    }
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
        name = escape(game["name"])
        info = (f'<span class="fa-name"><img src="/icons/{slug}.png" width="26" height="26" alt="">'
                f'<span>{name}<small>{escape(OBJECTIVES[slug])}</small></span></span>')
        tools = (f'<a class="fa-guide" href="/games/{slug}/" target="_top" aria-label="Guide to {name}">Guide</a>'
                 '<button type="button" data-open-tips aria-haspopup="dialog" hidden>Tips</button>'
                 '<button type="button" data-focus-game aria-label="Hide game bar" title="Hide game bar" hidden>'
                 '<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5" aria-hidden="true">'
                 '<path d="M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15"/></svg></button>')
        reading = ''.join(f'<p><a href="{escape(url)}" target="_top">{escape(title)}</a></p>'
                          for url, title in guide.get("reading", []))
        if reading:
            reading = '<h3>Behind the game</h3>' + reading
        controls = ''.join(f'<li>{escape(line)}</li>' for line in game.get('controls', []))
        panel = f'''<dialog class="fa-modal" id="fa-tips" aria-labelledby="fa-tips-title">
<div class="fa-top"><h2 id="fa-tips-title">{escape(game["name"])}</h2><button type="button" class="fa-close" aria-label="Close tips">×</button></div>
<div class="fa-notes"><p>{escape(PLAY_COPY[slug]["description"])}</p>
{views.help_text(slug)}<h3>How to play</h3><ul>{controls}</ul>
<h3>{escape(guide["heading"])}</h3><p>{escape(guide["strategy"])}</p>
<h3>Try this round</h3><p>{escape(guide["challenge"])}</p>
<a href="/games/{slug}/" target="_top">Full guide &amp; related games</a>{reading}</div></dialog>'''
    return f'''<div class="fa-bar" data-embed-hide>
<nav aria-label="Arcade navigation"><a class="fa-home" href="/" target="_top" aria-label="FunApps home">
<img src="/arcade/maple.svg" width="29" height="29" alt=""><span>funapps<b>.ca</b></span></a>
<a class="fa-list" href="/#arcade" target="_top">All games</a>{info}
<div class="fa-options">{views.switch(game["slug"]) if game else ""}{finder()}{tools}</div></nav>{views.studio_panel(game["slug"]) if game else ""}</div>{panel}'''


def poster_description(game):
    return f"{game['name']} game poster. {game.get('poster_alt') or 'Canadian arcade artwork from FunApps.ca.'}"


def card_dimensions(mode=False):
    mime, width, height = ("image/webp", 768, 512) if mode else ("image/jpeg", 1200, 630)
    return (f'<meta property="og:image:type" content="{mime}">'
            f'<meta property="og:image:width" content="{width}"><meta property="og:image:height" content="{height}">')


def mode_url(game):
    """Netlify rewrites HTML links to their extensionless form on the public site."""
    return game["url"] + MODES[game["slug"]].removesuffix(".html")


def player_metadata(game, *, mode=False):
    """The search result for a game opens the player. Its guide has a separate purpose."""
    slug = game["slug"]
    url = mode_url(game) if mode else game["url"]
    copy = MODE_COPY[slug] if mode else PLAY_COPY[slug]
    name = copy.get("name", game["name"])
    topic = f' · {copy["topic"]}' if copy.get("topic") else ''
    title = f"Play {name}{topic} | FunApps"
    description = copy["description"]
    home = urljoin(url, "/")
    # The combined share card names the primary game, so use the text-free art for its other mode.
    photo = f"{home}art/posters/{slug}.webp" if mode else f"{home}art/share/{slug}.jpg"
    crumbs = [{"@type": "ListItem", "position": 1, "name": "FunApps", "item": home}]
    if mode:
        crumbs.append({"@type": "ListItem", "position": 2, "name": game["name"], "item": game["url"]})
    crumbs.append({"@type": "ListItem", "position": len(crumbs) + 1, "name": name, "item": url})
    graph = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": title, "description": description,
         "inLanguage": "en-CA", "mainEntity": {"@id": url + "#game"},
         "relatedLink": f"{home}games/{slug}/", "breadcrumb": {"@id": url + "#breadcrumb"}},
        {"@type": "VideoGame", "@id": url + "#game", "url": url, "name": name,
         "description": description, "image": [photo] if mode else [photo, f"{home}art/{slug}.webp"],
         "gamePlatform": "Web browser", "genre": game["category"], "isAccessibleForFree": True,
         "publisher": {"@type": "Organization", "name": "FunApps", "url": home}},
        {"@type": "BreadcrumbList", "@id": url + "#breadcrumb", "itemListElement": crumbs}
    ]}
    data = json.dumps(graph, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    poster_alt = escape(game["poster_alt"] if mode and game.get("poster_alt") else poster_description(game))
    return f'''<link rel="canonical" href="{escape(url)}">
<title>{escape(title)}</title><meta name="description" content="{escape(description)}">
<meta property="og:title" content="{escape(title)}"><meta property="og:description" content="{escape(description)}">
<meta property="og:image" content="{photo}"><meta property="og:url" content="{escape(url)}">
{card_dimensions(mode)}<meta property="og:image:alt" content="{poster_alt}">
<meta property="og:site_name" content="FunApps"><meta property="og:type" content="website"><meta property="og:locale" content="en_CA">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{photo}">
<meta name="twitter:image:alt" content="{poster_alt}">
<script type="application/ld+json">{data}</script>'''


def clean_player_head(source):
    # Limit the replacements to the document head. Some games use inline SVG titles.
    head, close, body = source.partition("</head>")
    head = re.sub(r"""<title>[^<]*</title>|<link [^>]*rel=["']canonical["'][^>]*>|"""
                  r"""<meta [^>]*(?:property=["']og:|name=["']twitter:|name=["']description["'])[^>]*>""",
                  "", head, flags=re.I)
    return head + close + body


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
    head = f'<meta name="funapps-game-id" content="{slug}">\n'
    title = escape(game["name"])
    metadata = player_metadata(game)
    menu = bar(game, guide)
    if slug in NATIVE:
        body = clean_player_head(body)
        body = body.replace('<!-- OPTIONAL_GAME_ANALYTICS -->','')
        hide = f'<style>html:not([data-embed]) {NATIVE[slug]}{{display:none}}html[data-embed] .fa-bar{{display:none}}</style>'
        body = body.replace("</head>", head + metadata + assets() + hide + analytics + "</head>", 1)
        body = re.sub(r'(<body\b[^>]*>)', lambda m:m[1] + menu, body, count=1)
    else:
        # Keep legacy canvas, fixed-position games and framework CSS in their own
        # viewport, so the bar never covers a game's HUD or steals its input.
        child = body.replace('<!-- OPTIONAL_GAME_ANALYTICS -->','')
        # These games include the page address in shared scores. Point recipients
        # to the public player and preserve any challenge parameters.
        if slug in {"loonie-meltdown", "return-chute", "boardwalk-bandit", "great-maritime-gauntlet"}:
            child = child.replace("location.href", f'("{game["url"]}" + location.search + location.hash)')
        child_head = f'<link rel="canonical" href="{game["url"]}">\n' + head
        if slug in views.STUDIO:
            child_head += '<script src="/arcade/studio-controls.js"></script>'
        if slug in views.GAMES or slug in views.STUDIO:
            child_head += '<script src="/arcade/view-switch.js"></script>'
        child = child.replace('</head>', child_head + '<meta name="robots" content="noindex"><script src="/arcade/inside.js"></script></head>', 1)
        (place / "game.html").write_text(child)
        for other in place.glob('*.html'):
            if other.name not in ('game.html','index.html'):
                source = other.read_text()
                additions = '<script src="/arcade/inside.js"></script>'
                if other.name == MODES.get(slug):
                    source = clean_player_head(source).replace('href="./index.html"', 'href="./"')
                    additions += player_metadata(game, mode=True) + analytics
                other.write_text(source.replace('</head>', additions + '</head>', 1))
        body = f'''<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#12374b">{head}{metadata}{assets()}{analytics}</head>
<body class="fa-player">{menu}
<main><h1 class="fa-sr">{title}</h1>
<iframe id="fa-frame" title="{title} game" allow="fullscreen; autoplay; gamepad" allowfullscreen></iframe>
<script src="/arcade/load.js"></script>
<noscript><p>{escape(PLAY_COPY[slug]["description"])}</p>
<p>Enable JavaScript to play or <a href="/games/{slug}/">read the {title} guide</a>.</p></noscript>
</main></body></html>'''
    file.write_text(body)
    apply_favicons(slug, place)
