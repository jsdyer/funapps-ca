"""Verify the deployed play views, including the three direct game documents."""
from html import escape
import json
from pathlib import Path
import re
import tempfile
import unittest

from scripts import arcade

ROOT = Path(__file__).resolve().parent


class PlayerSearchTests(unittest.TestCase):
    def test_generated_players(self):
        config = json.loads((ROOT / "site.config.json").read_text())
        guides = {}
        for source in (ROOT / "guides").glob("*.json"):
            guides.update(json.loads(source.read_text()))
        seen = set()
        with tempfile.TemporaryDirectory() as temp:
            for game in config["games"]:
                if not game.get("published", True) or not game.get("local_bundle"):
                    continue
                slug = game["slug"]
                with self.subTest(slug=slug):
                    url = game["url"]
                    arcade.build_play(Path(temp), game, guides[slug], {}, '<script defer src="/arcade/measurement.js"></script>')
                    player = Path(temp) / "play" / slug
                    html = (player / "index.html").read_text()
                    self.assertEqual(html.count('rel="canonical"'), 1)
                    self.assertIn(f'rel="canonical" href="{url}"', html)
                    self.assertIn(f'property="og:url" content="{url}"', html)
                    self.assertNotRegex(html, r'(?i)<meta[^>]*noindex')
                    self.assertEqual(html.count("<title>"), 1)
                    self.assertEqual(html.count('name="description"'), 1)
                    self.assertIn(f'<a class="fa-guide" href="/games/{slug}/"', html)
                    self.assertIn(escape(arcade.OBJECTIVES[slug]), html)
                    graph, = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
                    items = {item["@type"]: item for item in json.loads(graph)["@graph"]}
                    page, video = items["WebPage"], items["VideoGame"]
                    self.assertEqual(page["url"], url)
                    self.assertEqual(video["@id"], url + "#game")
                    self.assertEqual(page["mainEntity"]["@id"], video["@id"])
                    self.assertEqual(page["breadcrumb"]["@id"], items["BreadcrumbList"]["@id"])
                    self.assertEqual(video["url"], url)
                    self.assertEqual(video["name"], game["name"])
                    self.assertIn(f'<title>{escape(page["name"])}</title>', html)
                    desc = page["description"]
                    self.assertNotEqual(desc, game["description"])
                    self.assertNotIn(desc, seen)
                    self.assertIn(f'name="description" content="{escape(desc)}"', html)
                    self.assertIn(f'<p>{escape(desc)}</p>', html)
                    seen.add(desc)
                    if slug not in arcade.NATIVE:
                        self.assertIn('content="noindex"', (player / "game.html").read_text())
                    if slug in arcade.MODES:
                        filename = arcade.MODES[slug]
                        mode = (player / filename).read_text()
                        canonical = url + filename.removesuffix(".html")
                        self.assertEqual(mode.count('rel="canonical"'), 1)
                        self.assertIn(f'rel="canonical" href="{canonical}"', mode)
                        self.assertIn(f'property="og:url" content="{canonical}"', mode)
                        self.assertIn(f'property="og:image" content="https://funapps.ca/art/posters/{slug}.webp"', mode)
                        self.assertNotRegex(mode, r'(?i)<meta[^>]*noindex')
                        self.assertEqual(mode.count("<title>"), 1)
                        self.assertIn(f'Play {escape(arcade.MODE_COPY[slug]["name"])}', mode)
                        self.assertIn('href="./"', mode)
                        self.assertEqual(mode.count("/arcade/measurement.js"), 1)
                        graph, = re.findall(r'<script type="application/ld\+json">(.*?)</script>', mode, re.S)
                        video = next(row for row in json.loads(graph)["@graph"] if row["@type"] == "VideoGame")
                        self.assertEqual(video["@id"], canonical + "#game")

    def test_player_metadata_escapes_markup(self):
        game = {"slug": "last-boat", "name": "Wind & Waves </script>", "category": "Road trips",
                "url": "https://funapps.ca/play/last-boat/"}
        output = arcade.player_metadata(game)
        self.assertEqual(output.count("</script>"), 1)
        self.assertIn("Wind &amp; Waves &lt;/script&gt;", output)
