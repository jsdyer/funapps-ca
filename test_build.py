"""Checks for catalogue input and generated search-engine output."""
import copy
import csv
import json
import unittest
import xml.etree.ElementTree as ET
from zipfile import ZipFile
import tempfile
from unittest.mock import patch
from pathlib import Path

import build


class CatalogueBuildTests(unittest.TestCase):
    def setUp(self):
        self.config = json.loads((Path(__file__).parent / "site.config.json").read_text())

    def test_featured_editor_requires_published_unique_games(self):
        games = [{"slug": "boat"}, {"slug": "closed", "published": False}]
        self.assertEqual(build.arcade.picks(games, ["boat"]), ["boat"])
        for choices in ([], ["boat", "boat"], ["invalid"], ["closed"], [42], "boat"):
            with self.assertRaises(ValueError):
                build.arcade.picks(games, choices)
        games = [{"slug": str(i)} for i in range(10)]
        with self.assertRaises(ValueError):
            build.arcade.picks(games, [g["slug"] for g in games])

    def test_studio_does_not_require_a_second_camera(self):
        with patch.dict(build.views.STUDIO, {"example": "Paint a boat."}):
            bar = build.views.switch("example")
            self.assertIn('data-view-group="studio"', bar)
            self.assertIn('data-view-switch="original"', bar)
            self.assertIn("Paint a boat.", build.views.help_text("example"))
            gallery = build.views.studio_gallery({"example": {"name": "Ship & Shore"}})
            self.assertIn("Ship &amp; Shore", gallery)
            self.assertIn('/play/example/?view=studio', gallery)

    def test_postcard_schedule_validation(self):
        rules = {key: {"mode": "always"} for key in build.scenes.ART}
        rules["winter"] = {"mode": "season", "start": "12-21", "end": "02-29"}
        build.scenes.validate(rules)
        for invalid in (None, [], {}, {**rules, "extra": {"mode": "off"}},
                        {key: {"mode": "off"} for key in rules}):
            with self.assertRaises(ValueError):
                build.scenes.validate(invalid)
        for invalid in (False, None, {"mode": "sometimes"}, {"mode": "off", "start": "01-01"},
                        {"mode": "season"}, {"mode": "season", "start": "04-31", "end": "05-02"},
                        {"mode": "season", "start": "12-01", "end": "3-1"}):
            with self.assertRaises(ValueError):
                build.scenes.validate({**rules, "winter": invalid})

    def test_unreleased_postcard_is_not_shipped_or_selected(self):
        scenes = build.scenes
        rules = {key: {"mode": "off"} for key in scenes.ART}
        rules["cabot"] = {"mode": "always"}
        rules["winter"] = {"mode": "season", "start": "12-01", "end": "03-20"}
        template = (build.ROOT / "index.html").read_text()
        with patch.object(Path, "read_text", return_value=json.dumps(rules)):
            public, editor = scenes.catalogue()
        self.assertEqual([s["id"] for s in public], ["cabot", "winter"])
        self.assertIsNone(next(s["src"] for s in editor["scenes"] if s["id"] == "midnight"))
        home = scenes.homepage(template, public)
        self.assertNotIn("midnight.svg", home)
        self.assertNotIn("harbour-arcade.webp", home)
        self.assertIn('content="https://funapps.ca/art/scenes/cabot.webp"', home)
        self.assertIn('<noscript><img class="harbour-print" src="/art/scenes/cabot.webp"', home)
        with tempfile.TemporaryDirectory() as folder:
            dest = Path(folder)
            (dest / "admin/scenes").mkdir(parents=True)
            asset = dest / "art/scenes/midnight.svg"
            asset.parent.mkdir(parents=True)
            asset.touch()
            scenes.write_editor(dest, editor)
            self.assertFalse(asset.exists())
            rules["midnight"] = {"mode": "season", "start": "12-31", "end": "01-01"}
            with patch.object(Path, "read_text", return_value=json.dumps(rules)):
                public, editor = scenes.catalogue()
            asset.touch()
            scenes.write_editor(dest, editor)
            self.assertTrue(asset.exists())
            self.assertIn("midnight.svg", scenes.homepage(template, public))

    def test_public_arcade(self):
        games = build.validate_config(self.config)
        with tempfile.TemporaryDirectory() as temp, patch.dict("os.environ", {}, clear=True):
            root = Path(temp) / "dist"
            with patch.object(build, "DIST", root):
                build.build()
            directory = json.loads((root / "arcade/games.json").read_text())
            published = [g["slug"] for g in directory["games"]]
            self.assertEqual(set(published), {g["slug"] for g in games})
            self.assertEqual(published[:len(directory["featured"])], build.arcade.picks(games))
            self.assertIn("noindex", (root / "admin/index.html").read_text())
            home = (root / "index.html").read_text()
            reports = json.loads((root / "admin/seo/inventory.json").read_text())
            pages = {p["path"]:p for p in reports["pages"]}
            self.assertFalse({p["path"]:p["issues"] for p in reports["pages"] if p["issues"]})
            self.assertEqual(len(reports["games"]), len(games))
            self.assertIn("noindex", (root / "admin/seo/index.html").read_text())
            self.assertIn("/admin/seo/*", (root / "_headers").read_text())
            self.assertIn('href="/admin/seo/"', (root / "admin/index.html").read_text())
            for source in [home, (root / "contact/index.html").read_text()]:
                self.assertIn("mailto:jeffrey@funapps.ca", source)
            maps = {}
            for filename in ("sitemap.xml", "games-sitemap.xml"):
                tree = ET.parse(root / filename)
                records = [n.text for n in tree.findall("./{*}url/{*}loc")]
                self.assertEqual(len(records), len(set(records)))
                maps[filename] = set(records)
            base = self.config["base_url"]
            self.assertEqual(maps["sitemap.xml"], {base + path for path in pages})
            self.assertEqual(maps["games-sitemap.xml"], {base + path for path,p in pages.items()
                if p["kind"] in {"play","guide","mode"} or path == "/packet-trace/"})
            self.assertNotIn("/games-sitemap.xml /sitemap.xml", (root / "_redirects").read_text())
            self.assertIn(base + "/views/", maps["sitemap.xml"])
            self.assertFalse(any("?view=" in u for u in maps["sitemap.xml"]))
            gallery = (root / "views/index.html").read_text()
            self.assertIn('href="/views/"', home)
            for slug, view in build.views.GAMES.items():
                player = root / "play" / slug
                guide = (root / "games" / slug / "index.html").read_text()
                for source in (home, guide, gallery):
                    self.assertIn(f'href="{build.views.destination(slug)}"', source)
                self.assertIn(f'data-view-group="{view.key}"', (player / "index.html").read_text())
                self.assertIn('/arcade/view-switch.js', (player / "game.html").read_text())
                if slug in build.views.STUDIO:
                    self.assertTrue((player / "studio.mjs").is_file())
                    self.assertIn(f'data-preview="{slug}"', gallery)
                    self.assertIn('data-studio-panel', (player / "index.html").read_text())
                    self.assertIn('studio-controls.js', (player / "game.html").read_text())
                else:
                    self.assertNotIn('data-studio-panel', (player / "index.html").read_text())
                pair = [root / f"art/views/{slug}-{style}.jpg" for style in ("original", "new")]
                self.assertNotEqual(pair[0].read_bytes(), pair[1].read_bytes())
            with ZipFile(root / "press/funapps-canada.zip") as kit:
                for slug, view in build.views.GAMES.items():
                    for suffix in ("original", view.key):
                        self.assertIn(f"comparisons/{slug}-{suffix}.jpg", kit.namelist())
                    if view.extra:
                        self.assertIn(f"comparisons/{slug}-{view.extra.key}.jpg", kit.namelist())
                        self.assertIn(f'href="{build.views.destination(slug, view.extra)}"', gallery)
            self.assertNotIn('data-view-group', (root / "play/harbour-lights/index.html").read_text())
            items = ET.parse(root / "articles/feed.xml").findall("channel/item")
            self.assertEqual({item.findtext("link") for item in items},
                             {base + p["path"] for p in pages.values() if p["kind"] == "article"})
            for story in build.bulletin.all_stories():
                path = build.bulletin.path(story)
                self.assertIn(path, pages)
                self.assertIn(path, (root / "articles/index.html").read_text())
                self.assertIn(path, (root / "games" / story["game"] / "index.html").read_text())
            covers, icons, posters, shares = set(), set(), set(), set()
            admin = json.loads((root / "admin/scenes/catalogue.json").read_text())
            self.assertEqual({row["game"] for row in admin["scenes"] if "game" in row}, set(published))
            for game in games:
                slug = game["slug"]
                self.assertEqual(game["url"], f"https://funapps.ca/play/{slug}/")
                photo = f"art/{slug}.webp"
                self.assertIn("/" + photo, home)
                covers.add((root / photo).read_bytes())
                play, guide = root / "play" / slug, root / "games" / slug
                icon = (play / "favicon.png").read_bytes()
                icons.add(icon)
                self.assertEqual(icon, (guide / "favicon.png").read_bytes())
                card = f"art/share/{slug}.jpg"
                illustration = f"art/posters/{slug}.webp"
                share_url = "https://funapps.ca/" + card
                if slug in build.arcade.MODES:
                    mode_url = game["url"] + build.arcade.MODES[slug].removesuffix(".html")
                    self.assertIn(f'href="{mode_url}"', (guide / "index.html").read_text())
                    self.assertIn(mode_url, maps["games-sitemap.xml"])
                self.assertIn("/" + photo, pages[f"/games/{slug}/"]["images"])
                self.assertIn("/" + illustration, pages[f"/games/{slug}/"]["images"])
                self.assertIn("/" + card, pages[f"/play/{slug}/"]["images"])
                posters.add((root / illustration).read_bytes())
                shares.add((root / card).read_bytes())
                self.assertIn("/" + photo, (guide / "index.html").read_text())
                self.assertIn('href="/' + illustration + '"', (guide / "index.html").read_text())
                for directory_path in (play, guide):
                    source = (directory_path / "index.html").read_text()
                    self.assertEqual(source.count('property="og:image"'), 1, slug)
                    self.assertIn(f'property="og:image" content="{share_url}"', source)
                    self.assertIn(f'name="twitter:image" content="{share_url}"', source)
                    for required in ("/arcade/bar.js", "data-find-games", "favicon.ico", "apple-touch-icon.png"):
                        self.assertIn(required, source, slug)
                    self.assertNotIn(".netlify.app", source, slug)
                if slug not in build.arcade.NATIVE:
                    child = (play / "game.html").read_text()
                    self.assertIn("noindex", child)
                    self.assertIn("/arcade/inside.js", child)
            self.assertEqual(len(covers), len(games))
            self.assertEqual(len(icons), len(games))
            self.assertEqual(len(posters), len(games))
            self.assertEqual(len(shares), len(games))
            with ZipFile(root / "admin/scenes/funapps-posters.zip") as archive:
                table = csv.DictReader(archive.read("captions.csv").decode("utf-8-sig").splitlines())
                rows = list(table)
                self.assertEqual(len(rows), len(games))
                self.assertEqual({r["Play URL"] for r in rows}, {g["url"] for g in games})
                self.assertEqual({r["Poster"] for r in rows} | {"captions.csv"}, set(archive.namelist()))
                self.assertEqual({archive.read(r["Poster"]) for r in rows}, shares)

    def test_game_posters_need_an_original_postcard_fallback(self):
        rules = {key: {"mode": "off"} for key in build.scenes.ART}
        rules["game-cabot-trail"] = {"mode": "always"}
        games = [{"slug": "cabot-trail"}]
        with self.assertRaises(ValueError):
            build.scenes.validate(rules, games)
        rules["puffin"] = {"mode": "always"}
        build.scenes.validate(rules, games)
        with self.assertRaises(ValueError):
            build.scenes.validate(rules, [])

    def test_unique_catalogue_and_sitemap_scope(self):
        games = build.validate_config(self.config)
        urls = build.sitemap_urls(self.config, games)
        self.assertEqual(len(urls), len(set(urls)))
        self.assertIn("https://funapps.ca/play/donair-dash/", urls)
        self.assertIn("https://funapps.ca/play/clams-and-chips/", urls)
        self.assertIn("https://funapps.ca/packet-trace/", urls)
        self.assertTrue(all("netlify.app" not in url for url in urls))
        expected_play = len(games) + len(build.arcade.MODES)
        self.assertIn(self.config["base_url"] + build.LIGHTS_PATH, urls)
        self.assertEqual(len(games) + 3 + len(build.bulletin.all_stories()) + len(build.INFO_PAGES) + expected_play + len(build.lifestyle.routes(build.lifestyle.read("apps.json"))), len(urls))

    def test_strategies_and_play_routes(self):
        games = build.validate_config(self.config)
        notes = build.read_guides(self.config)
        self.assertEqual(len(games), len({notes[g["slug"]]["strategy"] for g in games}))
        for game in games:
            guide = notes[game["slug"]]
            html = build.detail_page(self.config, game, games, guide=guide)
            for field in ("strategy", "challenge", "heading"):
                self.assertIn(build.esc(guide[field]), html)
            for slug in guide["related"]:
                self.assertIn(f'href="/games/{slug}/"', html)
            if "legacy_url" in game:
                self.assertNotIn(game["legacy_url"], html)
                self.assertIn(f'href="{game["url"]}"', html)
                self.assertNotIn(game["legacy_url"], build.game_card(game))

    def test_verification_and_editorial_ads_are_enabled_separately(self):
        publisher = build.publisher
        options = {"ADSENSE_PUBLISHER_ID": "ca-pub-1111222233334444"}
        with patch.dict("os.environ", {}, clear=True):
            self.assertEqual(publisher.verification(publisher.settings()), "")
            self.assertEqual(publisher.article_placement(publisher.settings()), "")
        with patch.dict("os.environ", options, clear=True):
            self.assertIn("ca-pub-1111222233334444", publisher.verification(publisher.settings()))
            self.assertEqual(publisher.article_placement(publisher.settings()), "")
        with patch.dict("os.environ", {**options, "ADSENSE_ARTICLE_SLOT": "1234567890"}, clear=True):
            with self.assertRaises(ValueError):
                publisher.settings()
        options.update(ADSENSE_ARTICLE_SLOT="1234567890", ADSENSE_CMP="google-privacy-messaging")
        with patch.dict("os.environ", options, clear=True):
            self.assertIn('data-ad-slot="1234567890"', publisher.article_placement(publisher.settings()))
        with patch.dict("os.environ", {**options, "CONTEXT": "deploy-preview"}, clear=True):
            self.assertEqual(publisher.settings(), publisher.Adsense())
        for invalid in ["pub-0000000000000000", 'pub-1234"><script>', "ca-"]:
            with self.subTest(invalid=invalid), patch.dict("os.environ", {"ADSENSE_PUBLISHER_ID": invalid}, clear=True):
                with self.assertRaises(ValueError):
                    publisher.settings()

    def test_analytics_requires_an_explicit_public_site(self):
        with patch.dict("os.environ", {}, clear=True), patch.object(Path, "read_text", return_value='{"scriptUrl":"","websiteId":""}'):
            self.assertEqual(build.analytics_tag(), "")
        options = {"UMAMI_SCRIPT_URL": "https://stats.example.com/script.js",
                   "UMAMI_WEBSITE_ID": "bf1a19b6-e3a8-44fa-9480-d2edb6355047"}
        with patch.dict("os.environ", options):
            self.assertIn('data-domains="funapps.ca,www.funapps.ca"', build.analytics_tag())
        with patch.dict("os.environ", {**options, "UMAMI_SCRIPT_URL": "javascript:alert(1)"}):
            with self.assertRaises(ValueError):
                build.analytics_tag()

    def test_cloud_tracking_is_configured_once_and_private_reports_stay_separate(self):
        snippet = {"scriptUrl": "https://cloud.umami.is/script.js", "websiteId": "bf1a19b6-e3a8-44fa-9480-d2edb6355047"}
        with patch.dict("os.environ", {}, clear=True), patch.object(Path, "read_text", return_value=json.dumps(snippet)):
            self.assertEqual(build.umami_settings()["api"], "https://api.umami.is/v1")
            self.assertIn('data-website-id="' + snippet["websiteId"] + '"', build.analytics_tag())
        with patch.dict("os.environ", {}, clear=True), patch.object(Path, "read_text", return_value=json.dumps({**snippet, "apiKey": "invalid"})):
            with self.assertRaises(ValueError):
                build.umami_settings()
        options = {"UMAMI_SCRIPT_URL": snippet["scriptUrl"], "UMAMI_WEBSITE_ID": snippet["websiteId"]}
        for context in ("deploy-preview", "branch-deploy", "dev"):
            with patch.dict("os.environ", {**options, "CONTEXT": context}):
                self.assertEqual(build.analytics_tag(), "")
                self.assertEqual(build.umami_settings()["websiteId"], "")
        with tempfile.TemporaryDirectory() as temp, patch.dict("os.environ", options, clear=True):
            dist = Path(temp) / "dist"
            with patch.object(build, "DIST", dist):
                build.build()
            self.assertEqual(json.loads((dist / "admin/stats/settings.json").read_text()),
                             {**snippet, "api": "https://api.umami.is/v1"})
            self.assertIn("toggle-stats", (dist / "privacy/index.html").read_text())
            for page in dist.rglob("*.html"):
                rel = page.relative_to(dist)
                if rel.parts[0] in ("admin", "privacy", "contact") or page.name == "game.html":
                    self.assertNotIn("measurement.js", page.read_text(), rel)
                elif page.name == "index.html" and rel.parts[0] in ("play", "games", "apps", "articles"):
                    self.assertEqual(page.read_text().count("measurement.js"), 1, rel)
            home = (dist / "index.html").read_text()
            self.assertEqual(home.count("measurement.js"), 1)
            self.assertLess(home.index('id="arcade"'), home.index('id="canadian-stories"'))
            self.assertLess(home.index('id="canadian-stories"'), home.index('id="apps"'))
            self.assertEqual(home.count('data-umami-event-source="bulletin"'), len(build.ARCADE_NEWS) + 2 + len(build.bulletin.all_stories()[:3]))
            self.assertEqual(home.count('data-umami-event="app-open"'), 4)

    def test_every_lifestyle_app_and_regional_guide_has_a_sitemap_url(self):
        apps = build.lifestyle.read("apps.json")
        games = build.validate_config(self.config)
        urls = set(build.sitemap_urls(self.config, games))
        for path in build.lifestyle.routes(apps):
            self.assertIn(self.config["base_url"] + path, urls)
        labels = {g["slug"]: g["name"] for g in games}
        for app in apps:
            related = app["related_game"]
            self.assertEqual(labels[related["slug"]], related["name"])

    def test_duplicate_game_rejected(self):
        self.config["games"].append(copy.deepcopy(self.config["games"][0]))
        with self.assertRaisesRegex(ValueError, "Duplicate game slug"):
            build.validate_config(self.config)

    def test_duplicate_play_url_rejected(self):
        self.config["games"][1]["local_bundle"] = False
        self.config["games"][1]["url"] = self.config["games"][0]["url"]
        with self.assertRaisesRegex(ValueError, "Duplicate game URL"):
            build.validate_config(self.config)

    def test_unsafe_url_and_slug_rejected(self):
        for url in ("javascript:alert(1)", "https://user:password@example.com/", "http://example.com/"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                build.validate_url(url, "game")
        self.config["games"][0]["slug"] = "../../outside"
        with self.assertRaisesRegex(ValueError, "Invalid game slug"):
            build.validate_config(self.config)

    def test_html_and_structured_data_escaped(self):
        game = copy.deepcopy(self.config["games"][0])
        game["name"] = 'Name <script>alert("x")</script>'
        game["description"] = '</script><img src=x onerror="alert(1)">'
        page = build.detail_page(self.config, game, [game])
        self.assertNotIn('<img src=x', page)
        self.assertIn('&lt;script&gt;', page)
        self.assertIn('\\u003c/script\\u003e', page)

    def test_draft_game_excluded(self):
        self.config["games"][0]["published"] = False
        games = build.validate_config(self.config)
        self.assertNotIn(self.config["games"][0]["slug"], [game["slug"] for game in games])

    def test_local_bundle_url_matches_its_published_route(self):
        game = self.config["games"][0]
        game["local_bundle"] = True
        game["url"] = "https://example.com/"
        with self.assertRaisesRegex(ValueError, "local bundle must use"):
            build.validate_config(self.config)
        game["url"] = f"https://funapps.ca/play/{game['slug']}/"
        self.assertTrue(build.validate_config(self.config))


if __name__ == "__main__":
    unittest.main()
