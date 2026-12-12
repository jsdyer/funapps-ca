# Donair Drop

The game published at [funapps.ca/play/donair-dash/](https://funapps.ca/play/donair-dash/) lives in `web/index.html`. The hub build wraps it in the arcade navigation. Earlier Donair Dash files outside `web/` belong to the previous standalone project and are kept for reference.

## Halifax daily shift

Move the tray with the arrow keys, A and D, mouse or touch. Number keys 1–5 select a lane directly. The ticket and the gold ring identify the next ingredient. An accessible status message announces the lane and ingredient. P pauses the shift, as does leaving the window.

Every order starts with pita and shaved beef. Follow the ticket for diced white onion and diced tomato, then finish with white sauce. A wrong catch breaks the streak and leaves the stack intact. On the clock it also costs two seconds. Correct catches earn 10 points plus the streak, up to 20 extra points. Each completed order earns another 75. Practice gives the player one slower, untimed order without affecting personal bests.

The date in Halifax seeds the lane sequence and the order of the diced toppings. Missing an ingredient brings it back on the next available drop. The recipe queue adapts to the player’s catches. Landing times stay in order across resizes. Copy challenge includes the score and an ISO date link such as `?day=2026-12-12` so a friend can replay that date. The link carries the date and optionally the pixel view. The site stores no public scores.

Preferences and the timed high score use the local keys `donairDashLessMotion`, `donairDashSound` and `donairDashBest`. Sound starts off. With no saved motion preference, the game follows the device setting.

## Pixel view

Open [the late-night counter](https://funapps.ca/play/donair-dash/?view=pixels) or switch graphics during a shift. The shared view control loads `web/pixel-shop.mjs` and `web/pixel-shop.css` on demand. The module draws the same order, tray and falling ingredients on a low-resolution canvas. The game loop, lane sequence, hit tests, timing, preferences and records stay in `web/index.html`.

## Checks

Run `node --test tests/*.test.mjs` from this directory for the game and legacy rule tests. The current game is covered by `tests/drop.test.mjs`. The tests include complete simulated shifts at 30, 60 and 120 updates per second, two Halifax midnight boundaries and a first-ticket practice run.

The catalogue cover is the classic title screen's `#poster` canvas, exported with `toDataURL('image/webp', .93)`. The player, cover and tab icon use the same folded pita drawn by `drawDonair`.
