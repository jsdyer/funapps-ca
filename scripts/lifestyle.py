"""Generate the browsing apps, including indexable local outing guides."""
from html import escape
import json
from pathlib import Path
from shutil import copy2

from scripts.game_favicons import apply_favicons

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "lifestyle"
REGIONS = ("Halifax", "Langley")
CHECKED = "2026-11-26"
REVISIONS = {
    "/apps/two-hour-escape/": "2026-12-12",
    "/apps/two-hour-escape/halifax/": "2026-12-12",
    "/apps/two-hour-escape/langley/": "2026-12-12",
    "/apps/rainy-saturday/": "2026-12-12",
    "/apps/game-night/": "2026-12-12",
    "/apps/canadian-finds/": "2026-12-12",
}


def modified(path):
    return REVISIONS.get(path)


def read(name):
    return json.loads((DATA / name).read_text())


def routes(apps):
    return [f"/apps/{app['slug']}/" for app in apps] + [
        f"/apps/two-hour-escape/{region.lower()}/" for region in REGIONS]


def home_sections(apps):
    short = {
        "two-hour-escape": "Pick a walk in Halifax or Langley that fits the time you have.",
        "rainy-saturday": "Try a Halifax or Langley museum or gallery, with a free backup.",
        "game-night": "Filter Steam Canada picks by mood, player count or sale price.",
        "canadian-finds": "Save gift ideas from Canadian shops in a shortlist on this device.",
    }
    groups = []
    for title, anchor in (("Go out", "go-out"), ("Find a deal", "find-a-deal")):
        cards = []
        for app in (app for app in apps if app["section"] == title):
            slug = app["slug"]
            cards.append(f'''<a class="trip-link" href="/apps/{slug}/" data-umami-event="app-open" data-umami-event-app="{slug}">
<img src="/icons/{slug}.png" loading="lazy" width="76" height="76" alt="">
<div><h4>{escape(app["name"])}</h4><p>{escape(short.get(slug, app["description"]))}</p></div>
<span aria-hidden="true">→</span></a>''')
        groups.append(f'<section id="{anchor}" class="trip-group"><h3>{title}</h3>{"".join(cards)}</section>')
    return '<div class="trip-groups">' + ''.join(groups) + '</div>'


def options(app, rows, region):
    fixed = {"sale": [("sale", "On sale only")],
             "budget": [("500", "$5 CAD"), ("1500", "$15 CAD"), ("3000", "$30 CAD")]}
    fields = []
    for key, label in app["filters"]:
        values = fixed.get(key)
        if key == "minutes":
            durations = sorted({row[key] for row in rows})
            values = [(str(n), f"Up to {n} minutes") for n in durations[:-1]]
        elif values is None:
            values = [(v, v) for v in sorted({row[key] for row in rows})]
        default = {"region":"Both regions","minutes":"Any duration","budget":"Any budget up to $50 CAD","sale":"All qualifying games"}.get(key, "Any")
        opts = [f'<option value="">{default}</option>']
        for value, text in values:
            selected = ' selected' if key == 'region' and value == region else ''
            opts.append(f'<option value="{escape(value)}"{selected}>{escape(text)}</option>')
        fields.append(f'<label>{escape(label)}<select name="{key}">{"".join(opts)}</select></label>')
    return ''.join(fields)


def result_card(app, row, rows):
    slug = app["slug"]
    attrs = {"id": row["id"], **{k: str(row[k]) for k in ("region","minutes","mood","admission","players","cents") if k in row}}
    attr = ' '.join(f'data-{k}="{escape(v)}"' for k, v in attrs.items())
    title = escape(row["name"])
    end = ''
    extra = ''
    if slug in ("two-hour-escape", "rainy-saturday"):
        meta = row["location"] + " · " + (str(row["minutes"]) + " min on site" if "minutes" in row else row["admission"])
        extra = '<p class="challenge">'+escape(row["challenge"])+'</p>'
        if row.get("visit"):
            extra += f'<p>{escape(row["visit"])}</p>'
        link, label = row["link"], row["source"] + " visitor information"
        if row.get("snack"):
            stop = row["snack"]
            end = f'<p>Snack detour: <a href="{escape(stop["url"])}">{escape(stop["name"])}</a>. {escape(stop["tip"])}</p>'
        if row.get("calendar"):
            end = f'<p><a href="{escape(row["calendar"])}">See events at {escape(row["location"])}</a></p>'
        if row.get("backup"):
            backup = next(other for other in rows if other["id"] == row["backup"])
            end = f'<p>Free backup: <a href="{escape(backup["link"])}">{escape(backup["location"])}</a></p>'
    elif slug == "game-night":
        meta = row["mood"] + " · " + row["players"]
        # A static page can outlive even a fresh build-time price.
        extra = '<p class="price"></p>'
        label, link = "View on Steam Canada", f'https://store.steampowered.com/app/{row["id"]}/?cc=ca'
    else:
        meta = row["shop"] + " · " + row["mood"]
        extra = f'<p class="price">CAD ${row["cents"]/100:.2f}</p><p>{escape(row["origin"])}</p>'
        end = '<label class="pick" hidden><input type="checkbox" class="shortlist"> Add to shortlist</label>'
        label, link = "Check shop price", row["link"]
    event = ' data-umami-event="deal-open" data-umami-event-item="'+escape(row["id"])+'"' if slug in ("game-night","canadian-finds") else ''
    return f'''<article class="result" {attr}><p class="result-meta">{escape(meta)}</p><h2>{title}</h2>
<p>{escape(row["description"])}</p>{extra}<a class="source-link" href="{escape(link)}"{event}>{escape(label)} ↗</a>{end}</article>'''


