# funapps.ca

A little corner of the internet for casual games, curious detours, and feel-good fun. Built for funapps.ca with Canada in mind.

The Netlify hub publishes the arcade, local activities, player guides and a central sitemap. Games with portable web releases run under `/play/<slug>/`. When a game has a `legacy_url`, its guide keeps a link to the earlier host for browser saves. The hub build removes standalone deployment files and normalizes canonical and social URLs in the copy only. Other games retain their dedicated hosts.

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
- a redirect from `/games-sitemap.xml` and `/sitemap.php` to the central sitemap;
- an HTTPS `www.funapps.ca` redirect to the canonical apex domain.

The Netlify output does not include the optional multiplayer Node server or its UI. Those sources are retained for a separate Node deployment; Netlify static hosting cannot run its persistent rooms and Server-Sent Events server.

Add **funapps.ca** and **www.funapps.ca** as domains on this Netlify project before changing DNS. With external DNS, use the target Netlify recommends for the apex; if your DNS provider only supports an A record, the fallback is `@ A 75.2.60.5`. Use `www CNAME funapps-hub.netlify.app`. Keep existing game subdomains pointed at their own projects. In particular, do not point Donair or Clams at this hub.

Submit **https://funapps.ca/sitemap.xml** in the verified `funapps.ca` Google Search Console domain property once the domain serves this deployment. It contains the hub, game detail pages, the bundled games, Packet Trace, and the verified game subdomains listed in the catalogue. The foreign `netlify.app` game URLs remain working play links but are excluded from this domain's sitemap. A sitemap helps discovery; it does not guarantee indexing.

## Favicon

The gold game-controller mark is provided as `favicon.png` (96 × 96), `favicon.ico` (16–256 px), and `apple-touch-icon.png` (180 × 180). The homepage and inline activities share this tab icon. Each standalone game, its detail page, and Packet Trace use their own icon set. The former `/favicon.svg` URL redirects to the PNG. Keep these URLs stable for browser caches and Google Search; search-result icons update after Google recrawls the homepage and image.

## Add or edit a standalone game

Edit **`site.config.json`** and add a matching entry in **`guides/*.json`**. Include a `heading`, a practical `strategy` checked against the game rules, a playable `challenge` and two distinct companion slugs in `related`. Update `detail_updated_at` when a guide changes. Run `python3 -m unittest discover` and `python3 build.py`. The homepage starts with the nine pictured games in `OPENING_GAMES`, followed by featured entries and the rest of the catalogue. The collection filters use `COLLECTIONS` in `build.py`. All cards are present without JavaScript.

```json
{
  "slug": "your-game",
  "name": "Your Game",
  "url": "https://your-game.netlify.app/",
  "description": "A short, accurate description of what the player does.",
  "category": "Quick challenges",
  "icon": "🎮",
  "color": "#d9e2c5",
  "controls": ["Describe a confirmed way to play."]
}
```

Use a unique lowercase slug and an HTTPS play URL. `controls` is optional. Set `published: false` to retain an entry in configuration while hiding it from the site. After a game has a working custom domain under `funapps.ca`, set `include_play_url_in_sitemap: true` to include its launch URL too. Only the apex and its subdomains are eligible; third-party hostnames are deliberately excluded. Update the game's `url` when moving it to a custom domain so the directory always uses the intended address.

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

Most independently deployed games are maintained as complete static releases in `standalone-games/<slug>/web/`. These releases were synchronized with their published Netlify files for the favicon update; earlier root-level source and audit files remain available for reference. Edit the maintained `web/` release, or rebuild it from the relevant source when intentionally changing a game. `published-baseline.json` records the hashes of the original downloaded production files.

Build deployment ZIPs with `python scripts/build_standalone.py`; upload the matching ZIP to the existing project. The packager preserves the release's existing metadata, redirects and game files. These games remain Netlify Drop projects, so a hub Git push does not deploy their code. Games marked `release_layout: project` keep their buildable source in `standalone-games/<slug>/project/`. The packager includes their tracked source and Netlify build configuration. Games marked `original-static` retain their original uploaded assets. The bundled games publish through the hub under `/play/<slug>/`.

### Game icons

Every standalone game and Packet Trace keep four files in `game-icons/<slug>/`: `source.png` (256 px), `favicon.png` (96 px), `favicon.ico` (16, 32, 48 and 64 px), and `apple-touch-icon.png` (180 px). The artwork uses recognizable game-specific subjects and contains no text. `game-icons/designs.json` records the illustration brief for each game.

The nine inline activities use 96 px card images from `activity-icons/<activity-id>.png`. Add a matching file when registering another inline activity. The hub emits card art under `/icons/`. Static releases use `scripts/game_favicons.py`. For a standalone framework project, copy the generated favicon formats into its public assets and update its page head and any install icon. The regional rebuild script also reapplies them after regenerating framework bundles. Icon URLs are relative to each release, so they work at a `/play/` path, a Netlify address or a future custom subdomain. Existing game-specific SVG files remain available for old bookmarks, while page declarations prefer the new PNG/ICO files.

