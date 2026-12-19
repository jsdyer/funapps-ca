#!/usr/bin/env python3
"""Build the static FunApps hub from its editable catalogue. No dependencies."""

import html
import os
from uuid import UUID
from scripts import arcade, bulletin, lifestyle, press, publisher, scenes, search_inventory, three_shared, views
from scripts.game_favicons import apply_favicons
from datetime import date
import json
from pathlib import Path
import re
import shutil
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
PUBLIC_FILES = (
    "styles.css", "games.css", "postcards.css", "roadtrip.css", "extra.css",
    "rain-window.css", "postcard-maker.css", "detail.css", "favicon.ico", "favicon.png", "apple-touch-icon.png",
    "games.js", "postcards.js", "roadtrip.js", "extra.js", "rain-window.js",
    "postcard-maker.js", "extensions.js", "app.js", "catalogue.js", "game-embed.js",
)
PACKET_FILES = ("index.html", "app.js", "styles.css", "engine.js", "scene.js")
LIGHTS_PATH = bulletin.path(bulletin.LIGHTS)
# The homepage bulletin and the Freshly updated filter share one release list.
ARCADE_NEWS = {
    "donair-dash": ("Donair Drop", "Race to serve three donairs at the new waterfront counter."),
    "jellybean-row": ("Jellybean Row", "Paint ten streets at your own pace on the new tour."),
    "rideau-lockmaster": ("Rideau Lockmaster", "Two different valves, one daily puzzle. Can you match the water?"),
    "cabot-trail": ("Cabot Trail", "Try the sharper steering on the bends above Ingonish."),
}
COLLECTIONS = {
    "updated": set(ARCADE_NEWS) | {"harbour-lights", "niagara-currents", "rockies-explorer",
                                   "confederation-bridge", "newfoundland-ferry", "sugar-shack-shift"},
    "maritime": {"harbour-lights", "boardwalk-bandit", "bring-em-in", "fundy-tidekeeper",
                 "cabot-trail", "confederation-bridge", "kouchibouguac-cycle", "pei-potato-harvest",
                 "donair-dash", "shell-shocked", "maritime-merchant", "bluenose", "black-rocks",
                 "harbour-candlepin", "citadel-hill-climb", "fog-over-fundy", "harbour-donair"},
    "water": {"rideau-lockmaster", "bring-em-in", "fundy-tidekeeper", "bluenose",
              "newfoundland-ferry", "maritime-merchant", "fog-over-fundy", "harbour-lights"},
    "table": {"crokinole-night", "last-rock-curling"},
}
INFO_PAGES = {
    "views": ("Creative Studio and game views", "Mix pixel art, vintage postcards and paper scenes for three Atlantic Canadian games. Compare the views, play your mix or download a postcard."),
    "press": ("Canadian browser games for the press", "Download gameplay screenshots, illustrated posters and descriptions for seven free Canadian games by Jeffrey Dyer, from Halifax Harbour to the Rockies."),
    "privacy": ("Privacy", "How FunApps handles browser saves, hosting, analytics and advertising."),
    "contact": ("About & contact", "Meet the developer behind FunApps and get in touch about a game, correction or collaboration."),
}


def esc(value):
    return html.escape(str(value), quote=True)


def json_ld(value):
    # A catalogue description must never be able to terminate its script element.
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c").replace(
        ">", "\\u003e"
    ).replace("&", "\\u0026")


def validate_url(value, field):
    if not isinstance(value, str):
        raise ValueError(f"{field} must be an HTTPS URL")
    parsed = urlsplit(value)
    if (parsed.scheme != "https" or not parsed.hostname or parsed.username
            or parsed.password or parsed.query or parsed.fragment
            or any(ch.isspace() for ch in value)):
        raise ValueError(f"{field} must be an HTTPS URL without credentials, query or fragment")
    return parsed


