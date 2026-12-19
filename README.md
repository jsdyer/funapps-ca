# funapps.ca

The Harbour Arcade brings together Canadian games, local activities and player guides. Every game launches at `https://funapps.ca/play/<slug>/`. The older addresses in `legacy_url` let the build update cross-links in the public copies. Previous deployments can stay up for bookmarks and locally saved progress.

## Choose the featured games

Open <https://funapps.ca/admin/> to preview, reorder and review one to nine picks. The editor is public and contains no traffic data. Copy the list and edit `featured.json` on GitHub, or use the direct publish option with a temporary, fine-grained GitHub token restricted to this repository with Contents read and write. The editor checks the current owner and order before writing and sends credentials only to GitHub. The site rebuilds from main. The two hero links are configured separately in `index.html`.

The featured list controls the first cards, the Featured filter and the opening search suggestions. Use `/` to search. Shared search, tips and compact player styling live in `arcade/`. The build keeps each game's own viewport and scripts in a same-origin frame except for the direct pages in `scripts/arcade.py`. Keep those pages compatible with embeds and daily links.

## Schedule homepage postcards

Use <https://funapps.ca/admin/scenes/> to preview the rotation on any Halifax date. Set each illustration to All year, Seasonal or Off. Review changes and copy the settings into `scenes.json` on GitHub, or publish with the same owner permissions used for featured games. Keep one or more original postcards on all year. The first all-year postcard provides a script-free fallback. The first all-year WebP supplies the social card.

Both endpoints of a seasonal range are included each year. A December start and a January end span New Year’s Day. The first release keeps New Year off and omits the SVG from the published site. To include it in future, select Seasonal on that card, confirm the dates and publish. A changed setting needs a build. Ordinary calendar changes take effect at the next page load without a build.

The homepage loads one illustration on arrival. It picks between the original postcards, featured posters and other game posters with equal probability, remembers the last ID in session storage and cycles groups on reload. Use either arrow or the title menu to browse. The shared clock and season checks live in `arcade/scenes.js`. Add new artwork and its title and description in `scripts/scenes.py` and add the corresponding schedule to `scenes.json`.

## Game posters and social sharing

Open <https://funapps.ca/admin/scenes/#posters> to search, schedule and download the art. The ZIP contains a JPG per public game plus a CSV with matching filenames, captions, links and alt text. The editor changes homepage visibility only. Game guides still offer the art through `/games/<slug>/#poster`. An active poster can open on the homepage with `/?poster=<slug>`. Use the play or guide URL to share a specific game on social media.

Keep the original 16:9 catalogue covers. Each full illustration is a separate 768 × 512 WebP in `art/posters/`. Add a description to `poster-descriptions.json`, a line to `scripts/share-lines.json` and a `game-<slug>` rule to `scenes.json`. The 1200 × 630 JPG in `art/share/` is rendered from `scripts/share-card.html`. For artwork, hook or title changes, run `node scripts/render-share.cjs <slug>` with Playwright and Chromium installed locally. Omit the slug to regenerate all cards. Set `CHROMIUM_PATH` to use another local Chromium binary. Check the title fit and commit both assets. The Netlify build uses the checked-in JPGs.

## Publish the FunApps hub on Netlify

The production project is **funapps-hub**, with the Netlify address <https://funapps-hub.netlify.app/> and canonical domain <https://funapps.ca/>. Connect this repository in Netlify; `netlify.toml` supplies the build command `python3 build.py` and publish directory `dist`.

To preview the exact static output locally:

```sh
python3 build.py
python3 -m http.server 8080 --directory dist
```

Open <http://localhost:8080/>. Python 3 is the only build dependency. The build copies an explicit list of browser assets, preserves Packet Trace and the solo activities, and generates:

- the homepage catalogue, available without JavaScript;
- `/games/<slug>/` pages with descriptions, launch links, canonical URLs and structured data;
- `/play/<slug>/` for games with `local_bundle: true`, copied from their maintained `standalone-games/<slug>/web/` release;
- `/sitemap.xml`, `/robots.txt`, and a proper `404.html`;
- a game-only XML sitemap at `/games-sitemap.xml` and a redirect from `/sitemap.php` to the central sitemap;
- an HTTPS `www.funapps.ca` redirect to the canonical apex domain.

