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
    # The angle shown on the gallery postcard and in older ?view=studio links.
    scene: Optional[tuple[str, str]] = None


GAMES = {
    "rideau-lockmaster": View(
        "3d", "Side", "3D", "Play in 3D", "Ontario", "Rideau Lockmaster",
        "Let the boat into the first lock. Close the gate, then change views before you fill the chamber. Which angle makes it easier to judge when the water is level?",
        "The 2D cross-section and 3D model share the same gates, water levels and move counter.",
        "The canal, boat and lock gates viewed from above at an angle.", (1282, 790)),
    "cabot-trail": View(
        "overhead", "Chase", "Overhead", "Drive from above", "Cape Breton", "Cabot Trail",
        "Start behind the car, then look down on the road as it winds along the Atlantic. Try lining up a postcard before the next bend without touching the brake.",
        "Chase follows the car. Overhead shows the next bend. Driver puts you behind the wheel.",
        "The Cape Breton road and the red car seen from directly overhead.", (1000, 640),
        scene=("driver", "Driver")),
    "donair-dash": View(
        "pixels", "Classic", "Diner", "Play in the 16-bit diner", "Halifax", "Donair Drop",
        "Look down the wooden counter and line up your tray. Catch the gold check and let the red X pass. A blue clock means you’ll need that ingredient later.",
        "Try the harbour, the 16-bit diner, the counter or the takeout stand. Your order and streak carry over.",
        "A pixel-art Halifax diner with a gold check marking the next ingredient to catch.", (1180, 740),
        ExtraView("counter", "Counter", "Play at the counter",
                  "Ingredients marked with a check, clock or X approach the tray along a wooden counter."),
        scene=("stand", "Stand")),
    "jellybean-row": View(
        "miniature", "Flat", "3D", "Play in 3D", "St. John’s", "Jellybean Row",
        "Try the untimed tour. Paint one house on Gower Street, then switch to the miniature and finish the row. Match the tins to the numbers above the roofs.",
        "Flat, 3D and Hillside use the same colours, targets and score.",
        "A miniature row of houses on Gower Street with three numbered paint targets and a ferry in the harbour.", (1100, 675),
        scene=("hillside", "Hillside")),
}


def destination(slug, variant=None):
    return f"/play/{slug}/?view={(variant or GAMES[slug]).key}"


STUDIO = {
    "cabot-trail": "Drive a convertible along the Cape Breton coast.",
    "donair-dash": "Work the takeout window on Halifax Harbour.",
    "jellybean-row": "Paint the hillside above St. John’s harbour.",
}
MIXES = {
    "style": ("Art", {"postcard": "Postcard", "pixel": "8-bit", "paper": "Paper"}),
    "time": ("Light", {"day": "Day", "dusk": "Dusk", "night": "Night"}),
    "weather": ("Sky", {"clear": "Clear", "snow": "Snow", "stars": "Stars"}),
}


def studio_panel(slug=None):
    if slug is not None and slug not in STUDIO:
        return ""
    groups = []
    for key, (label, choices) in MIXES.items():
        options = "".join(f'<button type="button" data-pick="{code}" aria-pressed="{str(i == 0).lower()}">{name}</button>'
                          for i, (code, name) in enumerate(choices.items()))
        groups.append(f'''<div role="group" aria-label="{label}" class="fa-recipe" data-recipe="{key}">
<span>{label}</span>{options}<button class="fa-cycle" type="button" data-mix="{key}"></button></div>''')
    reset = '''<button type="button" data-reset-look title="Restore the original artwork for this view" aria-label="Reset to original artwork" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/></svg><span>Original</span></button>''' if slug else ""
    return f'''<div hidden id="fa-studio" data-studio-panel role="group" aria-label="Creative Studio">
{''.join(groups)}
{reset}
<button type="button" data-shuffle title="Shuffle the look" aria-label="Shuffle the look"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h2q3 0 7 6t7 6h2m-4-4 4 4-4 4M3 18h2q2 0 4-3m6-6q2-3 4-3h2m-4-4 4 4-4 4"/></svg><span>Shuffle</span></button>
<button type="button" data-copy-look title="Copy a link to play this look" aria-label="Copy link to this look"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 7l2-2a5 5 0 0 1 7 7l-2 2m-3 3-2 2a5 5 0 1 1-7-7l2-2m-1 6 8-8"/></svg><span>Copy link</span></button>
<input type="text" readonly hidden aria-label="Link to your game with this look">
</div>'''


def angles(slug):
    view = GAMES.get(slug)
    yield "original", view.original if view else "Original"
    if view:
        yield view.key, view.label
        if view.extra:
            yield view.extra.key, view.extra.label
        if view.scene:
            yield view.scene


