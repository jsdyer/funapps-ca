"""Regression tests for the publisher, including the end of the queue."""
from datetime import date, timedelta
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from xml.etree import ElementTree as ET
import build
from scripts import bulletin, release_bulletin


class BulletinTests(unittest.TestCase):
    def setUp(self):
        self.stories = bulletin.scheduled()
        self.first = date.fromisoformat(self.stories[0]["date"])

    def test_game_coverage_and_dates(self):
        games = build.validate_config(json.loads((build.ROOT / "site.config.json").read_text()))
        self.assertTrue({g["slug"] for g in games}.issubset({s["game"] for s in self.stories}))
        self.assertEqual(len(self.stories), len({s["title"] for s in self.stories}))
        for offset, story in enumerate(self.stories):
            day = self.first + timedelta(days=offset)
            self.assertEqual(story["date"], str(day))
            batch = bulletin.released(self.stories, day)
            self.assertEqual(len(batch), offset+1)
            self.assertEqual(batch[0], story)

    def test_idempotent_midnight_catch_up_and_end(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            marker = folder / "released-through.txt"
            (folder / "schedule.json").write_bytes((bulletin.ROOT / "schedule.json").read_bytes())
            marker.write_text(str(self.first))
            self.assertFalse(release_bulletin.advance(folder, self.first))
            self.assertTrue(release_bulletin.advance(folder, self.first + timedelta(days=1)))
            self.assertEqual(marker.read_text().strip(), self.stories[1]["date"])
            self.assertFalse(release_bulletin.advance(folder, self.first + timedelta(days=1)))
            self.assertTrue(release_bulletin.advance(folder, self.first + timedelta(days=5)))
            self.assertEqual(marker.read_text().strip(), self.stories[5]["date"])
            self.assertTrue(release_bulletin.advance(folder, date.max))
            self.assertFalse(release_bulletin.advance(folder, date.max))
            self.assertEqual(marker.read_text().strip(), self.stories[-1]["date"])

    def test_public_release_boundaries(self):
        existing = [s for s in bulletin.all_stories() if "paragraphs" not in s]
        for count in (1, 2, len(self.stories)):
            editions = list(reversed(self.stories[:count])) + existing
            with self.subTest(count=count), tempfile.TemporaryDirectory() as tmp, \
                    patch.dict(os.environ, {"CONTEXT":"deploy-preview"}, clear=True), \
                    patch.object(build, "DIST", Path(tmp) / "out"), \
                    patch.object(bulletin, "all_stories", return_value=editions):
                build.build()
                root = build.DIST
                self.assertFalse((root / "articles/queue").exists())
                self.assertFalse((root / "articles/schedule.json").exists())
                latest = editions[0]
                index = (root / "index.html").read_text()
                self.assertIn(bulletin.path(latest), index)
                self.assertNotIn("measurement.js", index)
                paths = {x.findtext("{*}loc"):x.findtext("{*}lastmod") for x in ET.parse(root / "sitemap.xml").findall("{*}url")}
                self.assertEqual(paths["https://funapps.ca/"], latest["date"])
                rss = ET.parse(root / "articles/feed.xml").findall("channel/item")
                self.assertEqual(rss[0].findtext("link"), "https://funapps.ca" + bulletin.path(latest))
                self.assertTrue(all(x.findtext("pubDate") for x in rss))
                inventory = json.loads((root / "admin/seo/inventory.json").read_text())
                self.assertFalse([p["path"] for p in inventory["pages"] if p["issues"]])
                for item in self.stories:
                    path = bulletin.path(item)
                    public = item in editions
                    self.assertEqual((root / path.lstrip("/") / "index.html").exists(), public)
                    self.assertEqual("https://funapps.ca" + path in paths, public)
                    for kind in ("games", "play"):
                        self.assertEqual(path in (root / kind / item["game"] / "index.html").read_text(), public)
