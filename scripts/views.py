"""One set of view names and public URLs for the arcade, player and comparison page."""
from dataclasses import dataclass
from html import escape
from typing import Optional


@dataclass(frozen=True)
class ExtraView:
    key: str
    label: str
    play: str
    image: str


@dataclass(frozen=True)
class View:
    key: str
    original: str
    label: str
    play: str
    region: str
    title: str
    prompt: str
    technology: str
    image: str
    size: tuple[int, int]
    extra: Optional[ExtraView] = None


GAMES = {
    "rideau-lockmaster": View(
        "3d", "Side", "3D", "Play in 3D", "Ontario", "Rideau Lockmaster",
        "Let the boat into the first lock. Close the gate, then change views before you fill the chamber. Which angle makes it easier to judge when the water is level?",
        "The 2D cross-section and 3D model share the same gates, water levels and move counter.",
        "The canal, boat and lock gates viewed from above at an angle.", (1282, 790)),
    "cabot-trail": View(
        "overhead", "Chase", "Overhead", "Drive from above", "Cape Breton", "Cabot Trail",
        "Start behind the car, then look down on the road as it winds along the Atlantic. Try lining up a postcard before the next bend without touching the brake.",
        "Two Canvas cameras draw the same route, one in perspective and one from above.",
        "The Cape Breton road and the red car seen from directly overhead.", (1000, 640)),
    "donair-dash": View(
        "pixels", "Classic", "16-bit", "Play in 16-bit", "Halifax", "Donair Drop",
        "Look down the wooden counter and line up your tray. Catch the gold check and let the red X pass. A blue clock means you’ll need that ingredient later.",
        "Try the harbour, the 16-bit diner or the view from the end of the counter. Your order and streak carry over.",
        "A pixel-art Halifax diner with a gold check marking the next ingredient to catch.", (1180, 740),
        ExtraView("counter", "Counter", "Play at the counter",
                  "Ingredients marked with a check, clock or X approach the tray along a wooden counter.")),
    "jellybean-row": View(
        "miniature", "Flat", "3D", "Play in 3D", "St. John’s", "Jellybean Row",
        "Try the untimed tour. Paint one house on Gower Street, then switch to the miniature and finish the row. Match the tins to the numbers above the roofs.",
        "The 3D houses and the painted street use the same colours, targets and score.",
        "A miniature row of houses on Gower Street with three numbered paint targets and a ferry in the harbour.", (1100, 675)),
}


def destination(slug, variant=None):
    return f"/play/{slug}/?view={(variant or GAMES[slug]).key}"


def switch(slug):
    if slug not in GAMES:
        return ""
    view = GAMES[slug]
    buttons = "".join(
        f'<button type="button" data-view-switch="{v.key}" aria-pressed="false" title="{v.play} · V">{v.label}</button>'
        for v in (view, view.extra) if v
    )
    css = "fa-views fa-views-many" if view.extra else "fa-views"
    return f"""<div class="{css}" role="group" aria-label="Game view" aria-keyshortcuts="V" data-view-group="{view.key}" data-current="original" hidden>
<button type="button" data-view-switch="original" aria-pressed="true" title="Original view · V">{view.original}</button>
{buttons}
<span role="status"></span></div>"""


def help_text(slug):
    if slug not in GAMES:
        return ""
    view = GAMES[slug]
    names = f"{view.original} or {view.label}"
    if view.extra:
        names = f"{view.original}, {view.label} or {view.extra.label}"
    return f"""<h3>Switch views</h3><p>Choose {names} in the game bar, or press <kbd>V</kbd> to cycle through the views.
You’ll keep your place and score. <a href="/views/#{slug}" target="_top">Compare the views</a>.</p>"""


def link(slug, source, variant=None):
    if slug not in GAMES:
        return ""
    view = variant or GAMES[slug]
    return f"""<a class="play-variant" href="{destination(slug, view)}" data-umami-event="game-launch" data-umami-event-game="{slug}"
 data-umami-event-source="{source}" data-umami-event-view="{view.key}" aria-label="{GAMES[slug].title} · {view.play}">{view.play} <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M2 14 14 2M3 2H14V13"/></svg></a>"""