def validate_config(config):
    base = validate_url(config["base_url"], "base_url")
    if base.path not in ("", "/"):
        raise ValueError("base_url must be a site origin")
    for field in ("title", "description"):
        if not isinstance(config.get(field), str) or not config[field].strip():
            raise ValueError(f"{field} must be nonempty text")
    games, slugs, urls = [], set(), set()
    for game in config["games"]:
        slug = game.get("slug", "")
        if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            raise ValueError(f"Invalid game slug: {slug!r}")
        if slug in slugs:
            raise ValueError(f"Duplicate game slug: {slug}")
        slugs.add(slug)
        for field in ("name", "description", "category", "icon"):
            if not isinstance(game.get(field), str) or not game[field].strip():
                raise ValueError(f"{slug}: {field} must be nonempty text")
        validate_url(game.get("url"), f"{slug}.url")
        if "legacy_url" in game:
            legacy = validate_url(game["legacy_url"], f"{slug}.legacy_url")
            if not game.get("local_bundle") or not legacy.hostname.endswith((".netlify.app", ".funapps.ca")):
                raise ValueError(f"{slug}: invalid legacy game host")
        sources = game.get("data_sources", [])
        if not isinstance(sources, list):
            raise ValueError(f"{slug}: data_sources must be a list")
        for source in sources:
            if not isinstance(source, dict) or not isinstance(source.get("name"), str) or not source["name"].strip():
                raise ValueError(f"{slug}: each data source must have a name")
            validate_url(source.get("url"), f"{slug}.data_sources.url")
        if game.get("local_bundle") and game["url"] != config["base_url"].rstrip("/") + f"/play/{slug}/":
            raise ValueError(f"{slug}: a local bundle must use its /play/{slug}/ URL")
        if game.get("audited_at"):
            date.fromisoformat(game["audited_at"])
        if game.get("custom_domain") and not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*\.funapps\.ca", game["custom_domain"]):
            raise ValueError(f"{slug}: invalid custom domain")
        key = game["url"].rstrip("/").lower()
        if key in urls:
            raise ValueError(f"Duplicate game URL: {game['url']}")
        urls.add(key)
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", game.get("color", "")):
            raise ValueError(f"{slug}: color must be a six-digit hex colour")
        if "controls" in game and (not isinstance(game["controls"], list)
                or any(not isinstance(item, str) or not item.strip() for item in game["controls"])):
            raise ValueError(f"{slug}: controls must be a list of nonempty strings")
        if game.get("published", True):
            games.append(game)
    return games


def featured_order(games):
    chosen = arcade.picks(games)
    order = chosen + ["sugar-shack-shift", "newfoundland-ferry", "confederation-bridge", "last-rock-curling"]
    for game in games:
        game['featured'] = game['slug'] in chosen
    return sorted(games, key=lambda game: order.index(game["slug"]) if game["slug"] in order else len(order))


def detail_path(game):
    return f"/games/{game['slug']}/"


def read_guides(config):
    """Require a complete, hand-edited guide and two real recommendations per release."""
    slugs = {game["slug"] for game in config["games"]}
    published = {game["slug"] for game in config["games"] if game.get("published", True)}
    notes = {}
    for path in sorted((ROOT / "guides").glob("*.json")):
        for slug, guide in json.loads(path.read_text()).items():
            if slug not in slugs or slug in notes:
                raise ValueError(f"{path.name}: duplicate or unknown game {slug}")
            for field in ("heading", "strategy", "challenge"):
                if not isinstance(guide.get(field), str) or not guide[field].strip():
                    raise ValueError(f"{slug}: missing {field}")
            related = guide.get("related")
            if (not isinstance(related, list) or len(related) != 2 or
                    len(set(related)) != 2 or not set(related) <= slugs - {slug}):
                raise ValueError(f"{slug}: expected two different related games")
            notes[slug] = guide
    if published - notes.keys():
        raise ValueError(f"Missing game guide for {sorted(published - notes.keys())}")
    return notes


def umami_settings():
    """Only the public snippet goes into the build. Never read a reporting key."""
    empty = {"scriptUrl": "", "websiteId": "", "api": "https://api.umami.is/v1"}
    if os.environ.get("CONTEXT", "production") != "production":
        return empty
    url = os.environ.get("UMAMI_SCRIPT_URL", "").strip()
    website = os.environ.get("UMAMI_WEBSITE_ID", "").strip()
    if not url and not website:
        config = json.loads((ROOT / "umami.json").read_text())
        if set(config) != {"websiteId", "scriptUrl"}:
            raise ValueError("Only the public script URL and website ID belong in umami.json")
        url, website = config["scriptUrl"].strip(), config["websiteId"].strip()
    if not url and not website:
        return empty
    parsed = validate_url(url, "UMAMI_SCRIPT_URL")
    if (not re.fullmatch(r"[a-zA-Z0-9.-]+(?::[0-9]{1,5})?", parsed.netloc)
            or not re.fullmatch(r"/[a-zA-Z0-9._/-]+", parsed.path)
            or ".." in parsed.path or not re.fullmatch(r"[a-fA-F0-9-]{36}", website)):
        raise ValueError("Use the public Umami HTTPS script URL and website UUID")
    website_id = UUID(website)
    if not website_id.int:
        raise ValueError("Use the assigned Umami website UUID")
    api = empty["api"] if parsed.hostname == "cloud.umami.is" else f"https://{parsed.netloc}/api"
    return {"scriptUrl": url, "websiteId": str(website_id), "api": api}


