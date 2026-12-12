# Donair Drop

The game published at [funapps.ca/play/donair-dash/](https://funapps.ca/play/donair-dash/) lives in `web/index.html`. The hub build wraps this single-file game in the arcade navigation. Earlier Donair Dash files outside `web/` belong to the previous standalone project and are kept for reference.

Slide the tray with arrow keys, A and D, a mouse or touch. Every order starts with pita and shaved beef. Follow the ticket for diced white onion and diced tomato, then finish with white sauce. Lettuce, mozzarella, banana peppers, tzatziki and pineapple always cost two seconds. They reset the streak and leave the player's current stack intact. A correct catch earns 10 points plus the streak (up to 20 extra points). Every five-part order earns another 75. Press P or Escape to take a break. The game pauses when the window loses focus.

The best score and reduced-motion choice use the existing `donairDashBest` and `donairDashLessMotion` keys. Run `node --test tests/*.test.mjs` from this directory for the game and legacy rule tests. The current game is covered by `tests/drop.test.mjs`.

The catalogue cover is the title screen's `#poster` canvas, exported with `toDataURL('image/webp', .93)`. The player, cover and tab icon use the same folded pita drawn by `drawDonair`.
