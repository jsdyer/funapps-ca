"""The Harbour Bulletin. Use the same story records for discovery, guides and the sitemap."""
from datetime import date, datetime, time
from email.utils import format_datetime
from urllib.parse import urlsplit
from scripts.release_bulletin import HALIFAX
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


def scheduled(folder=ROOT):
    """Validate the whole commissioning list, including all future editions."""
    entries = {}
    for source in sorted((folder / "queue").glob("*.json")):
        for entry in json.loads(source.read_text()):
            key = entry["slug"]
            if key in entries or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", key):
                raise ValueError(f"Invalid or repeated story {key}")
            for field in ("game", "title", "description", "question", "answer", "challenge"):
                if not isinstance(entry.get(field), str) or not entry[field].strip():
                    raise ValueError(f"{key}: missing {field}")
            if not entry["sources"] or len(entry["paragraphs"]) < 2:
                raise ValueError(f"{key}: missing story or sources")
            for citation in entry["sources"]:
                url = urlsplit(citation["url"])
                if url.scheme != "https" or not url.hostname or not citation["name"].strip():
                    raise ValueError(f"{key}: expected a named HTTPS source")
            entries[key] = entry
    calendar = []
    previous = None
    for item in json.loads((folder / "schedule.json").read_text()):
        day = date.fromisoformat(item["date"])
        if previous and day <= previous:
            raise ValueError("Expected one edition per date in chronological order")
        previous = day
        story = entries.pop(item["slug"], None)
        if story is None:
            raise ValueError(f"Missing or repeated story {item['slug']}")
        calendar.append(dict(story, date=day.isoformat()))
    if entries:
        raise ValueError(f"Unscheduled stories: {sorted(entries)}")
    return calendar


def released(calendar, through):
    return [s for s in reversed(calendar) if date.fromisoformat(s["date"]) <= through]


def all_stories():
    notes = json.loads((ROOT / "field-notes.json").read_text())
    through = date.fromisoformat((ROOT / "released-through.txt").read_text().strip())
    calendar = scheduled()
    classics = [LOCKS, *notes, LIGHTS, ARROW]
    seen = set()
    for story in calendar + classics:
        key = story["slug"]
        if not re.fullmatch("[a-z0-9]+(-[a-z0-9]+)*", key) or key in seen:
            raise ValueError("Invalid or duplicate story slug " + key)
        seen.add(key)
        date.fromisoformat(story["date"])
    return released(calendar, through) + classics


def lead(story):
    day = date.fromisoformat(story["date"])
    return f"""<article class="bulletin-story">
<a href="{path(story)}" data-umami-event="story-open" data-umami-event-story="{story['slug']}" data-umami-event-source="bulletin">
<img src="{image(story)}" loading="lazy" decoding="async" alt="" width="768" height="512">
<span class="story-beat">Behind the game · <time datetime="{day}">{day:%b %d, %Y}</time></span>
<h3>{escape(story['title'])}</h3><p>{escape(story['description'])}</p>
<span class="story-action">Read &amp; play <span aria-hidden="true">→</span></span>
</a></article>"""