def analytics_tag():
    settings = umami_settings()
    if not settings["websiteId"]:
        return ""
    return (f'<script defer src="/arcade/measurement.js" data-src="{esc(settings["scriptUrl"])}" '
            f'data-website-id="{settings["websiteId"]}" data-domains="funapps.ca,www.funapps.ca" '
            'data-do-not-track="true" data-exclude-search="true" data-exclude-hash="true"></script>')


def game_card(game, source="arcade"):
    classes = "arcade-card featured" if game.get("featured") else "arcade-card"
    event = f'data-umami-event="game-launch" data-umami-event-game="{esc(game["slug"])}" data-umami-event-source="{esc(source)}"'
    category = ("★ Featured · " if game.get("featured") and source=="arcade" else "") + game["category"]
    search = " ".join(game[field] for field in ("name", "description", "category"))
    cover = game_cover(game)
    variant = views.link(game['slug'], source)
    if variant:
        view = views.GAMES[game["slug"]]
        search += " " + view.play + " alternate views " + " ".join(label for _, label in views.angles(game["slug"]))
    if game["slug"] in views.STUDIO:
        search += " creative studio 8-bit paper postcard"
    picks = " ".join(key for key, members in COLLECTIONS.items() if game["slug"] in members)
    if game.get("featured"):
        picks += " featured"
    return f'''<article class="{classes}" data-slug="{game['slug']}" data-picks="{picks}" data-category="{esc(game['category'])}" data-search="{esc(search)}">
  <a {event} class="arcade-art" href="{esc(game['url'])}" style="--card-color: {game['color']}" tabindex="-1" aria-hidden="true">{cover}</a>{variant}
  <div class="arcade-body"><span class="game-tag">{esc(category)}</span>
    <h3><a {event} href="{esc(game['url'])}">{esc(game['name'])}</a></h3>
    <p>{esc(game['description'])}</p>
    <div class="arcade-actions"><a {event} class="arcade-direct" href="{esc(game['url'])}" aria-label="Play now, {esc(game['name'])}">Play now</a>
    <a class="arcade-about" href="{detail_path(game)}" aria-label="Tips and challenge for {esc(game['name'])}">Tips &amp; challenge</a></div>
  </div>
</article>'''


def game_cover(game, detail=False):
    slug = game["slug"]
    loading = "" if detail else ' loading="lazy"'
    return f'<img class="game-scene" src="/art/{slug}.webp" width="832" height="468" alt="" decoding="async"{loading}>'


def game_preview(slug):
    game_dir = ROOT / "standalone-games" / slug
    for directory in (game_dir / "web", game_dir / "project" / "public"):
        for name in ("og.jpg", "og.png"):
            if (directory / name).is_file():
                return directory / name
    return ROOT / "game-icons" / slug / "source.png"


def page_head(title, description, canonical, data=None, *, analytics=True, preview_url=None, preview_alt="", wide=False):
    if not preview_url:
        preview_url = "https://funapps.ca/art/maritime-harbour.webp"
        preview_alt = "The waterfront in Nova Scotia, home to the Harbour Arcade"
        wide = True
    preview = ""
    if preview_url:
        preview = (f'<meta property="og:image" content="{esc(preview_url)}"><meta property="og:image:alt" content="{esc(preview_alt)}">\n'
                   f'<meta name="twitter:image" content="{esc(preview_url)}"><meta name="twitter:image:alt" content="{esc(preview_alt)}">')
    if preview_url and '/art/share/' in preview_url:
        preview += arcade.card_dimensions()
    return f'''<!doctype html>
<html lang="en-CA"><head>
<meta charset="utf-8">{analytics_tag() if analytics else ""}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(canonical)}"><meta name="theme-color" content="#253f36">
<meta property="og:type" content="website"><meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}"><meta property="og:url" content="{esc(canonical)}">
<meta property="og:site_name" content="FunApps"><meta property="og:locale" content="en_CA"><meta name="twitter:card" content="{'summary_large_image' if wide else 'summary'}">
{preview}
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64 128x128 256x256">
  <link rel="icon" href="/favicon.png" type="image/png" sizes="96x96">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/detail.css">{arcade.assets()}
{('<script type="application/ld+json">' + json_ld(data) + '</script>') if data else ''}
</head><body><a class="skip-link" href="#main">Skip to content</a>
{arcade.bar()}'''