Regenerate the sizes from the committed source images with `python scripts/render_game_icons.py` (Pillow is needed only for this artwork step; production builds still use Python's standard library). Keep the filenames stable. Google selects one favicon per hostname, so games under the same `funapps.ca` hostname retain the hub icon in Google Search even though browser tabs can show their own game icons.

See [the current production inventory and audit](docs/FUNAPPS-AUDIT-2026-11-26.md), [the November 2026 domain setup guide](docs/FUNAPPS-AUDIT-2026-11-23.md) and [DNS mapping](docs/funapps-dns.csv). The hub keeps working Netlify launch URLs while new domains await setup. Once DNS and HTTPS are ready, `python scripts/activate_domains.py --apply` verifies each game identity, changes ready links and rebuilds the sitemap; commit and push afterward.

## Lifestyle apps and analytics

The hub builds the four apps under `/apps/` from `lifestyle/`. Outdoor plans include permanent Halifax and Langley guides. The gift shortlist stores selections in the visitor’s browser. Gift prices are dated editorial checks in Canadian dollars. Update the item and verification date together when checking a shop again.

Game Night requests Canadian prices for the titles in `lifestyle/store-games.json` through the Netlify function `game-prices`. The response is cached at the edge for 30 minutes. The app can use its committed snapshot for up to 24 hours if the store is unavailable. After that, it labels suggestions as unpriced. Both the store request and the four apps work without private API keys. Run `netlify dev` to exercise the function locally or serve `dist/` to check the static fallback.

Umami is optional. With `UMAMI_SCRIPT_URL` and `UMAMI_WEBSITE_ID` unset, the build leaves out the tracker and sends no Umami events. The site's public tracking snippet supplies both settings if the publisher chooses to enable it. Configured pages respect Do Not Track. Standalone Netlify projects keep their own deployment settings.

With Umami enabled, page views, activity opens and saves, and outbound deal clicks supplement these game events:

| Event | When it fires | Event fields |
| --- | --- | --- |
| `game-launch` | A visitor follows a Play link on the hub or a guide. | Game slug and button location (`hero`, `arcade`, `guide`, or `related`). |
| `game-share` | A guide or curling share action opens native sharing, copies to the clipboard or displays a manual copy field. Dismissing native sharing records no event. | Game slug, source (`guide`, `play`, or `result`), method (`native`, `clipboard`, or `manual`), and mode for curling. A manual event counts the field being offered. No method confirms a recipient opened the link. |
| `curling-start` / `curling-finish` | First delivery and final measurement of a daily or practice draw or a two-player match. Each replay is a new round. | Mode (`daily`, `practice`, or `duo`). |

Sharing also works with analytics off. Shared daily links retain the ice date in UTC. Practice and two-player links open a fresh game in the selected mode. The share and curling events omit result text, scores, clipboard contents, recipients and player identifiers.

Game guides publish Open Graph and Twitter Card previews. The build uses a game's 1200 × 630 `og.jpg` or `og.png` in its `web/` or `project/public/` directory when available, and its 256 × 256 source icon for a square card otherwise. The direct curling page and its guide use the same preview of the sheet.

## Publisher and advertising settings

The hub publishes [/privacy/](https://funapps.ca/privacy/) and [/contact/](https://funapps.ca/contact/). The privacy text reflects the build’s analytics and advertising settings. Production builds and local builds with no Netlify context read the following optional public values. Netlify branch builds and deploy previews omit the integration.

* For **site verification only**, set `ADSENSE_PUBLISHER_ID` to the publisher ID assigned to this account and rebuild. This adds the AdSense verification meta tag to the homepage and writes the authorized seller line to the root `ads.txt`. No Google script is needed for this step.
* The optional manual placement is **only on the Avro Arrow article**. Before enabling it, obtain site approval, disable Auto ads in the AdSense account, publish the Google Privacy & messaging consent message for funapps.ca with the site's privacy URL, and configure its ad consent-mode purposes. Check which regions the message covers and configure any applicable US state messages in that account. The article requests its single manual unit only when Google's callback reports granted ad storage, ad user data and ad personalization. Unavailable, unconfigured or denied signals leave it hidden.
* Once the message and assigned unit are ready, set `ADSENSE_ARTICLE_SLOT` to the unit’s 10-digit slot and `ADSENSE_CMP` to `google-privacy-messaging`, then rebuild. Test grant, refusal, and reopening privacy choices against the real published account message. The Google library is loaded on that article to deliver the account's privacy message. Keep both settings unset for verification-only mode.

[Google site verification](https://support.google.com/adsense/answer/7584263) · [Google Privacy & messaging](https://developers.google.com/funding-choices/fc-api-docs) · [Game page ad placements](https://support.google.com/adsense/answer/2768340)