def publish(folder, base, games, page_head, title, description, footer):
    available = {g["slug"]:g for g in games}
    sections, jumps, listing = [], [], []
    for slug, view in GAMES.items():
        if slug not in available:
            continue
        number = len(sections) + 1
        name = escape(view.title)
        w, h = view.size
        listing.append({"@type":"ListItem", "position":number, "name":available[slug]["name"],
                        "url":available[slug]["url"]})
        jumps.append(f'<a href="#{slug}"><img src="/icons/{slug}.png" alt="" width="30" height="30">{name}</a>')
        lazy = 'loading="lazy"' if number > 1 else ''
        launches = link(slug, "views")
        selector = extra_image = ""
        if view.extra:
            extra = view.extra
            launches += link(slug, "views", extra)
            selector = f"""<div class="view-choice" role="group" aria-label="Compare {name} {view.original} with" hidden>
<span>Compare {view.original} with</span>
<button type="button" data-compare="{view.key}" aria-pressed="true">{view.label}</button>
<button type="button" data-compare="{extra.key}" aria-pressed="false">{extra.label}</button>
</div>"""
            extra_image = f'<img data-angle="{extra.key}" src="/art/views/{slug}-{extra.key}.jpg" width="{w}" height="{h}" alt="{escape(extra.image)}" {lazy} hidden>'
        sections.append(f"""<section class="view-pair" id="{slug}" aria-labelledby="{slug}-title">
<div class="view-copy">
<span class="view-location"><b>{number:02}</b> {view.region}</span>
<h2 id="{slug}-title">{name}</h2>
<p>{escape(view.prompt)}</p>
<div class="view-launch">{launches}
<a href="/play/{slug}/" data-umami-event="game-launch" data-umami-event-game="{slug}" data-umami-event-view="original" data-umami-event-source="views">Play original</a></div>
</div>
<figure>{selector}
<div class="view-frame" style="--ratio:{w}/{h}">
<img data-angle="{view.key}" src="/art/views/{slug}-new.jpg" width="{w}" height="{h}" alt="{escape(view.image)}" {lazy}>
{extra_image}
<img class="view-before" src="/art/views/{slug}-original.jpg" width="{w}" height="{h}" alt="{name} in the original {view.original.lower()} view" {lazy}>
<div class="view-divider" aria-hidden="true"><span>↔</span></div>
<input type="range" min="0" max="100" value="50" aria-label="Compare {name} gameplay images" hidden>
</div>
<div class="view-presets" role="group" aria-label="{name} preview" hidden>
<button type="button" data-percent="100" aria-pressed="false">{view.original}</button>
<button type="button" data-percent="50" aria-pressed="true">Split</button>
<button type="button" data-percent="0" aria-pressed="false">{view.label}</button>
</div>
<figcaption>{escape(view.technology)}</figcaption>
</figure></section>""")
    canonical = base + "/views/"
    schema = {"@context": "https://schema.org", "@type": "CollectionPage", "name": title,
              "description":description, "url":canonical, "inLanguage":"en-CA",
              "mainEntity":{"@type":"ItemList", "itemListElement":listing}}
    head = page_head(title + " | FunApps", description, canonical, schema,
                     preview_url=base + "/art/views/rideau-lockmaster-new.jpg",
                     preview_alt=GAMES["rideau-lockmaster"].image, wide=True)
    head = head.replace("</head>", '<link rel="stylesheet" href="/arcade/views.css"><script defer src="/arcade/compare.js"></script></head>')
    page = f"""<main class="view-lab" id="main">
<header><div class="view-eyebrow"><img src="/arcade/flag.svg" width="38" height="19" alt=""> Harbour Arcade</div>
<h1>Same game. <em>New angles.</em></h1>
<p>Drag the divider to compare the same moment in each game. While playing, use the game bar or press <kbd>V</kbd> to switch without losing your place.</p>
<nav aria-label="Choose a game">{''.join(jumps)}</nav></header>
{''.join(sections)}
<aside><h2>Which view did you stick with?</h2>
<p>Tell me which game you tried, what you played it on and which view you preferred. <a href="mailto:jeffrey@funapps.ca?subject=Game%20views">Email Jeffrey</a></p>
<p class="note">The 3D views use WebGL. If your browser can’t load them, the original games are still playable.</p></aside>
</main>"""
    (folder / "index.html").write_text(head + page + footer + "</body></html>")
