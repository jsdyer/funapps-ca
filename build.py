#!/usr/bin/env python3
"""Build the static FunApps hub from its editable catalogue. No dependencies."""

import html
import os
from uuid import UUID
from scripts import lifestyle, publisher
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
BLACK_FRIDAY_PATH = "/articles/avro-arrow-black-friday/"
BLACK_FRIDAY_PUBLISHED = "2026-11-26"
INFO_PAGES = {
    "privacy": ("Privacy at FunApps", "How FunApps handles browser saves, hosting, analytics and advertising."),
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
    return sorted(games, key=lambda game: not game.get("featured", False))


def detail_path(game):
    return f"/games/{game['slug']}/"


def analytics_tag():
    url = os.environ.get("UMAMI_SCRIPT_URL", "").strip()
    website = os.environ.get("UMAMI_WEBSITE_ID", "").strip()
    if not url and not website:
        return ""
    validate_url(url, "UMAMI_SCRIPT_URL")
    website_id = UUID(website)
    return f'<script defer src="{esc(url)}" data-website-id="{website_id}" data-domains="funapps.ca,www.funapps.ca" data-do-not-track="true"></script>'


def game_card(game, source="arcade"):
    classes = "arcade-card featured" if game.get("featured") else "arcade-card"
    event = f'data-umami-event="game-launch" data-umami-event-game="{esc(game["slug"])}" data-umami-event-source="{esc(source)}"'
    category = ("Featured · " if game.get("featured") else "") + game["category"]
    search = " ".join(game[field] for field in ("name", "description", "category"))
    return f'''<article class="{classes}" data-category="{esc(game['category'])}" data-search="{esc(search)}">
  <a {event} class="arcade-art" href="{esc(game['url'])}" style="--card-color: {game['color']}" tabindex="-1" aria-hidden="true"><img src="/icons/{game['slug']}.png" alt="" width="84" height="84" loading="lazy" decoding="async"></a>
  <div class="arcade-body"><span class="game-tag">{esc(category)}</span>
    <h3><a {event} href="{esc(game['url'])}">{esc(game['name'])}</a></h3>
    <p>{esc(game['description'])}</p>
    <div class="arcade-actions"><a {event} class="arcade-direct" href="{esc(game['url'])}" aria-label="Play now, {esc(game['name'])}">Play now</a>
    <a class="arcade-about" href="{detail_path(game)}" aria-label="About this game, {esc(game['name'])}">About this game</a></div>
  </div>
</article>'''


def game_preview(slug):
    game_dir = ROOT / "standalone-games" / slug
    for directory in (game_dir / "web", game_dir / "project" / "public"):
        for name in ("og.jpg", "og.png"):
            if (directory / name).is_file():
                return directory / name
    return ROOT / "game-icons" / slug / "source.png"


def page_head(title, description, canonical, data=None, *, analytics=True, preview_url=None, preview_alt="", wide=False):
    preview = ""
    if preview_url:
        preview = (f'<meta property="og:image" content="{esc(preview_url)}"><meta property="og:image:alt" content="{esc(preview_alt)}">\n'
                   f'<meta name="twitter:image" content="{esc(preview_url)}"><meta name="twitter:image:alt" content="{esc(preview_alt)}">')
    return f'''<!doctype html>
<html lang="en-CA"><head>
<meta charset="utf-8">{analytics_tag() if analytics else ""}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(canonical)}"><meta name="theme-color" content="#253f36">
<meta property="og:type" content="website"><meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}"><meta property="og:url" content="{esc(canonical)}">
<meta property="og:site_name" content="FunApps"><meta name="twitter:card" content="{'summary_large_image' if wide else 'summary'}">
{preview}
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64 128x128 256x256">
  <link rel="icon" href="/favicon.png" type="image/png" sizes="96x96">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/detail.css">
{('<script type="application/ld+json">' + json_ld(data) + '</script>') if data else ''}
</head><body><a class="skip-link" href="#main">Skip to content</a>
<header class="site-header"><div class="header-inner detail-header"><a class="brand" href="/" aria-label="FunApps home"><span class="brand-mark" aria-hidden="true">✳</span> funapps<span>.ca</span></a><a href="/#arcade">All games</a></div></header>'''


def detail_page(config, game, games, apps=()):
    base = config["base_url"].rstrip("/")
    canonical = base + detail_path(game)
    preview = game_preview(game["slug"])
    preview_url = f"{base}/previews/{game['slug']}{preview.suffix}"
    data = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": canonical, "url": canonical,
         "name": game["name"] + " | FunApps", "description": game["description"],
         "mainEntity": {"@id": canonical + "#game"}},
        {"@type": "VideoGame", "@id": canonical + "#game", "name": game["name"],
         "description": game["description"], "url": game["url"],
         "image": preview_url,
         "gamePlatform": "Web browser", "applicationCategory": "Game"},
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
    story_link = (f'<p><a href="{BLACK_FRIDAY_PATH}">Read the story behind Canada’s other Black Friday</a></p>'
                  if game["slug"] == "avro-arrow" else "")
    related = sorted((other for other in games if other["slug"] != game["slug"]),
                     key=lambda other: other["category"] != game["category"])[:3]
    return page_head(game["name"] + " — Play online | FunApps", game["description"], canonical, data,
                     preview_url=preview_url, preview_alt=f"Artwork for {game['name']}", wide=preview.stem == "og") + f'''
<main id="main" class="detail-main">
<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">FunApps</a><span aria-hidden="true">/</span><span>{esc(game['name'])}</span></nav>
<section class="detail-hero">
<div class="detail-copy"><p class="eyebrow">{esc(game['category'])} · A FunApps game</p>
<h1>{esc(game['name'])}</h1><p class="detail-description">{esc(game['description'])}</p>
<div class="guide-actions" data-share-guide="{game['slug']}">
<a data-umami-event="game-launch" data-umami-event-game="{game['slug']}" data-umami-event-source="guide" class="button button-dark detail-play" href="{esc(game['url'])}">Play {esc(game['name'])}</a>
<button type="button" data-share-trigger hidden>Share game</button>
<span role="status"></span><textarea readonly hidden rows="2" aria-label="Game link to copy"></textarea>
</div>
<p class="detail-note">Opens the game in this tab. No download needed.</p>{app_link}{story_link}{source_link}</div>
<div class="detail-art" style="--card-color: {game['color']}" aria-hidden="true"><img src="/icons/{game['slug']}.png" alt="" width="128" height="128"><span class="detail-art-label">A little time, well wasted.</span></div>
</section>{controls}
<section class="detail-related" aria-labelledby="more-title"><p class="eyebrow">Keep the good time going</p><h2 id="more-title">One more round?</h2><div class="arcade-grid">{''.join(game_card(other, "related") for other in related)}</div></section>
</main><footer class="detail-footer"><a href="/">Back to all FunApps</a><a href="/privacy/">Privacy</a><a href="/contact/">About &amp; contact</a><a href="https://coolcode.ca/">Explore CoolCode</a></footer>
<script type="module" src="/share.mjs"></script></body></html>'''


