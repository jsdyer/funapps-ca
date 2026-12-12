# Playable browser releases

Harbour Donair, Harbour Candlepin, Last Spot, Parking Scramble and Pepperoni Rain run locally on FunApps. Their editable code lives under each game's `project/src`. This compiler uses the original game components and simulation code, plus the existing static launcher for Pepperoni Rain. It excludes the old hosting, routing and authentication scaffolding.

## Rebuild after editing a game

From `standalone-games/portable`, use a recent Node.js LTS release and run

```sh
npm ci
npm run build
```

Commit all five generated `web/` releases and the generated `portable/shared/` directory together. The latter contains self-hosted Latin fonts, license notices and shared JS. The larger JS file is compressed in source control. Its filename changes with its contents.

The regular hub build needs only Python. The publisher in `scripts/portable_games.py` expands the runtime into `/play/shared/` and copies the original production artwork to the correct game directories. Serve the built site, as a single game's `web/` alone lacks those assets.

## Check the games

Install Python Playwright and Chromium, then run `python3 test_browser.py` in this directory. Set the `CHROMIUM` environment variable to use a local browser binary. The test builds a temporary site without touching the hub output. It checks real game actions at two small phone sizes and one desktop size, including reduced motion on the smallest display. Off-site requests, browser errors and missing assets fail the test.
