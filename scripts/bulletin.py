"""The Harbour Bulletin. Use the same story records for discovery, guides and the sitemap."""
from datetime import date
from html import escape
import json
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / "articles"
INDEX = "/articles/"
PUBLISHER = {"@type": "Organization", "name": "FunApps", "url": "https://funapps.ca/"}
FOOTER = """<footer class="detail-footer">
<a href="/articles/">The Harbour Bulletin</a><a href="/#arcade">All games</a>
<span>Comments? <a href="mailto:jeffrey@funapps.ca">jeffrey@funapps.ca</a></span>
<a href="/contact/">About &amp; contact</a><a href="/privacy/">Privacy</a></footer>"""
LOCKS = dict(slug="rideau-canal-locks", title="How do Rideau Canal locks lift a boat?",
             game="rideau-lockmaster", date="2026-12-12",
             description="Try a Rideau Canal lock in cross-section. Work out why a boat going uphill needs a drain first, then follow the shortest route in Rideau Lockmaster.")
LIGHTS = dict(slug="reading-the-lights", title="How to read a lighthouse at Peggy’s Cove",
              game="harbour-lights", date="2026-12-12",
              description="Run two Canadian lights side by side, measure the dark gaps and discover why the wharf and the point keep different time.")
ARROW = dict(slug="avro-arrow-black-friday", title="Canada’s other Black Friday: the day the Avro Arrow was cancelled",
             game="avro-arrow", date="2026-11-26", modified="2026-12-12",
             description="Why did Canadians call February 20, 1959 Black Friday? Trace the cancellation of the Avro Arrow and the very different history of the shopping holiday.")


def path(story):
    return INDEX + story["slug"] + "/"


def all_stories():
    notes = json.loads((ROOT / "field-notes.json").read_text())
    records = [LOCKS, *notes, LIGHTS, ARROW]
    seen = set()
    for story in records:
        key = story["slug"]
        if not re.fullmatch("[a-z0-9]+(-[a-z0-9]+)*", key) or key in seen:
            raise ValueError("Invalid or duplicate story slug " + key)
        seen.add(key)
        date.fromisoformat(story["date"])
    return records


def image(story):
    if story == LIGHTS:
        return "/play/harbour-lights/coast.webp"
    return f'/art/posters/{story["game"]}.webp'


def recent_links(stories):
    return ''.join(f"""<a href="{path(s)}" data-umami-event="story-open" data-umami-event-story="{s['slug']}" data-umami-event-source="bulletin">
<img src="/icons/{s['game']}.png" width="50" height="50" loading="lazy" alt="">
<span>{escape(s['title'])}</span><span aria-hidden="true">→</span></a>""" for s in stories[:3])


def write_feed(dest, base, stories, title, description):
    feed = ET.Element("rss", version="2.0")
    channel = ET.SubElement(feed, "channel")
    for key, value in (("title", title), ("link", base + INDEX), ("description", description), ("language", "en-CA")):
        ET.SubElement(channel, key).text = value
    for story in stories:
        item = ET.SubElement(channel, "item")
        url = base + path(story)
        for key, value in (("title", story["title"]), ("link", url), ("guid", url), ("description", story["description"])):
            ET.SubElement(item, key).text = value
    ET.indent(feed)
    ET.ElementTree(feed).write(dest / "feed.xml", encoding="utf-8", xml_declaration=True)