def detail_page(config, game, games, apps=(), guide=None, stories=None):
    base = config["base_url"].rstrip("/")
    guide = guide or read_guides(config)[game["slug"]]
    canonical = base + detail_path(game)
    slug = game["slug"]
    preview_url = f"{base}/art/share/{slug}.jpg"
    preview_alt = arcade.poster_description(game)
    guide_title = "How to play " + game["name"]
    game_id = game["url"] + "#game"
    data = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": canonical, "url": canonical,
         "name": guide_title, "description": game["description"], "inLanguage": "en-CA",
         "mainEntity": {"@id": game_id}},
        {"@type": "VideoGame", "@id": game_id, "name": game["name"],
         "description": game["description"], "url": game["url"],
         "image": [preview_url, f"{base}/art/{slug}.webp"],
         "gamePlatform": "Web browser", "genre": game["category"], "isAccessibleForFree": True},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "FunApps", "item": base + "/"},
            {"@type": "ListItem", "position": 2, "name": game["name"], "item": canonical}]}]}
    source_link = ""
    if sources := game.get("data_sources"):
        data["@graph"][1]["isBasedOn"] = [source["url"] for source in sources]
        links = [f'<a href="{esc(source["url"])}">{esc(source["name"])}</a>' for source in sources]
        source_link = '<p>Explore the records in ' + ' and '.join(links) + '.</p>'
    controls = ""
    if game.get("controls"):
        controls = '<section class="detail-instructions"><h2>How to play</h2><ul>' + "".join(
            f"<li>{esc(item)}</li>" for item in game["controls"]
        ) + "</ul></section>"
    companion = next((app for app in apps if app["related_game"]["slug"] == game["slug"]), None)
    app_link = (f'<p><a href="/apps/{companion["slug"]}/">{esc(companion["action"])} with {esc(companion["name"])}</a></p>'
                if companion else "")
    if stories is None:
        stories = bulletin.all_stories()
    story_link = "".join(f'<p>From the Harbour Bulletin · <a href="{bulletin.path(story)}">{esc(story["title"])}</a></p>'
                         for story in stories if story["game"] == slug)
    if slug in arcade.MODES:
        mode = arcade.MODE_COPY[slug]
        # Keep the guide link identical to the absolute canonical in the mode and sitemap.
        mode_url = arcade.mode_url(game)
        story_link += (f'<p><a href="{esc(mode_url)}">{esc(mode["name"])}</a>'
                       f' · {esc(mode["description"])}</p>')
    by_slug = {other["slug"]: other for other in games}
    related = [by_slug[slug] for slug in guide["related"] if slug in by_slug]
    note = 'Plays in your browser. No download needed.'
    if not game.get("local_bundle"):
        note = f'Plays at {esc(urlsplit(game["url"]).hostname)} in this tab.'
    links = app_link + story_link + source_link
    return page_head(guide_title + " | FunApps", game["description"], canonical, data,
                     preview_url=preview_url, preview_alt=preview_alt, wide=True) + f'''
<main id="main" class="detail-main">
<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">FunApps</a><span aria-hidden="true">/</span><span>{esc(game['name'])}</span></nav>
<section class="detail-hero">
<div class="detail-copy"><p class="eyebrow">{esc(game['category'])} · A FunApps game</p>
<h1>{esc(game['name'])}</h1><p class="detail-description">{esc(game['description'])}</p>
<div class="guide-actions" data-share-guide="{game['slug']}">
<a data-umami-event="game-launch" data-umami-event-game="{game['slug']}" data-umami-event-source="guide" class="button button-dark detail-play" href="{esc(game['url'])}">Play {esc(game['name'])}</a>
{views.link(slug, 'guide')}
{views.link(slug, 'guide', views.GAMES[slug].extra) if slug in views.GAMES and views.GAMES[slug].extra else ''}
<button type="button" data-share-trigger hidden>Share game</button>
<a id="poster" href="/art/share/{slug}.jpg" class="poster-link">View game poster</a>
<span role="status"></span><textarea readonly hidden rows="2" aria-label="Game link to copy"></textarea>
</div>
<p class="detail-note">{note}</p></div>
<aside class="challenge" aria-label="Player challenge">
<div class="detail-art" style="--card-color: {game['color']}">{game_cover(game, detail=True)}</div>
<div class="challenge-copy"><h2>Try this round</h2><p>{esc(guide["challenge"])}</p></div></aside>
</section>
<div class="guide-tips">{controls}<section class="strategy"><p class="game-tag">Playing tip</p>
<h2>{esc(guide["heading"])}</h2><p>{esc(guide["strategy"])}</p>{links}</section></div>
<section class="detail-related" aria-labelledby="more-title"><p class="eyebrow">Keep the good time going</p><h2 id="more-title">One more round?</h2><div class="arcade-grid">{''.join(game_card(other, "related") for other in related)}</div></section>
</main><footer class="detail-footer"><a href="/">Back to all FunApps</a><a href="/articles/">The Harbour Bulletin</a><span>Comments? <a href="mailto:jeffrey@funapps.ca">jeffrey@funapps.ca</a></span><a href="/privacy/">Privacy</a><a href="/contact/">About &amp; contact</a><a href="https://coolcode.ca/">Explore CoolCode</a></footer>
<dialog id="poster-dialog" aria-labelledby="poster-label">
  <header><h2 id="poster-label">{esc(game['name'])} poster</h2>
  <form method="dialog"><button aria-label="Close poster" autofocus>×</button></form></header>
  <div class="poster-sheet"><img width="1200" height="630" alt="{esc(preview_alt)}" data-picture></div>
  <div class="poster-tools">
    <a download="funapps-{slug}.jpg" href="/art/share/{slug}.jpg" data-umami-event="poster-download" data-umami-event-game="{slug}" data-umami-event-format="jpg">Download poster (JPG)</a>
    <a download="funapps-{slug}-art.webp" href="/art/posters/{slug}.webp" data-umami-event="poster-download" data-umami-event-game="{slug}" data-umami-event-format="webp">Artwork only (WebP)</a>
    <a class="poster-launch" href="/play/{slug}/" data-umami-event="game-launch" data-umami-event-game="{slug}" data-umami-event-source="guide-poster">Play game →</a>
  </div>
</dialog>
<script type="module" src="/arcade/poster.js"></script><script type="module" src="/share.mjs"></script></body></html>'''