def black_friday_page(base, games, ads=None):
    canonical = base + BLACK_FRIDAY_PATH
    headline = "Canada’s other Black Friday: the day the Avro Arrow was cancelled"
    description = "Discover Canada’s aviation Black Friday on February 20, 1959, how it differs from retail Black Friday and Cyber Monday, and play the free Avro Arrow game."
    arrow = next(game for game in games if game["slug"] == "avro-arrow")
    data = {"@context": "https://schema.org", "@type": "Article",
            "headline": headline, "description": description, "url": canonical,
            "mainEntityOfPage": canonical, "datePublished": BLACK_FRIDAY_PUBLISHED,
            "dateModified": BLACK_FRIDAY_PUBLISHED, "inLanguage": "en-CA",
            "author": {"@type": "Organization", "name": "FunApps", "url": base + "/"},
            "publisher": {"@type": "Organization", "name": "FunApps", "url": base + "/"}}
    head = page_head("Canada’s Other Black Friday: The Avro Arrow, 1959 | FunApps",
                     description, canonical, data)
    head = head.replace('property="og:type" content="website"', 'property="og:type" content="article"')
    head = head.replace("</head>", f'<meta property="article:published_time" content="{BLACK_FRIDAY_PUBLISHED}">\n</head>')
    body = (ROOT / "articles" / "avro-arrow-black-friday.html").read_text(encoding="utf-8")
    body = body.replace("<!-- ARTICLE_AD -->", publisher.article_placement(ads or publisher.Adsense()))
    return head + body.replace("<!-- ARROW_PLAY_URL -->", esc(arrow["url"]))