def publish(dist, base, games, stories, page_head, ad):
    by_slug = {g["slug"]:g for g in games}
    dest = dist / "articles"
    dest.mkdir(exist_ok=True)
    cards = []
    for story in stories:
        slug, title = story["slug"], story["title"]
        game = by_slug[story["game"]]
        target = dest / slug
        target.mkdir()
        canonical = base + path(story)
        picture = image(story)
        alt = "A Canadian lighthouse above the water at night" if story == LIGHTS else game["poster_alt"]
        revised = story.get("modified", story["date"])
        schema = {"@context": "https://schema.org", "@type": "Article",
                  "headline": title, "description": story["description"], "url": canonical,
                  "mainEntityOfPage": canonical, "datePublished": story["date"],
                  "dateModified": revised, "inLanguage": "en-CA",
                  "author": dict(PUBLISHER, url=base + "/contact/"), "publisher": PUBLISHER,
                  "image": base + picture, "mentions": {"@type":"VideoGame","@id":game["url"] + "#game","name":game["name"],"url":game["url"]}}
        short = "Canada’s Other Black Friday: The Avro Arrow, 1959" if story == ARROW else title
        head = page_head(short + " | FunApps", story["description"], canonical, schema,
                         preview_url=base+picture, preview_alt=alt, wide=True)
        styles = {"reading-the-lights": ["signals"], "rideau-canal-locks": ["field", "locks"],
                  "avro-arrow-black-friday": []}.get(slug, ["field"])
        css = "".join(f'<link rel="stylesheet" href="/articles/{style}.css">' for style in styles)
        head = head.replace('property="og:type" content="website"', 'property="og:type" content="article"')
        head = head.replace("</head>", f'<meta property="article:published_time" content="{story["date"]}">{css}</head>')
        body = (ROOT / (slug + ".html")).read_text()
        if story == ARROW:
            body = body.replace("<!-- ARTICLE_AD -->", ad).replace("<!-- ARROW_PLAY_URL -->", escape(game["url"]))
        if story == LIGHTS:
            shutil.copy2(ROOT / "compare.mjs", target / "compare.mjs")
        (target / "index.html").write_text(head + body + FOOTER + "</body></html>")
        cards.append(f"""<article><a href="{path(story)}" data-umami-event="story-open" data-umami-event-source="stories" data-umami-event-story="{slug}">
<img src="/art/posters/{game["slug"]}.webp" width="768" height="512" alt="" {'loading="lazy"' if len(cards) > 1 else ''}>
<div><span>{escape(game["name"])}</span>
<h2>{escape(title)}</h2><p>{escape(story['description'])}</p><b>Read the story →</b></div></a></article>""")
    for name in ("field.css", "locks.mjs", "locks.css", "signals.css", "bulletin.css"):
        shutil.copy2(ROOT / name, dest / name)
    title = "The Harbour Bulletin"
    description = "Canadian stories behind the games. Try a canal lock, learn to score a curling end and compare two lighthouse signals at Peggy’s Cove."
    write_feed(dest, base, stories, title, description)
    schema = {"@context":"https://schema.org","@type":"CollectionPage","name":title,
              "url":base+INDEX,"description":description,"inLanguage":"en-CA",
              "mainEntity":{"@type":"ItemList","itemListElement":[
                  {"@type":"ListItem","position":n,"name":s["title"],"url":base+path(s)}
                  for n,s in enumerate(stories,1)]}}
    head = page_head(title + " | Canadian game stories from FunApps", description, base+INDEX, schema,
                     preview_url=base+image(stories[0]), preview_alt=by_slug[stories[0]["game"]]["poster_alt"], wide=True)
    head = head.replace("</head>", '<link rel="stylesheet" href="/articles/bulletin.css"><link rel="alternate" type="application/rss+xml" title="The Harbour Bulletin" href="/articles/feed.xml"></head>')
    (dest / "index.html").write_text(head + f"""<main id="main" class="press">
<div class="mast"><p><img src="/arcade/flag.svg" width="42" height="21" alt=""> FunApps Canada <a class="feed" href="/articles/feed.xml">RSS feed</a></p>
<h1>The Harbour Bulletin</h1>
<p>What can a fallen pin do for a spare? Why are two lights at Peggy’s Cove flashing at different speeds? Pick a story and try it in the arcade.</p></div>
<div class="issues">{''.join(cards)}</div></main>""" + FOOTER + "</body></html>")