def sitemap_urls(config, games, apps=None, stories=None):
    base = config["base_url"].rstrip("/")
    apps = lifestyle.read("apps.json") if apps is None else apps
    stories = bulletin.all_stories() if stories is None else stories
    urls = [base + "/", base + "/packet-trace/", base + bulletin.INDEX]
    urls.extend(base + bulletin.path(s) for s in stories)
    urls.extend(f"{base}/{slug}/" for slug in INFO_PAGES)
    urls.extend(base + path for path in lifestyle.routes(apps))
    for game in games:
        urls.append(base + detail_path(game))
        # A published local game is always discoverable, including new bundles.
        if game.get("local_bundle"):
            urls.append(game["url"])
            if game["slug"] in arcade.MODES:
                urls.append(arcade.mode_url(game))
    return urls


def publish_search(config, games, apps, stories):
    base = config["base_url"].rstrip("/")
    dates = {"/":config.get("homepage_updated_at"), "/packet-trace/":"2026-12-12",
             "/contact/":"2026-12-12", "/privacy/":"2026-12-12",
             bulletin.INDEX:max(s.get("modified", s["date"]) for s in stories)}
    dates["/views/"] = "2026-12-19"
    dates["/press/"] = "2026-12-12"
    dates["/"] = max(dates["/"] or "", dates[bulletin.INDEX])
    dates.update({path:lifestyle.modified(path) or lifestyle.CHECKED for path in lifestyle.routes(apps)})
    images = {"/press/": [f"/art/gameplay/{slug}.jpg" for slug in press.PICKS]}
    images["/views/"] = [f"/art/views/{slug}-new.jpg" for slug in views.GAMES]
    images["/views/"].extend(f"/art/views/{slug}-{v.extra.key}.jpg" for slug,v in views.GAMES.items() if v.extra)
    for story in stories:
        key = bulletin.path(story)
        dates[key] = story.get("modified", story["date"])
        images[key] = [bulletin.image(story)]
    for game in games:
        slug = game["slug"]
        guide, play = detail_path(game), urlsplit(game["url"]).path
        dates[guide] = game.get("detail_updated_at", config.get("game_pages_updated_at"))
        dates[play] = game.get("play_updated_at")
        for story in stories:
            if story["game"] == slug:
                for route in (play, guide):
                    dates[route] = max(dates[route] or "", story["date"])
        images[guide] = [f"/art/{slug}.webp", f"/art/posters/{slug}.webp"]
        images[play] = [f"/art/share/{slug}.jpg"]
        if slug in arcade.MODES:
            dates[urlsplit(arcade.mode_url(game)).path] = "2026-12-12"
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    img = "http://www.google.com/schemas/sitemap-image/1.1"
    ET.register_namespace("", ns)
    ET.register_namespace("image", img)
    full, arcade_only = ET.Element(f"{{{ns}}}urlset"), ET.Element(f"{{{ns}}}urlset")
    for url in sitemap_urls(config, games, apps, stories):
        path = urlsplit(url).path
        node = ET.SubElement(full, "url")
        ET.SubElement(node, "loc").text = url
        if modified := dates.get(path):
            ET.SubElement(node, "lastmod").text = date.fromisoformat(modified).isoformat()
        for asset in images.get(path, []):
            entry = ET.SubElement(node, f"{{{img}}}image")
            ET.SubElement(entry, f"{{{img}}}loc").text = base + asset
        if path.startswith(("/games/", "/play/")) or path == "/packet-trace/":
            arcade_only.append(node)
    for name, root in (("sitemap.xml", full), ("games-sitemap.xml", arcade_only)):
        ET.indent(root)
        ET.ElementTree(root).write(DIST / name, encoding="utf-8", xml_declaration=True)
    modes = {g["slug"]: arcade.MODES[g["slug"]] for g in games if g["slug"] in arcade.MODES}
    search_inventory.write(DIST, base, games, modes)
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {base}/sitemap.xml\n")


