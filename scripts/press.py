"""Publish a small, hand-picked set of actual screenshots alongside poster artwork."""
from html import escape
from zipfile import ZipFile, ZipInfo

from scripts import views

# The press selection stays stable when the homepage picks rotate.
PICKS = {
    "harbour-lights": (
        "Canadian coasts · Rhythm",
        "Can you recognise a lighthouse in the dark? Match the flashes and silences from real Canadian Coast Guard records, then send a friend the same three lights.",
        "A green beacon glows above the shore as a strip records the length of each flash."),
    "donair-dash": (
        "Halifax · Arcade",
        "Halifax voted 8–7 to make the donair its official food. Can you keep lettuce off it? Catch pita, shaved beef, diced white onion, tomato and sweet white sauce. Race to serve three, play a daily minute or survive Last Call.",
        "Sweet white sauce approaches a nearly finished donair at the waterfront counter in Halifax."),
    "rideau-lockmaster": (
        "Ontario · Logic",
        "Three passages, 28 moves and a boat that can only travel on level water. The daily lock adds a wrinkle by changing how far the water moves with each valve.",
        "The boat sits between two closed gates, one level below the exit."),
    "jellybean-row": (
        "St. John’s · Colour",
        "Finish a row of five houses on a Newfoundland hillside. Race the fog for a high score or take ten streets at your own pace. Numbered tins give each colour a second clue.",
        "Numbered jellybeans float over three unpainted houses on Gower Street."),
    "cabot-trail": (
        "Cape Breton · Driving",
        "Take the bends from Ingonish to Chéticamp in 55 seconds. Bring back a postcard from every stop and a clean finish for another 400 points.",
        "A red car approaches the first gold postcard beside a Cape Breton lighthouse."),
    "niagara-currents": (
        "Ontario · Precision",
        "Steer the stream from a miniature Niagara Falls into three moving basins. Every drop that misses costs time, especially on the faster Rapids course.",
        "A copper gate directs water towards a blue basin below the falls."),
    "rockies-explorer": (
        "Alberta · Runner",
        "Run from Banff to Jasper in 48 seconds. Pick up the low postcards on foot and jump for the high ones. The Ridge route adds four cards and a faster pace.",
        "A runner jumps on a trail between a mountain lodge and a low postcard."),
}


def publish(root, base, games):
    catalogue = {g["slug"]:g for g in games}
    sections, nav = [], []
    paired = 0
    notes = ["FunApps Canada · Jeffrey Dyer", base + "/press/", "jeffrey@funapps.ca",
             "Screenshots show gameplay. Posters are promotional illustrations."]
    filename = "funapps-canada.zip"
    with ZipFile(root / filename, "w") as archive:
        for index, (slug, (place, description, alt)) in enumerate(PICKS.items()):
            game = catalogue.get(slug)
            if not game:
                continue
            name = escape(game["name"])
            shot, art = f"/art/gameplay/{slug}.jpg", f"/art/share/{slug}.jpg"
            for src, kind in ((shot, "screenshots"), (art, "posters")):
                archive.writestr(ZipInfo(f"{kind}/{slug}.jpg"), (root.parent / src[1:]).read_bytes())
            notes += ["", game["name"], game["url"], description, "Screenshot · " + alt,
                      "Poster · " + game["poster_alt"]]
            if slug in views.GAMES:
                view = views.GAMES[slug]
                captures = [("original", "original"), ("new", view.key)]
                if view.extra:
                    captures.append((view.extra.key, view.extra.key))
                for style, label in captures:
                    src = root.parent / "art" / "views" / f"{slug}-{style}.jpg"
                    archive.writestr(ZipInfo(f"comparisons/{slug}-{label}.jpg"), src.read_bytes())
                notes += [f"Matched views · {view.original} and {view.label}", base + views.destination(slug),
                          view.image, base + "/views/#" + slug]
                if view.extra:
                    notes += [view.extra.label + " · " + base + views.destination(slug, view.extra), view.extra.image]
                paired += 1
            nav.append(f'<a href="#{slug}">{name}</a>')
            comparison = f'<a href="/views/#{slug}">Compare views</a>' if slug in views.GAMES else ""
            if slug == "donair-dash":
                notes += [base + "/articles/halifax-donair-history/", base + "/play/donair-dash/?mode=sprint&view=counter"]
                comparison += '<a href="/articles/halifax-donair-history/">The 8–7 vote</a>'
            sections.append(f"""<section id="{slug}">
<a href="{shot}" aria-label="View {name} screenshot at full size">
<img width="1280" height="800" src="{shot}" alt="{escape(alt)}" {'loading="lazy"' if index else ''}></a>
<div><p class="eyebrow">{escape(place)}</p><h2>{name}</h2>
<p>{escape(description)}</p>
<div class="press-links"><a class="button button-dark" href="/play/{slug}/" data-umami-event="game-launch" data-umami-event-game="{slug}" data-umami-event-source="press">Play now</a>
<a href="/games/{slug}/">Guide</a>
<a href="{shot}" download="{slug}-gameplay.jpg">Screenshot ↓</a>
<a href="{art}" download="{slug}-poster.jpg">Poster ↓</a>{comparison}</div></div></section>""")
        archive.writestr(ZipInfo("games.txt"), "\n".join(notes).encode("utf-8"))
    size = (root / filename).stat().st_size / 1000000
    return f"""<main id="main" class="detail-main press-kit">
<header><p class="eyebrow">FunApps.ca · Press kit</p>
<h1>Canada in seven games</h1>
<p>Jeffrey Dyer is a developer in Langley, British Columbia, with roots in Halifax. His travels across Canada inspire these short, free browser games. Play on a phone or a computer without an account.</p>
<p>For interviews, credits or permissions, email <a href="mailto:jeffrey@funapps.ca">jeffrey@funapps.ca</a>.</p>
<a class="button button-dark" href="/press/{filename}" download>Download the kit · ZIP · {size:.1f} MB</a>
<p class="fine">{len(sections)} gameplay screenshots, {len(sections)} posters, captions and game links. The kit also includes <a href="/views/">matched camera views for {paired} games</a>.</p></header>
<nav aria-label="Jump to a game">{' '.join(nav)}</nav>
{''.join(sections)}
<p><a href="/articles/">Read the Canadian stories behind the games</a></p></main>"""