def switch(slug):
    if slug not in GAMES and slug not in STUDIO:
        return ""
    view = GAMES.get(slug)
    choices = list(angles(slug))
    buttons = "".join(
        f'<button type="button" data-view-switch="{key}" aria-pressed="{str(key == "original").lower()}" title="{label} view · V">{label}</button>'
        for key, label in choices
    )
    css = "fa-views"
    editor = compact = scene = ""
    if slug in STUDIO:
        css += " fa-has-studio"
        scene = view.scene[0] if view and view.scene else ""
        options = "".join(f'<option value="{key}">{label}</option>' for key, label in choices)
        compact = f'<select data-view-select aria-label="Game view">{options}</select>'
        editor = '''<button type="button" hidden data-studio aria-label="Creative Studio" title="Creative Studio · change the art, light and sky" aria-controls="fa-studio" aria-expanded="false">
<svg viewBox="0 0 26 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="m10 2 2.6 7.4L20 12l-7.4 2.6L10 22l-2.6-7.4L0 12l7.4-2.6zM20 0l1.2 3.8L25 5l-3.8 1.2L20 10l-1.2-3.8L15 5l3.8-1.2z"/></svg>Studio</button>'''
    return f"""<div class="{css}" role="group" aria-label="Game view" aria-keyshortcuts="V" data-view-group="{view.key if view else 'studio'}" data-current="original" data-scene="{scene}" hidden>
{buttons}{compact}<span role="status"></span></div>{editor}"""


def help_text(slug):
    studio = ""
    if slug in STUDIO:
        studio = f"""<h3>Creative Studio</h3><p>{STUDIO[slug]} Open Studio to change the art, light and sky in any view. Your mix follows you when you switch views. Close Studio to keep playing with that look, or use the reset arrow to restore the original artwork. Copy link shares the view and look for a fresh round.</p>"""
    if slug not in GAMES:
        return studio
    labels = [label for key, label in angles(slug)]
    names = ", ".join(labels[:-1]) + " or " + labels[-1]
    return f"""<h3>Switch views</h3><p>Choose {names} in the game bar, or press <kbd>V</kbd> to cycle through the views.
You’ll keep your place and score. <a href="/views/#{slug}" target="_top">Compare the views</a>.</p>{studio}"""


def link(slug, source, variant=None):
    if slug not in GAMES:
        return ""
    view = variant or GAMES[slug]
    return f"""<a class="play-variant" href="{destination(slug, view)}" data-umami-event="game-launch" data-umami-event-game="{slug}"
 data-umami-event-source="{source}" data-umami-event-view="{view.key}" aria-label="{GAMES[slug].title} · {view.play}">{view.play} <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M2 14 14 2M3 2H14V13"/></svg></a>"""


def studio_gallery(available):
    cards = []
    for slug, description in STUDIO.items():
        if slug not in available:
            continue
        name = GAMES[slug].title if slug in GAMES else available[slug]["name"]
        view = GAMES.get(slug)
        scene, label = view.scene if view and view.scene else ("studio", "")
        def launch(key):
            query = "" if key == "original" else f"?view={key}"
            return (f'href="/play/{slug}/{query}" data-angle-link="{key}" data-umami-event="game-launch" '
                    f'data-umami-event-game="{slug}" data-umami-event-source="views" data-umami-event-view="{key}"')
        others = "".join(f'<a {launch(key)}>{title}</a>' for key, title in angles(slug) if key != scene) if view else ""
        more = f'<div class="studio-angles"><span>Also try</span>{others}</div>' if others else ""
        cards.append(f"""<article data-preview="{slug}">
<a {launch(scene)}>
<canvas width="640" height="360" hidden aria-hidden="true"></canvas>
<h3>{escape(name)} <span>{label or "Play"} <svg width="11" height="12" viewBox="0 0 11 12" fill="currentColor" aria-hidden="true"><path d="M1 1l9 5-9 5Z"/></svg></span></h3></a>
<p>{escape(description)}</p>{more}
<button type="button" data-save-card hidden aria-label="Save {escape(name)} postcard as PNG">Save postcard ↓</button></article>""")
    if not cards:
        return ""
    return f"""<section id="studio" aria-labelledby="studio-heading">
<div class="studio-heading"><h2 id="studio-heading">Creative Studio</h2>
<p>Mix the art, light and sky across Atlantic Canada. Pick a view under any postcard to play it with your mix. Switch views in the game and the look goes with you.</p></div>
{studio_panel()}
<div class="studio-cards">{''.join(cards)}</div>
<div class="studio-status" role="status"></div>
</section>"""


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
    head = head.replace("</head>", '<link rel="stylesheet" href="/arcade/views.css"><script defer src="/arcade/compare.js"></script><script defer src="/arcade/studio-controls.js"></script><script type="module" src="/arcade/gallery.mjs"></script></head>')
    page = f"""<main class="view-lab" id="main">
<header><div class="view-eyebrow"><img src="/arcade/flag.svg" width="38" height="19" alt=""> Harbour Arcade</div>
<h1>Same game. <em>New angles.</em></h1>
<p>Try a new look in the Studio or compare cameras with the sliders below. Switch views in the game bar without losing your place.</p>
<nav aria-label="Choose a game">{''.join(jumps)}</nav></header>
{studio_gallery(available)}
{''.join(sections)}
<aside><h2>Which view did you stick with?</h2>
<p>Tell me which game you tried, what you played it on and which view you preferred. <a href="mailto:jeffrey@funapps.ca?subject=Game%20views">Email Jeffrey</a></p>
<p class="note">The 3D views use WebGL. If your browser can’t load them, the original games are still playable.</p></aside>
</main>"""
    (folder / "index.html").write_text(head + page + footer + "</body></html>")