def publish(dist, base, page_head, apps):
    data = read("outings.json")
    finds, snapshot = read("finds.json"), read("steam-snapshot.json")
    data.update({"game-night": read("store-games.json"), "canadian-finds": finds["items"]})
    for name in ("lifestyle.js", "lifestyle.css"):
        copy2(DATA / name, dist / name)
    for app in apps:
        slug = app["slug"]
        root = dist / "apps" / slug
        copy2(ROOT / "game-icons" / slug / "favicon.png", dist / "icons" / (slug + ".png"))
        for region in (("", *REGIONS) if slug == "two-hour-escape" else ("",)):
            rows = data[slug]
            destination = root / region.lower()
            destination.mkdir(parents=True, exist_ok=True)
            canonical = base + "/apps/" + slug + "/" + (region.lower() + "/" if region else "")
            title = app["name"] + (" in " + region if region else "")
            description = app["description"] if not region else f"Choose a 30-, 60- or 90-minute outing around {region} with a walking idea, a small challenge and the official visitor link."
            schema = {"@context":"https://schema.org","@type":"WebApplication","name":title,"url":canonical,"description":description,"applicationCategory":"LifestyleApplication","operatingSystem":"Any","inLanguage":"en-CA"}
            head = page_head(title+" | FunApps", description, canonical, schema,
                             preview_url=f"{base}/icons/{slug}.png", preview_alt=app["name"])
            head = head.replace('</head>', '<link rel="stylesheet" href="/lifestyle.css"><script src="/lifestyle.js" defer></script></head>')
            heading = "Go out" if app["section"] == "Go out" else "Find a deal"
            head = head.replace('<a href="/#arcade">All games</a>', f'<a href="/#{heading.lower().replace(" ","-")}">{heading}</a>')
            region_nav = ''
            if slug == "two-hour-escape":
                region_nav = '<nav class="regions" aria-label="Local outing guides"><a href="/apps/two-hour-escape/">Both regions</a>' + ''.join(f'<a href="/apps/two-hour-escape/{r.lower()}/">{r} guide</a>' for r in REGIONS)+'</nav>'
            note = "Check the venue for hours, admission and closures before heading out."
            state = {}
            if slug == "game-night":
                state = snapshot
                note = 'Open a game on Steam Canada to check whether its current price is under $15 CAD.'
            if slug == "canadian-finds":
                note = 'Shop prices checked '+finds["checked"]+'. Stock and shipping vary by retailer.'
            cards = ''.join(result_card(app,row,rows) for row in rows if not region or row["region"]==region)
            summary = '<aside class="shortlist-summary" id="shortlist-total" aria-live="polite" hidden></aside>' if slug == "canadian-finds" else ''
            regions = ' data-region="'+region+'"' if region else ''
            visible_filters = [f for f in app["filters"] if not(region and f[0]=="region")]
            controls = options({**app, "filters":visible_filters},rows,region)
            markup = f'''<main id="main" class="app-main" data-app="{slug}"{regions}>
<div class="app-intro" style="--tint:{app['color']}"><img alt="" src="/icons/{slug}.png" width="88" height="88"><div><h1>{escape(title)}</h1><p>{escape(app['intro'] if not region else description)}</p></div></div>
{region_nav}<form class="app-controls" hidden>{controls}<button type="reset">Reset</button></form>
<p class="source-note" id="source-note">{escape(note)}</p>{summary}<p id="count" role="status"></p>
<div class="results">{cards}</div><div id="no-results" hidden><p id="empty-note"></p><button type="button" id="adjust-filter" hidden></button></div>
<script type="application/json" id="app-state">{json.dumps(state)}</script>
<footer class="app-footer"><a href="/games/{app['related_game']['slug']}/">Try {escape(app['related_game']['name'])}</a><a href="/">FunApps home</a><a href="/#{heading.lower().replace(" ","-")}">More ways to {heading.lower()}</a><a href="/privacy/">Privacy</a><a href="/contact/">About &amp; contact</a></footer></main></body></html>'''
            (destination / "index.html").write_text(head + markup)
        apply_favicons(slug, root)