def sitemap_urls(config, games, apps=None):
    base = config["base_url"].rstrip("/")
    host = urlsplit(base).hostname
    urls = [base + "/"] + [base + detail_path(game) for game in games] + [base + "/packet-trace/", base + BLACK_FRIDAY_PATH]
    urls.extend(f"{base}/{slug}/" for slug in INFO_PAGES)
    if apps is None:
        apps = lifestyle.read("apps.json")
    urls.extend(base + path for path in lifestyle.routes(apps))
    # A verified funapps.ca domain property covers these subdomains, but not
    # unrelated netlify.app hostnames. Keep those launch links out of this sitemap.
    for game in games:
        target = urlsplit(game["url"]).hostname
        if game.get("include_play_url_in_sitemap") and (target == host or target.endswith("." + host)):
            urls.append(game["url"])
    return list(dict.fromkeys(urls))


def build():
    config = json.loads((ROOT / "site.config.json").read_text())
    games = validate_config(config)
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
    markers = ("<!-- STRUCTURED_DATA -->", "<!-- GAME_COUNT -->", "<!-- CATALOGUE_START -->", "<!-- CATALOGUE_END -->")
    for marker in markers:
        if source.count(marker) != 1:
            raise ValueError(f"index.html must contain exactly one {marker}")
    base = config["base_url"].rstrip("/")
    data = {"@context": "https://schema.org", "@type": "CollectionPage", "url": base + "/",
            "name": config["title"], "description": config["description"],
            "mainEntity": {"@type": "ItemList", "numberOfItems": len(games) + len(apps), "itemListElement": [
                {"@type": "ListItem", "position": position, "name": game["name"],
                 "url": base + detail_path(game)} for position, game in enumerate(games, 1)] + [
                    {"@type":"ListItem", "position":position, "name":app["name"], "url":base + "/apps/" + app["slug"] + "/"}
                    for position, app in enumerate(apps, len(games) + 1)]}}
    source = source.replace("<!-- STRUCTURED_DATA -->", '<script type="application/ld+json">' + json_ld(data) + '</script>')
    source = source.replace("<!-- APP_SHELVES -->", lifestyle.home_sections(apps))
    source = source.replace("<!-- ANALYTICS -->", analytics_tag())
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
        body = (ROOT / "publisher" / (slug + ".html")).read_text(encoding="utf-8")
        if slug == "privacy":
            body = publisher.privacy_body(body, bool(analytics_tag()), ads)
        head = page_head(title + " | FunApps", description, f"{base}/{slug}/", analytics=False)
        footer = '<footer class="detail-footer"><a href="/">FunApps home</a><a href="/privacy/">Privacy</a><a href="/contact/">About &amp; contact</a></footer>'
        (destination / "index.html").write_text(head + body + footer + "</body></html>", encoding="utf-8")
    for name in PUBLIC_FILES:
        shutil.copy2(ROOT / name, DIST / name)
    # Serve the same portable sharing module on guides and in the standalone curling release.
    shutil.copy2(ROOT / "standalone-games/last-rock-curling/web/share.mjs", DIST / "share.mjs")
    shutil.copytree(ROOT / "art", DIST / "art")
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
    packet = packet.replace("</head>", f'<link rel="canonical" href="{esc(base)}/packet-trace/">\n</head>')
    (packet_dir / "index.html").write_text(packet)
    previews = DIST / "previews"
    previews.mkdir()
    for game in games:
        destination = DIST / "games" / game["slug"]
        destination.mkdir(parents=True)
        preview = game_preview(game["slug"])
        shutil.copy2(preview, previews / (game["slug"] + preview.suffix))
        (destination / "index.html").write_text(detail_page(config, game, games, apps))
        apply_favicons(game["slug"], destination)
        if game.get("local_bundle"):
            play_dir = DIST / "play" / game["slug"]
            shutil.copytree(ROOT / "standalone-games" / game["slug"] / "web", play_dir)
            apply_favicons(game["slug"], play_dir)
            page = (play_dir / "index.html").read_text()
            page = page.replace("<!-- OPTIONAL_GAME_ANALYTICS -->", analytics_tag())
            page = re.sub(r'<link\b[^>]*rel=[\"\']canonical[\"\'][^>]*>\s*', '', page, flags=re.I)
            page = page.replace("</head>", f'<link rel="canonical" href="{esc(game["url"])}">\n<meta name="funapps-game-id" content="{game["slug"]}">\n</head>', 1)
            (play_dir / "index.html").write_text(page)
    story = DIST / BLACK_FRIDAY_PATH.strip("/")
    story.mkdir(parents=True)
    (story / "index.html").write_text(black_friday_page(base, games, ads), encoding="utf-8")
    lifestyle.publish(DIST, base, page_head, apps)
    app_urls = {base + path for path in lifestyle.routes(apps)}
    ET.register_namespace("", "http://www.sitemaps.org/schemas/sitemap/0.9")
    sitemap = ET.Element("{http://www.sitemaps.org/schemas/sitemap/0.9}urlset")
    for url in sitemap_urls(config, games):
        element = ET.SubElement(sitemap, "url")
        ET.SubElement(element, "loc").text = url
        modified = config.get("updated_at") if url == base + "/packet-trace/" else None
        if url == base + "/":
            modified = config.get("homepage_updated_at", config.get("updated_at"))
        if url == base + BLACK_FRIDAY_PATH:
            modified = BLACK_FRIDAY_PUBLISHED
        if url in app_urls:
            modified = lifestyle.CHECKED
        for game in games:
            if url == base + detail_path(game):
                modified = game.get("detail_updated_at", config.get("game_pages_updated_at"))
                break
            if url == game["url"]:
                modified = game.get("play_updated_at")
                break
        if modified:
            ET.SubElement(element, "lastmod").text = date.fromisoformat(modified).isoformat()
    ET.indent(sitemap)
    ET.ElementTree(sitemap).write(DIST / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nAllow: {BLACK_FRIDAY_PATH}\n\nSitemap: {base}/sitemap.xml\n")
    (DIST / "_redirects").write_text(
        f"https://www.funapps.ca/* {base}/:splat 301!\n"
        "/games-sitemap.xml /sitemap.xml 301\n/sitemap.php /sitemap.xml 301\n"
        "/favicon.svg /favicon.png 301\n")
    headers = "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n"
    for slug in ("harbour-lights", "yesterdays-internet"):
        headers += f"/play/{slug}/*\n  Content-Security-Policy: frame-ancestors 'self' https://coolcode.ca\n"
    (DIST / "_headers").write_text(headers)
    missing = page_head("Page not found | FunApps", "That page is missing. Find your next game at FunApps.", base + "/404.html")
    missing = missing.replace("</head>", '<meta name="robots" content="noindex">\n</head>')
    (DIST / "404.html").write_text(missing + '<main id="main" class="detail-main missing-page"><p class="eyebrow">404 · A wrong turn</p><h1>This one got away.</h1><p>There is plenty more to play. Head back to the games and pick something good.</p><a class="button button-dark" href="/">Back to FunApps</a></main></body></html>')
    print(f"Built {len(games)} game pages and {len(sitemap_urls(config, games))} sitemap URLs in dist/")


if __name__ == "__main__":
    build()
