"""Checks against the exact sitemap, metadata and HTML links sent to the web server."""
import json
from pathlib import Path
import tempfile
import unittest

from scripts import search_inventory


BASE = "https://funapps.ca"
GUIDE = "/games/boat/"
PLAY = "/play/boat/"


class InventoryTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.poster = self.root / "boat.webp"
        self.poster.touch()
        self.sitemap = self.root / "sitemap.xml"
        self.entries = {}
        for path, title, links in [("/", "The arcade", [GUIDE, GUIDE + "#poster"]),
                                   (GUIDE, "Boat tips", ["../../play/boat/"]),
                                   (PLAY, "Play Boat", [BASE + GUIDE + "?from=play", PLAY])]:
            location = BASE + path
            art = ("<lastmod>2026-12-12</lastmod><image:image><image:loc>"
                   f"{BASE}/boat.webp</image:loc></image:image>" if path == GUIDE else "")
            self.entries[path] = f"<url><loc>{location}</loc>{art}</url>"
            page = self.root / path[1:] / "index.html"
            page.parent.mkdir(parents=True, exist_ok=True)
            markup = f'''<html><head><title>{title}</title>
<meta name="description" content="About {title}">
<link href="{location}" rel="canonical">
<meta property="og:url" content="{location}"><meta property="og:type" content="website">
<meta property="og:title" content="{title}"><meta property="og:description" content="Play">
<meta property="og:image" content="{BASE}/boat.webp">
<script type="application/ld+json">{{"@type":"WebPage"}}</script></head>
<body><h1>{title}</h1><svg><title>A sailboat</title></svg>'''
            page.write_text(markup + "".join(f'<a href="{href}">Go</a>' for href in links) + "</body></html>")
        self.write_map(*self.entries.values())

    def write_map(self, *entries):
        self.sitemap.write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
                                'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'
                                + "".join(entries) + "</urlset>")

    def inventory(self, modes=None):
        search_inventory.write(self.root, BASE, [{"slug": "boat", "name": "Boat"},
                                                {"slug": "draft", "published": False}], modes)
        return json.loads((self.root / "admin/seo/inventory.json").read_text())

    def test_inventory_keeps_every_canonical_page_and_counts_distinct_referrers(self):
        data = self.inventory()
        self.assertEqual(data["games"], [{"slug": "boat", "name": "Boat", "guide": GUIDE, "play": PLAY}])
        home, guide, play = data["pages"]
        self.assertEqual(home["kind"], "other")
        self.assertEqual(guide["kind"], "guide")
        self.assertEqual(guide["title"], "Boat tips")
        self.assertEqual(guide["images"], ["/boat.webp"])
        self.assertEqual(guide["modified"], "2026-12-12")
        self.assertEqual(guide["inbound"], 2)
        self.assertEqual(play["inbound"], 1)
        self.assertEqual(play["kind"], "play")
        self.assertEqual(play["game"], "boat")
        self.assertFalse(any(row["issues"] for row in data["pages"]))

    def test_only_declared_modes_are_catalogued_and_linked(self):
        modes = {"boat": "classic.html"}
        with self.assertRaisesRegex(ValueError, "Missing sitemap URLs"):
            self.inventory(modes)
        mode = PLAY + "classic"
        self.write_map(*self.entries.values(), f"<url><loc>{BASE}{mode}</loc></url>")
        with self.assertRaisesRegex(ValueError, "Unexpected sitemap path"):
            self.inventory()
        with self.assertRaisesRegex(ValueError, "Invalid sitemap mode"):
            self.inventory({"boat": "game.html"})
        with self.assertRaisesRegex(ValueError, "Missing sitemap page"):
            self.inventory(modes)
        original = self.root / PLAY[1:] / "index.html"
        content = original.read_text()
        (self.root / PLAY[1:] / modes["boat"]).write_text(content.replace(PLAY, mode).replace("Play Boat", "Classic Boat"))
        original.write_text(content.replace("</body>", '<a href="classic">Classic</a></body>'))
        row = self.inventory(modes)["pages"][-1]
        self.assertEqual((row["kind"], row["game"], row["path"]), ("mode", "boat", mode))
        self.assertEqual(row["inbound"], 1)
        self.assertEqual(row["issues"], [])

    def test_missing_and_duplicate_routes(self):
        for path in self.entries:
            entries = list(self.entries.values())
            entries.remove(self.entries[path])
            self.write_map(*entries)
            with self.assertRaisesRegex(ValueError, "Missing sitemap URLs"):
                self.inventory()
        self.write_map(*self.entries.values(), self.entries[GUIDE])
        with self.assertRaisesRegex(ValueError, "Duplicate sitemap URL"):
            self.inventory()

    def test_invalid_sitemap_targets(self):
        for url in ["https://funapps.ca.example.com/", BASE + "/../", BASE + "/admin/",
                    BASE + "/play/boat/game.html", BASE + GUIDE + "?test", BASE + "/games/missing/"]:
            with self.subTest(url=url):
                self.write_map(*self.entries.values(), f"<url><loc>{url}</loc></url>")
                with self.assertRaisesRegex(ValueError, "sitemap (URL|path)"):
                    self.inventory()

    def test_page_and_image_must_exist(self):
        self.poster.unlink()
        with self.assertRaisesRegex(ValueError, "missing sitemap image"):
            self.inventory()
        self.poster.touch()
        (self.root / GUIDE[1:] / "index.html").unlink()
        with self.assertRaisesRegex(ValueError, "Missing sitemap page"):
            self.inventory()

    def test_page_metadata_blocks(self):
        page = self.root / "index.html"
        original = page.read_text()
        for before, after, error in [
            ('rel="canonical"', "", "canonical"),
            ('href="https://funapps.ca/"', 'href="/other/"', "canonical"),
            ("</head>", '<link rel="canonical" href="https://funapps.ca/"></head>', "canonical"),
            ("</head>", '<meta name="googlebot" content="follow, NOINDEX"></head>', "noindex"),
            ("The arcade</title>", " </title>", "title"),
            ('name="description"', 'name="something"', "description"),
        ]:
            with self.subTest(change=after):
                page.write_text(original.replace(before, after))
                with self.assertRaisesRegex(ValueError, error):
                    self.inventory()

    def test_advisories_distinguish_orphaned_cycles_and_invalid_metadata(self):
        page = self.root / "index.html"
        page.write_text(page.read_text().replace(GUIDE, "/elsewhere/").replace("The arcade", "Play Boat")
                        .replace('{"@type":"WebPage"}', "broken").replace("og:image", "example")
                        .replace("<h1>", "<p>"))
        home, guide, play = self.inventory()["pages"]
        for issue in ("Duplicate title", "Duplicate description", "Invalid JSON in structured data",
                      "Missing og:image", "Found 0 H1 headings"):
            self.assertIn(issue, home["issues"])
        self.assertNotIn("No internal link path from the homepage", home["issues"])
        for page in [guide, play]:
            self.assertGreater(page["inbound"], 0)
            self.assertIn("No internal link path from the homepage", page["issues"])