The Netlify output does not include the optional multiplayer Node server or its UI. Those sources are retained for a separate Node deployment; Netlify static hosting cannot run its persistent rooms and Server-Sent Events server.

The production sitemap is <https://funapps.ca/sitemap.xml>. It contains first-party pages, guides and launch URLs. The internal game documents and the editor are excluded.

## Search and publishing checks

Use [Search & SEO](https://funapps.ca/admin/seo/) to browse titles, descriptions, links and image listings for the latest build. The public page contains only published information. Choose the funapps.ca property in Search Console, export **Performance → Search results** as CSV, then drop the ZIP or its tables in the dashboard. For crawl issues, export the Page indexing summary or a reason’s example URLs. English and French exports are supported. All imported reports stay in memory in the current browser tab. Clear reports or reload to discard them. Only the filtered CSV download saves a copy.

Use the same filters and date range for related tables or use Google's comparison export for two periods. Importing a new table replaces that type. Multiple tables of the same type in one batch are selectable. Game totals add page rows matching each game’s player, guide and extra modes. Queries are a separate report. To isolate one game’s search terms, filter by page before exporting. Position is impression-weighted and the click-through rate uses the exported counts. The editorial prompts and HTML checks are independent of actual Google indexing.

Keep the main sitemap in Search Console. The optional [games sitemap](https://funapps.ca/games-sitemap.xml) is a subset for reporting, including Packet Trace. The build adds every local player, guide and listed alternate mode automatically. Update the player topic and description in `scripts/play-copy.json`, the game and guide copy in `site.config.json` and `guides/`, and the applicable last-modified dates for material changes. New directly playable alternate modes need entries in `MODES` and `MODE_COPY` in `scripts/arcade.py`. Netlify serves each alternate mode at its extensionless address. For a local Python server use the corresponding .html file. The build checks the finished HTML, canonical URLs, assets and sitemap against the catalogue.

The [Harbour Bulletin](https://funapps.ca/articles/) has an [RSS feed](https://funapps.ca/articles/feed.xml). For a new field note, add a row to `articles/field-notes.json` and its matching HTML body in `articles/`. Include the game and guide links, evidence for the example, and the publication date. The build creates the archive, feed, game cross-links and structured data. Check the new page and its links on small and large screens.

Run `python3 -m unittest discover` and `node --test tests/seo-*.test.mjs` (Node 22+). The import tests use synthetic exports.

## Favicon

The gold game-controller mark is provided as `favicon.png` (96 × 96), `favicon.ico` (16–256 px), and `apple-touch-icon.png` (180 × 180). The homepage and inline activities share this tab icon. Each standalone game, its detail page, and Packet Trace use their own icon set. The former `/favicon.svg` URL redirects to the PNG. Keep these URLs stable for browser caches and Google Search; search-result icons update after Google recrawls the homepage and image.

## Add or edit a standalone game

Edit **`site.config.json`** and add a matching entry in **`guides/*.json`**. Include a `heading`, a practical `strategy` checked against the game rules, a playable `challenge` and two distinct companion slugs in `related`. Update `detail_updated_at` when a guide changes. Run `python3 -m unittest discover` and `python3 build.py`. The catalogue opens with nine cards. Picks from `featured.json` come first. Include a full 16∶9 WebP cover at `art/<slug>.webp` and the game's icons. The collection filters use `COLLECTIONS` in `build.py`. All cards are present without JavaScript.

```json
{
  "slug": "your-game",
  "name": "Your Game",
  "url": "https://funapps.ca/play/your-game/",
  "local_bundle": true,
  "description": "A short, accurate description of what the player does.",
  "category": "Quick challenges",
  "icon": "🎮",
  "color": "#d9e2c5",
  "controls": ["Describe a confirmed way to play."]
}
```

Use a unique lowercase slug and supply controls for the player tips. Set `published` to false to keep a game out of the public catalogue.

The builder rejects duplicate slugs, duplicate play URLs, unsafe URLs and malformed colours. Text is escaped in HTML and structured data. `catalogue.js` enhances the generated cards with search/category filters; the cards and links still work when JavaScript is unavailable.

Run the focused build checks with `python3 -m unittest test_build.py`.

## Harbour Lights

The FunApps homepage features [Harbour Lights](https://funapps.ca/play/harbour-lights/). Its source lives in `standalone-games/harbour-lights/`. The round data comes from CoolCode's [Lightkeeper](https://coolcode.ca/lightkeeper/) and the Canadian Coast Guard List of Lights. The game shows the record for each round at the reveal. Daily lookout and Echo watch share the same records with the interactive [Peggy’s Cove field notes](https://funapps.ca/articles/reading-the-lights/). Review the article’s printed timings and compare all three pairs when refreshing the deck.

To verify the checked-in deck, run `python3 scripts/import_harbour_lights.py --check`. For an offline check, add `--checkout /path/to/lightkeeper` with the pinned revision available locally. To refresh it, review the identifiers and revision in the importer, confirm each listed timing and correction edition, regenerate the deck and run the game's tests. The ordinary FunApps build uses the saved deck.

Run `node --test standalone-games/harbour-lights/rhythm.test.mjs` for timing and scoring checks. With Python Playwright and Chromium installed, run `python3 standalone-games/harbour-lights/test_browser.py http://localhost:8080` against the built site to play through three rounds with keyboard, mouse and touch.

## Yesterday’s Internet

[Yesterday’s Internet](https://funapps.ca/play/yesterdays-internet/) uses dated bulletin-board listings, community-network records and Statistics Canada releases from [FreeNet Echo](https://coolcode.ca/freenet-echo/) and [Archive Shelf](https://coolcode.ca/archive-shelf/). The reveal links each answer to the CoolCode record and the original source.

Run `python3 scripts/import_yesterdays_internet.py --check` to verify the saved deck. Use `--freenet /path/to/freenet-echo --hub /path/to/jsdyer.github.io` to read the pinned revisions from local checkouts. Run `node --test standalone-games/yesterdays-internet/rounds.test.mjs` to check how the game pairs and orders records.

CoolCode embeds the FunApps play pages for both data games. Adding `?embed=coolcode` in the CoolCode frame hides the arcade navigation and reports the game height to the parent as the player opens or closes a reveal.

## Regional games

| Game | Browser technology | Play path |
| --- | --- | --- |
| Fundy Tidekeeper | Native Web Components and SVG | `/play/fundy-tidekeeper/` |
| Cabot Trail: Postcard Cruise | Canvas 2D and JavaScript | `/play/cabot-trail/` |
| Kouchibouguac Trail Ride | Phaser 3, Canvas renderer | `/play/kouchibouguac-cycle/` |
| PEI Potato Harvest | Svelte and TypeScript | `/play/pei-potato-harvest/` |
| Newfoundland Ferry | React, TypeScript and SVG | `/play/newfoundland-ferry/` |
| Postcards from Canada | Vue, TypeScript and SVG | `/play/canada-roadtrip/` |
| Westward: Mountain Run | Svelte + TypeScript + SVG | `/play/rockies-explorer/` |
| Prairie Windrider | p5.js + Canvas 2D | `/play/prairie-windrider/` |
| North of the Harbour: Supply Run | Vue + TypeScript + SVG | `/play/arctic-expedition/` |
| Bonjour, voisin! — Québec | Alpine.js + SVG | `/play/quebec-bonjour/` |
| Signal Hill: 1901 | Web Components + Web Audio + SVG | `/play/cabot-tower-signals/` |
| Niagara: Current Keeper | React + TypeScript + SVG | `/play/niagara-currents/` |

The twelve regional games open in casual quick-play modes: moving scenes, concise visual cues and direct controls. Original planning, puzzle and adventure modes remain available from secondary links inside the games. Signal Hill rewards precise centre tracking while receiving the three dots of Morse S with Marconi's kite antenna in 1901. Westward jumps on the start of a press. Québec puts an anglophone diner at a restaurant table to practise ordering in French, with picture cues and optional English help.

Each game's source, tests, reference notes, and build instructions are in its `standalone-games/<slug>/` directory. The generated `web/` releases are committed, including framework code, so the production Python build needs no npm downloads. There are no runtime CDN dependencies or API keys. Rebuild a game's release after changing its source; commit both source and release.

To install locked dependencies, run the regional game rule-test suites, and rebuild the framework releases:

```sh
python3 scripts/build_new_games.py --install --test
python3 build.py
python3 -m unittest test_build.py
```

Without `--install`, the script uses existing local dependencies. Buildless games skip the build step. New bundled entries must use `https://funapps.ca/play/<slug>/` as their URL. These routes work without new DNS records; the previous custom-domain setup list remains in `docs/FUNAPPS-AUDIT-2026-11-23.md`.

## Activities

- **Packet Trace** — investigate and contain three simulated network breaches on a rotatable 3D topology. Use the device inspector or command console to follow evidence, isolate hosts, rotate credentials, and restore services.
- **The Canada Quiz** — eight randomly selected trivia questions, with immediate feedback.
- **The Great Unscramble** — Canadian-flavoured word puzzles with hints and answer reveal.
- **Cabin Match** — a relaxed six-pair memory game with no clock.
- **The Little Things Bingo** — a fresh 3 × 3 card celebrating everyday moments.
- **Postcard Shuffle** — guess the province or territory from five randomly selected postcards; collect stamps and explore the places afterward.
- **Tiny Road Trip** — choose one of five fictional region-inspired trips and make your own unhurried choices at three stops.
- **Northern Lights Studio** — compose an aurora scene, shuffle the sky, and download your artwork as an SVG.
- **Rain Window** — mix ambient sounds with independent volume controls and a sleep timer.
- **Postcard Maker** — customize an illustrated scene, stamp, and message, then download a PNG.

Browse by activity type, choose a random activity, or save favourite picks for later. Favourites are stored in the browser's local storage, not on a server; they may disappear if browser data is cleared. If local storage is unavailable they last only until the page closes. In-progress games and artwork reset when closed. Postcard links are optional external links; nothing is fetched for the activities themselves.

## Packet Trace

Open **Packet Trace** from the activity collection or visit `/packet-trace/`. Each incident advances on successful actions, so reading logs, checking links, and moving the camera leave the turn counter alone. The mission briefing identifies what needs to be restored. The debrief scores your response on speed, service availability, and whether the intrusion spread.

Use the map or the device list to select a node. The console supports `help`, `nodes`, `inspect`, `links`, `scan`, `isolate`, `rotate`, `restore`, `wait`, `brief`, `status`, `report`, and `clear`. For example, type `nodes` to see device IDs, then `scan <device-id>` to collect evidence. The same actions are available as buttons.

The network and incidents are fictional. The game runs entirely in the browser and sends no commands to real hosts. It works on static hosting and uses no packages or external services. Keep `packet-trace/` intact when publishing the browser assets. The scenarios and rules live in `engine.js`, the 3D camera and drawing code in `scene.js`, and the interface in `app.js`.

## Multiplayer

Open **Play together**, enter a display name and create a room. Share the link or six-character code with friends. Up to eight people can join a room and use text chat. The host can draw shared conversation cards between games.

- **Maple Quiz** — two to eight players answer five shared questions. Answers stay hidden until everyone has submitted or the host reveals the round.
- **Campfire Four** — two players take turns placing a token on a 5 × 5 board. Four in a row wins. The host and the first other connected player play while everyone else can watch and chat.
- **Cabin Mosaic** — paint a shared 12 × 12 pixel mural in real time. The host can open a canvas alone, and anyone in the room can contribute or export a PNG. Download a copy before ending the activity to keep it.

The host starts or ends activities, pauses new joins, and can remove a player. Share invitations with people you trust. A removed player can use the invite again while the room is open to new joins.

Keep the room tab to reconnect to the same seat after a reload or brief connection loss. A disconnected seat expires after about five minutes, and the host role can pass to a connected player after about 45 seconds. The room holds the latest 40 messages in memory. Rooms, matches, and chat disappear when all seats leave or expire, or when the process restarts.

## Run locally

With Node.js 22 or newer, run from the repository root:

```sh
node multiplayer/server.cjs
```

Open <http://127.0.0.1:8080/>. The server defaults to `127.0.0.1:8080`. Set `HOST` and `PORT` to override those values. There is no package installation, build step, or database. Use separate browser profiles or a private window to try a room with two seats.

For solo-only static hosting, publish the browser assets. Keep the server's `.cjs` files outside the document root. Multiplayer requires the Node process.

## Host with Apache

Run one Node process bound to loopback under your process supervisor. In the site's HTTPS virtual host, enable `mod_proxy` and `mod_proxy_http` and add:

```apache
ProxyPreserveHost On
ProxyPass "/" "http://127.0.0.1:8080/" timeout=60
ProxyPassReverse "/" "http://127.0.0.1:8080/"
```

Keep `/api/rooms/*/events` responses unbuffered and uncompressed through the proxy or CDN so room updates stream immediately. `GET /api/health` returns `{"ok":true}` when the app is reachable. Hostname and HTTPS configuration belong to your web server and DNS. Run a single process per site because rooms live in process memory.

## Multiplayer code

`multiplayer/server.cjs` serves the public files and HTTP routes. The explicit `SITE_FILES` list controls which files the server exposes. `rooms.cjs` manages room membership, chat, permissions, and per-player snapshots streamed over Server-Sent Events. `room-games.cjs` holds the authoritative game rules and quiz questions. The room browser client is in `multiplayer/rooms.js`. Cabin Mosaic keeps its server rules in `multiplayer/mosaic.cjs` and drawing controls in `multiplayer/mosaic.js`. Add or edit quiz prompts in `QUESTIONS`, with the correct option first.

## Add another activity

The original activities and their registry live in `games.js`; individual activities use `fg-*` styles from `games.css`. `postcards.js` registers itself, while `extensions.js` registers standalone modules such as `roadtrip.js` and `rain-window.js`. New activities can follow either pattern: expose metadata with a unique ID and a `mount(container)` function, then register it before `app.js` runs. Return a cleanup function from `mount` when an activity uses timers, audio, or other resources. The launcher calls it when the activity closes. Main site layout and browsing controls are in `index.html`, `app.js` and `styles.css`.

## Standalone game maintenance

Maintain each public release in `standalone-games/<slug>/web/`. Some releases have an additional source directory for rebuilding. See `standalone-games/portable/README.md` for the five client-side ports and their shared assets, and `standalone-games/three-shared/README.md` for the local Three.js releases. The Python build assembles the full site. Earlier deployments and their packaging scripts are retained for historical use.

### Game icons

Every standalone game and Packet Trace keep four files in `game-icons/<slug>/`: `source.png` (256 px), `favicon.png` (96 px), `favicon.ico` (16, 32, 48 and 64 px), and `apple-touch-icon.png` (180 px). The artwork uses recognizable game-specific subjects and contains no text. `game-icons/designs.json` records the illustration brief for each game.

The nine inline activities use 96 px card images from `activity-icons/<activity-id>.png`. Add a matching file when registering another inline activity. The hub emits card art under `/icons/`. Static releases use `scripts/game_favicons.py`. For a standalone framework project, copy the generated favicon formats into its public assets and update its page head and any install icon. The regional rebuild script also reapplies them after regenerating framework bundles. Icon URLs are relative to each release, so they work at a `/play/` path, a Netlify address or a future custom subdomain. Existing game-specific SVG files remain available for old bookmarks, while page declarations prefer the new PNG/ICO files.

Regenerate the sizes from the committed source images with `python scripts/render_game_icons.py` (Pillow is needed only for this artwork step; production builds still use Python's standard library). Keep the filenames stable. Google selects one favicon per hostname, so games under the same `funapps.ca` hostname retain the hub icon in Google Search even though browser tabs can show their own game icons.

See [the current production inventory and audit](docs/FUNAPPS-AUDIT-2026-11-26.md), [the November 2026 domain setup guide](docs/FUNAPPS-AUDIT-2026-11-23.md) and [DNS mapping](docs/funapps-dns.csv). Those are historical references. The public catalogue now launches all games on funapps.ca.

## The Harbour Bulletin

Update the dated issue in `index.html` and the `ARCADE_NEWS` entries in `build.py` together. These four short notes link straight to their games. The same list powers Freshly updated. Keep the two stories in the bulletin linked to the corresponding articles. Outings and deals are grouped separately by `scripts/lifestyle.py`.

## Lifestyle apps and analytics

The hub builds the four apps under `/apps/` from `lifestyle/`. Outdoor plans include permanent Halifax and Langley guides. The gift shortlist stores selections in the visitor’s browser. Gift prices are dated editorial checks in Canadian dollars. Update the item and verification date together when checking a shop again.

Game Night requests Canadian prices for the titles in `lifestyle/store-games.json` through the Netlify function `game-prices`. The response is cached at the edge for 30 minutes. The app can use its committed snapshot for up to 24 hours if the store is unavailable. After that, it labels suggestions as unpriced. Both the store request and the four apps work without private API keys. Run `netlify dev` to exercise the function locally or serve `dist/` to check the static fallback.

### Connect Umami Cloud

1. Create a website named FunApps for `funapps.ca` in Umami Cloud. In the website editor, copy the public tracking code.
2. Open <https://funapps.ca/admin/setup/>, validate the code, and commit the two public fields to `umami.json` using the link in the setup page. No credentials belong in the JSON. Netlify rebuilds from main. A pair of explicit `UMAMI_SCRIPT_URL` and `UMAMI_WEBSITE_ID` build variables takes precedence when provided.
3. Visit a play page in a normal browser and use a game control. Look for that path and the first interaction in Umami. Filter Pages to `/play/` and compare game slugs in the custom event properties. A testing browser can opt out at <https://funapps.ca/privacy/#statistics-choice>.
4. Use <https://funapps.ca/admin/stats/> to compare games. Hobby users can copy page counts or use a local CSV. An optional live report needs an API-enabled plan. The browser makes requests directly to Umami and discards the key after the report. Never put a reporting key in the tracking tag, repository or settings.

The public tracker is off until a website is configured. Only top-level production pages on funapps.ca and www.funapps.ca can load it. Preview builds, admin pages, embedded games and contact and privacy pages skip it. The report omits URL queries and fragments. External referrers are trimmed to their origin. The opt-out uses the browser's `umami.disabled` preference. Do Not Track, Global Privacy Control and blocked local storage also skip measurement. Failed analytics must never prevent play.

With Umami enabled, page views, activity opens and saves, and outbound deal clicks supplement these game events:

| Event | When it fires | Event fields |
| --- | --- | --- |
| `game-launch` | A visitor follows a Play link on the hub, a guide or the comparison page. | Game slug and button location (`hero`, `poster`, `guide-poster`, `arcade`, `search`, `guide`, `related`, `bulletin`, `press`, or `views`) and the view when selected explicitly. |
| `game-view` | One camera change, opening a link to an alternate view or automatic fallback. | Game slug, view, Studio art style when applicable, source (`link`, `keyboard`, `button`, or `fallback`). |
| `game-style` | A change of art style within a view, including a reset or direct mix on the original view. | Game slug, view, style, source. |
| `donair-start` / `donair-finish` | Start or complete a Donair Drop shift, including a replay or practice order. | Game slug, mode and current view. No score, time, ingredients or challenge date. |
| `game-interaction` | First real control input on a play page, including game menu buttons. Toolbar and guide interactions do not count. | Game slug and current view when applicable. |
| `game-engaged` | A later control input after 30 visible seconds since first input. At most once per page. Paused time can count. | Game slug and current view when applicable. |
| `story-open` / `app-open` | Open a story from the homepage or select a planning app. | Story slug and source, or app slug. |
| `game-share` | A guide or curling share action opens native sharing, copies to the clipboard or displays a manual copy field. Dismissing native sharing records no event. | Game slug, source (`guide`, `play`, or `result`), method (`native`, `clipboard`, or `manual`), and mode for curling. A manual event counts the field being offered. No method confirms a recipient opened the link. |
| `curling-start` / `curling-finish` | First delivery and final measurement of a daily or practice draw or a two-player match. Each replay is a new round. | Mode (`daily`, `practice`, or `duo`). |

Sharing also works with analytics off. Shared daily links retain the ice date in UTC. Practice and two-player links open a fresh game in the selected mode. The share and curling events omit result text, scores, clipboard contents, recipients and player identifiers.

Game guides and play pages use the branded `art/share/<slug>.jpg` card for social previews. Poster file links on guides emit `poster-download` with game and format when measurement is enabled. This measures clicks, not completed downloads.

## Publisher and advertising settings

The hub publishes [/privacy/](https://funapps.ca/privacy/) and [/contact/](https://funapps.ca/contact/). The privacy text reflects the build’s analytics and advertising settings. Production builds and local builds with no Netlify context read the following optional public values. Netlify branch builds and deploy previews omit the integration.

* For **site verification only**, set `ADSENSE_PUBLISHER_ID` to the publisher ID assigned to this account and rebuild. This adds the AdSense verification meta tag to the homepage and writes the authorized seller line to the root `ads.txt`. No Google script is needed for this step.
* The optional manual placement is **only on the Avro Arrow article**. Before enabling it, obtain site approval, disable Auto ads in the AdSense account, publish the Google Privacy & messaging consent message for funapps.ca with the site's privacy URL, and configure its ad consent-mode purposes. Check which regions the message covers and configure any applicable US state messages in that account. The article requests its single manual unit only when Google's callback reports granted ad storage, ad user data and ad personalization. Unavailable, unconfigured or denied signals leave it hidden.
* Once the message and assigned unit are ready, set `ADSENSE_ARTICLE_SLOT` to the unit’s 10-digit slot and `ADSENSE_CMP` to `google-privacy-messaging`, then rebuild. Test grant, refusal, and reopening privacy choices against the real published account message. The Google library is loaded on that article to deliver the account's privacy message. Keep both settings unset for verification-only mode.

[Google site verification](https://support.google.com/adsense/answer/7584263) · [Google Privacy & messaging](https://developers.google.com/funding-choices/fc-api-docs) · [Game page ad placements](https://support.google.com/adsense/answer/2768340)

### The Harbour Bulletin release calendar

The nightly job in `.github/workflows/bulletin.yml` runs at 04:17 UTC. It checks the current date in Halifax and advances `articles/released-through.txt` only when a dated entry in `articles/schedule.json` is due. GitHub commits the one-line marker after a successful build. Netlify publishes from main. A delayed run catches up on all due editions without republishing the same day. Once the calendar is empty, runs leave the repository alone.

Add reviewed stories as JSON in `articles/queue/`. Match an existing game slug, choose a unique article slug, and give readers a factual account, source links, a question, its answer and a challenge they can play. Append each slug and its publication date to the calendar in order. The repository contains future copy, so keep private material out of it. Only released stories get public pages, links, RSS items and sitemap entries.

Check the release count on /admin/#bulletin. If the job misses an edition, check the workflow log for write access to main and run the workflow manually. If the marker has advanced but a deploy failed, retry that Netlify deploy. Run `python3 -m unittest test_bulletin` to test releases in temporary output folders without changing production. The initial series starts December 12, 2026 and ends February 8, 2027.

The selected games at /press/ have actual gameplay captures in `art/gameplay/`. Update the 1280 × 800 JPEGs after a visual overhaul. The build includes them and the corresponding posters as separate folders in the press kit. A third folder, `comparisons/`, contains the matched pairs from the gallery.

## Multiple views of the same game

The [comparison page](https://funapps.ca/views/) pairs gameplay captures taken at the same point in one round. Use the view buttons or press **V** to switch. The current address keeps the selected view and any daily challenge parameters. Opening that address starts a new round.

| Game | Alternate view | Rendering |
| --- | --- | --- |
| Rideau Lockmaster | [3D canal](https://funapps.ca/play/rideau-lockmaster/?view=3d) | Three.js with animated water and gates |
| Cabot Trail | [Overhead](https://funapps.ca/play/cabot-trail/?view=overhead) and [Driver](https://funapps.ca/play/cabot-trail/?view=driver) | Aerial and dashboard Canvas cameras |
| Donair Drop | [Diner](https://funapps.ca/play/donair-dash/?view=pixels), [Counter](https://funapps.ca/play/donair-dash/?view=counter) and [Stand](https://funapps.ca/play/donair-dash/?view=stand) | 16-bit diner, waterfront prep counter and harbour takeout window |
| Jellybean Row | [Miniature](https://funapps.ca/play/jellybean-row/?view=miniature) and [Hillside](https://funapps.ca/play/jellybean-row/?view=hillside) | Three.js streetscape and illustrated hillside |

The public player owns the controls. The game registers a renderer with `window.funappsViews?.register` and keeps one simulation running. Use a dynamic import for assets needed only in the second view. A rejected load restores the original view. Call `window.funappsViews.fallback()` on WebGL context loss. Keep the local Three.js version in sync with `scripts/three_shared.py`.

The registry in `scripts/views.py` supplies labels, links and preview dimensions. Update all matching JPEGs in `art/views/` together when the presentation changes. After a build, run `python3 tests/compare_views.py` with Python Playwright and Chromium installed. Set `CHROMIUM_PATH` to use an existing browser.

## Creative Studio

[Mix an Atlantic scene](https://funapps.ca/views/#studio) for Cabot Trail, Donair Drop or Jellybean Row. Use the camera buttons, phone menu or **V** to switch views. Open **Studio** to mix art, light and sky in any view. Close the controls to keep the mix, or use the reset arrow to bring back that view’s original artwork.

For example, [drive overhead at dusk](https://funapps.ca/play/cabot-trail/?view=overhead&style=paper&time=dusk&weather=stars), then press V for the view from the driver’s seat. Copy link shares the camera, look and supported challenge settings. A friend starts a fresh round. Save postcard on the gallery produces a PNG in the browser.

Each **game** owns its simulation, timers, input, scoring and saved records. A **view** maps world coordinates to the screen and touches back to the world. A **look** supplies the same art, lighting and sky choices to every camera. The renderer draws each setting using the scene’s geometry and materials.

### Reusing the renderer

1. For a game that uses the shared iframe player, add its slug and scene description to `STUDIO` in `scripts/views.py`. This enables the switcher, player controls and gallery even if the game has no other cameras. Use `GAMES` only for additional camera comparisons. Keep the model separate from drawing and register the switcher callback as described above.
2. Use `register(async (alternate, view, look) => { … })`. The third argument is a frozen mix on any camera or `null` for its native art. The optional `scene` in the registry names the postcard camera, which receives the default mix for native art. Older `?view=studio` links open that camera. Lazy-load assets before releasing the current view. Let failed imports reject so the switcher can recover. Use `window.funappsViews.viewQuery` for a camera and mix in share links.
3. Call `createStudio()` from `/arcade/studio.mjs` once per surface. Pass logical dimensions and the existing context to `stage.draw(ctx, width, height, look, (c, art) => { … })`. Draw into `c`, which may have a different backing resolution. Use `art.coast`, `art.landmark`, polygons, lines, rectangles and ovals with the shared inks. Cache stable layers and draw text and target cues afterwards at native resolution.
4. Export `preview(canvas, look)` to paint one representative frame at 640 × 360 with the same routines. The gallery imports this function without mounting games. There is no separate screenshot library for the combinations.
5. Extend `tests/studio.py` with the game's controls and a progress check. Rebuild and run that suite and `tests/compare_views.py`. Exercise transitions during play, pause, touch alignment, copying, reload, reduced motion and failed downloads.

### Extending a look

`MIXES` in `scripts/views.py` defines the choices and default order. Both the controls and URL parsing use it. Add a new palette and drawing treatment to `arcade/studio.mjs` and `arcade/coast.mjs`, then verify any local light and weather decisions against the new look. Existing games share those tools. Keep per-game exceptions small and never branch scoring or physics on a setting. A genuinely new camera still needs its own projection and hit testing.

The gallery and player render on-device. There is no image service, login or upload. The configured Umami events distinguish Studio art styles. Sky and light adjustments alone do not count as view changes.