def build():
    config = json.loads((ROOT / "site.config.json").read_text())
    games = featured_order(validate_config(config))
    guides = read_guides(config)
    stories = bulletin.all_stories()
    apps = lifestyle.read("apps.json")
    # Framework bundles are committed alongside their source, keeping the hub's
    # deployment dependency-free. Never publish a catalogue link to a missing game.
    for game in games:
        if game.get("local_bundle"):
            bundle = ROOT / "standalone-games" / game["slug"] / "web"
            if not (bundle / "index.html").is_file():
                raise ValueError(f"{game['slug']}: missing web/index.html; build the game first")
    ads = publisher.settings()
    source = (ROOT / "index.html").read_text()
    markers = ("<!-- SCENE_DATA -->", "<!-- SCENE_FALLBACK -->", "<!-- STRUCTURED_DATA -->", "<!-- GAME_COUNT -->", "<!-- CATALOGUE_START -->", "<!-- CATALOGUE_END -->")
    for marker in markers:
        if source.count(marker) != 1:
            raise ValueError(f"index.html must contain exactly one {marker}")
    base = config["base_url"].rstrip("/")
    data = {"@type": "CollectionPage", "url": base + "/",
            "name": config["title"], "description": config["description"],
            "mainEntity": {"@type": "ItemList", "numberOfItems": len(games) + len(apps), "itemListElement": [
                {"@type": "ListItem", "position": position, "name": game["name"],
                 "url": base + detail_path(game)} for position, game in enumerate(games, 1)] + [
                    {"@type":"ListItem", "position":position, "name":app["name"], "url":base + "/apps/" + app["slug"] + "/"}
                    for position, app in enumerate(apps, len(games) + 1)]}}
    data = {"@context":"https://schema.org", "@graph":[
        {"@type":"WebSite", "@id":base + "/#site", "name":"FunApps", "alternateName":"FunApps Canada",
         "url":base + "/", "inLanguage":"en-CA", "publisher":{"@id":base + "/#publisher"}},
        {"@type":"Organization", "@id":base + "/#publisher", "name":"FunApps", "url":base + "/",
         "logo":base + "/apple-touch-icon.png", "email":"jeffrey@funapps.ca"},
        {**data, "isPartOf":{"@id":base + "/#site"}, "inLanguage":"en-CA"}]}
    source = source.replace("<!-- LEAD_STORY -->", bulletin.lead(stories[0]))
    source = source.replace("<!-- RECENT_STORIES -->", bulletin.recent_links([s for s in stories[1:] if s != bulletin.LIGHTS]))
    source = source.replace("<!-- STRUCTURED_DATA -->", '<script type="application/ld+json">' + json_ld(data) + '</script>')
    descriptions = json.loads((ROOT / "poster-descriptions.json").read_text())
    for game in games:
        game["poster_alt"] = descriptions.get(game["slug"])
    public_scenes, scene_editor = scenes.catalogue(games)
    source = scenes.homepage(source, public_scenes)
    news = "".join(
        f'<a href="/play/{slug}/" data-umami-event="game-launch" data-umami-event-game="{slug}" '
        f'data-umami-event-source="bulletin"><img src="/icons/{slug}.png" width="44" height="44" '
        f'alt="" loading="lazy"><span><strong>{esc(name)} <span aria-hidden="true">→</span></strong>'
        f'{esc(note)}</span></a>'
        for slug, (name, note) in ARCADE_NEWS.items() if any(g["slug"] == slug for g in games))
    source = source.replace("<!-- ARCADE_NEWS -->", news)
    source = source.replace("<!-- APP_SHELVES -->", lifestyle.home_sections(apps))
    source = source.replace("<!-- ANALYTICS -->", analytics_tag())
    source = source.replace("<!-- ARCADE_ASSETS -->", arcade.assets())
    source = source.replace("<!-- FIND_GAMES -->", arcade.finder())
    source = source.replace("<!-- SITE_TITLE -->", esc(config["title"]))
    source = source.replace("<!-- SITE_DESCRIPTION -->", esc(config["description"]))
    source = source.replace("<!-- FEATURE_COUNT -->", str(len(arcade.picks(games))))
    source = source.replace("<!-- PUBLISHER_VERIFICATION -->", publisher.verification(ads))
    source = source.replace("<!-- GAME_COUNT -->", str(len(games)))
    source = re.sub(r"<!-- CATALOGUE_START -->.*?<!-- CATALOGUE_END -->",
                    lambda _: '<div class="arcade-grid" id="arcade-grid">\n' + "\n".join(game_card(game) for game in games) + '\n</div>',
                    source, flags=re.S)
    # Clean only generated output, after checking source/config to avoid a partial build.
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()
    (DIST / "index.html").write_text(source)
    if ads.publisher:
        (DIST / "ads.txt").write_text(f"google.com, {ads.publisher}, DIRECT, f08c47fec0942fa0\n")
    if ads.article_slot:
        shutil.copy2(ROOT / "publisher" / "editorial-ad.js", DIST / "editorial-ad.js")
    for slug, (title, description) in INFO_PAGES.items():
        destination = DIST / slug
        destination.mkdir()
        if slug == "views":
            views.publish(destination, base, games, page_head, title, description, bulletin.FOOTER)
            continue
        if slug == "press":
            continue
        body = (ROOT / "publisher" / (slug + ".html")).read_text(encoding="utf-8")
        if slug == "privacy":
            body = publisher.privacy_body(body, bool(analytics_tag()), ads)
        schema = {"@context":"https://schema.org", "@type":"ContactPage" if slug == "contact" else "WebPage",
                  "name":title, "url":f"{base}/{slug}/", "description":description, "inLanguage":"en-CA"}
        if slug == "contact":
            schema["mainEntity"] = {"@type":"Person","name":"Jeffrey Dyer","email":"jeffrey@funapps.ca"}
        head = page_head(title + " | FunApps", description, f"{base}/{slug}/", schema, analytics=False)
        footer = '<footer class="detail-footer"><a href="/">FunApps home</a><a href="/privacy/">Privacy</a><a href="/contact/">About &amp; contact</a></footer>'
        (destination / "index.html").write_text(head + body + footer + "</body></html>", encoding="utf-8")
    for name in PUBLIC_FILES:
        shutil.copy2(ROOT / name, DIST / name)
    # Serve the same portable sharing module on guides and in the standalone curling release.
    shutil.copy2(ROOT / "standalone-games/last-rock-curling/web/share.mjs", DIST / "share.mjs")
    shutil.copytree(ROOT / "art", DIST / "art")
    title, description = INFO_PAGES["press"]
    press_url = base + "/press/"
    press_schema = {"@context": "https://schema.org", "@type": "CollectionPage", "url": press_url,
                    "name": title, "description": description, "inLanguage": "en-CA"}
    press_head = page_head(title + " | FunApps", description, press_url, press_schema,
                           preview_url=base + "/art/share/harbour-lights.jpg",
                           preview_alt=descriptions["harbour-lights"], wide=True)
    press_body = press.publish(DIST / "press", base, games)
    (DIST / "press/index.html").write_text(press_head + press_body + bulletin.FOOTER + "</body></html>")
    icons = DIST / "icons"
    shutil.copytree(ROOT / "activity-icons", icons)
    for slug in [game["slug"] for game in games] + ["packet-trace"]:
        shutil.copy2(ROOT / "game-icons" / slug / "favicon.png", icons / (slug + ".png"))
    packet_dir = DIST / "packet-trace"
    packet_dir.mkdir()
    for name in PACKET_FILES:
        shutil.copy2(ROOT / "packet-trace" / name, packet_dir / name)
    apply_favicons("packet-trace", packet_dir)
    packet = (packet_dir / "index.html").read_text()
    packet_url = base + "/packet-trace/"
    packet_data = {"@context":"https://schema.org", "@type":"VideoGame", "name":"Packet Trace",
                   "url":packet_url, "gamePlatform":"Web browser", "isAccessibleForFree":True,
                   "image":base+"/icons/packet-trace.png", "inLanguage":"en-CA"}
    packet = packet.replace("</head>", f'''<link rel="canonical" href="{packet_url}">
{analytics_tag()}<meta name="funapps-game-id" content="packet-trace">
<meta property="og:title" content="Packet Trace | FunApps">
<meta property="og:type" content="website"><meta property="og:url" content="{packet_url}">
<meta property="og:description" content="Solve three fictional network puzzles in Dartmouth, Langley and the Yukon.">
<meta property="og:image" content="{base}/icons/packet-trace.png">
<script type="application/ld+json">{json_ld(packet_data)}</script></head>''')
    (packet_dir / "index.html").write_text(packet)
    previews = DIST / "previews"
    previews.mkdir()
    arcade.write_directory(DIST, games, arcade.picks(games))
    bulletin.admin_status(DIST, stories)
    scenes.write_editor(DIST, scene_editor)
    scenes.write_press_kit(DIST, games)
    measurement = umami_settings()
    (DIST / "admin/stats/settings.json").write_text(json.dumps(measurement) + "\n")
    rewrites = {g["legacy_url"]: g["url"] for g in games if g.get("legacy_url")}
    rewrites["https://clams-funapps.netlify.app/"] = base + "/play/clams-and-chips/"
    for game in games:
        destination = DIST / "games" / game["slug"]
        destination.mkdir(parents=True)
        preview = game_preview(game["slug"])
        shutil.copy2(preview, previews / (game["slug"] + preview.suffix))
        (destination / "index.html").write_text(detail_page(config, game, games, apps, guides[game["slug"]], stories))
        apply_favicons(game["slug"], destination)
        if game.get("local_bundle"):
            reading = [(bulletin.path(s), s["title"]) for s in stories if s["game"] == game["slug"]]
            arcade.build_play(DIST, game, dict(guides[game["slug"]], reading=reading), rewrites, analytics_tag())
    three_shared.publish(DIST)
    bulletin.publish(DIST, base, games, stories, page_head, publisher.article_placement(ads))
    lifestyle.publish(DIST, base, page_head, apps)
    publish_search(config, games, apps, stories)
    (DIST / "_redirects").write_text(
        f"https://www.funapps.ca/* {base}/:splat 301!\n"
        "/sitemap.php /sitemap.xml 301\n"
        "/favicon.svg /favicon.png 301\n")
    headers = "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n"
    for slug in ("harbour-lights", "yesterdays-internet"):
        headers += f"/play/{slug}/*\n  Content-Security-Policy: frame-ancestors 'self' https://coolcode.ca\n"
    headers += ("/admin/*\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n"
                "  X-Robots-Tag: noindex, nofollow\n")
    api = urlsplit(measurement["api"])
    for route, origin in (("/admin/", "https://api.github.com"),
                          ("/admin/index.html", "https://api.github.com"),
                          ("/admin/scenes/*", "https://api.github.com"),
                          ("/admin/setup/*", ""),
                          ("/admin/seo/*", ""),
                          ("/admin/stats/*", f"{api.scheme}://{api.netloc}")):
        headers += (route + "\n  Content-Security-Policy: default-src 'none'; "
                    "img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; "
                    f"connect-src 'self' {origin}; object-src 'none'; form-action 'none'; "
                    "frame-ancestors 'none'; base-uri 'none'\n")
    (DIST / "_headers").write_text(headers)
    missing = page_head("Page not found | FunApps", "That page is missing. Find your next game at FunApps.", base + "/404.html", analytics=False)
    missing = missing.replace("</head>", '<meta name="robots" content="noindex">\n</head>')
    (DIST / "404.html").write_text(missing + '<main id="main" class="detail-main missing-page"><p class="eyebrow">404 · A wrong turn</p><h1>This one got away.</h1><p>There is plenty more to play. Head back to the games and pick something good.</p><a class="button button-dark" href="/">Back to FunApps</a></main></body></html>')
    print(f"Built {len(games)} game pages and {len(sitemap_urls(config, games))} sitemap URLs in dist/")


if __name__ == "__main__":
    build()