def dispatch(story, game):
    day = date.fromisoformat(story["date"])
    name, slug = escape(game["name"]), story["slug"]
    paragraphs = "".join(f"<p>{escape(p)}</p>" for p in story["paragraphs"])
    sources = "".join(f'<li><a href="{escape(c["url"])}">{escape(c["name"])}</a></li>' for c in story["sources"])
    return f"""<main id="main" class="detail-main story-main">
<article class="story-article field-note dispatch">
<header class="story-heading">
<p class="eyebrow"><a href="/articles/">The Harbour Bulletin</a> · {name}</p>
<h1>{escape(story["title"])}</h1>
<p class="story-meta">FunApps Canada · <time datetime="{day}">{day:%B} {day.day}, {day.year}</time></p>
<div class="field-lead">
<img src="{image(story)}" width="768" height="512" alt="{escape(game['poster_alt'])}">
<p class="story-deck">{escape(story["description"])}</p></div>
</header>
<div class="dispatch-copy">{paragraphs}</div>
<details><summary>{escape(story["question"])}</summary><p>{escape(story["answer"])}</p></details>
<section class="dispatch-play">
<div><img src="/icons/{game['slug']}.png" width="68" height="68" alt=""><h2>Try it in {name}</h2></div>
<p>{escape(story["challenge"])}</p>
<a href="/play/{game['slug']}/" class="button button-dark" data-umami-event="game-launch" data-umami-event-game="{game['slug']}" data-umami-event-story="{slug}" data-umami-event-source="article">Play now →</a>
<a href="/games/{game['slug']}/">Game guide</a>
</section>
<section class="story-sources"><h2>Sources</h2><ul>{sources}</ul></section>
</article></main>"""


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
        published = datetime.combine(date.fromisoformat(story["date"]), time.min, HALIFAX)
        ET.SubElement(item, "pubDate").text = format_datetime(published)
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
        if "sources" in story:
            schema["citation"] = [s["url"] for s in story["sources"]]
        short = "Canada’s Other Black Friday: The Avro Arrow, 1959" if story == ARROW else title
        head = page_head(short + " | FunApps", story["description"], canonical, schema,
                         preview_url=base+picture, preview_alt=alt, wide=True)
        styles = {"reading-the-lights": ["signals"], "rideau-canal-locks": ["field", "locks"],
                  "avro-arrow-black-friday": []}.get(slug, ["field"])
        css = "".join(f'<link rel="stylesheet" href="/articles/{style}.css">' for style in styles)
        head = head.replace('property="og:type" content="website"', 'property="og:type" content="article"')
        head = head.replace("</head>", f'<meta property="article:published_time" content="{story["date"]}">{css}</head>')
        body = dispatch(story, game) if "paragraphs" in story else (ROOT / (slug + ".html")).read_text()
        if story == ARROW:
            body = body.replace("<!-- ARTICLE_AD -->", ad).replace("<!-- ARROW_PLAY_URL -->", escape(game["url"]))
        if story == LIGHTS:
            shutil.copy2(ROOT / "compare.mjs", target / "compare.mjs")
        (target / "index.html").write_text(head + body + FOOTER + "</body></html>")
        cards.append(f"""<article><a href="{path(story)}" data-umami-event="story-open" data-umami-event-source="stories" data-umami-event-story="{slug}">
<img src="/art/posters/{game["slug"]}.webp" width="768" height="512" alt="" {'loading="lazy"' if len(cards) > 1 else ''}>
<div><span>{escape(game["name"])} · <time datetime="{story['date']}">{date.fromisoformat(story['date']):%b %d, %Y}</time></span>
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
<p>Read the Canadian stories behind the games. Pick a place, a recipe or a local tradition, then try a round in the arcade.</p></div>
<div class="issues">{''.join(cards)}</div></main>""" + FOOTER + "</body></html>")


def admin_status(dist, stories):
    """Offer release diagnostics without shipping unreleased copy to the site."""
    published = {s["slug"] for s in stories}
    calendar = scheduled()
    remaining = [s for s in calendar if s["slug"] not in published]
    repo = "https://github.com/jsdyer/funapps-ca"
    message = (f'{len(remaining)} stories left. Next edition due {remaining[0]["date"]} '
               f'in Halifax. The last scheduled edition is {remaining[-1]["date"]}.'
               if remaining else "No stories left in the queue. Add new entries and schedule their dates in GitHub.")
    page = dist / "admin/index.html"
    status = f"""<details id="bulletin"><summary>Harbour Bulletin · {len(stories)} stories live · {len(remaining)} queued</summary>
    <p>Latest edition · <a href="{path(stories[0])}">{escape(stories[0]["title"])}</a></p>
    <p>{message} GitHub checks for a release at 04:17 UTC. If an edition is late, check the run and Netlify deployment before rerunning it.</p>
    <p><a href="{repo}/blob/main/articles/schedule.json">Release calendar</a> · <a href="{repo}/tree/main/articles/queue">Story files</a> · <a href="{repo}/actions/workflows/bulletin.yml">Publication runs</a> · <a href="/articles/feed.xml">RSS</a></p></details>"""
    page.write_text(page.read_text().replace("<!-- BULLETIN_STATUS -->", status))
