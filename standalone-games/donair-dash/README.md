# Donair Drop

[Play the Halifax arcade game](https://funapps.ca/play/donair-dash/). The FunApps build wraps `web/index.html` in the shared arcade bar. Earlier Donair Dash files outside `web/` belong to the previous standalone project.

## Read the ticket

Catch pita, shaved beef, diced white onion and tomato in the order shown, then finish with sweet white sauce. Each falling ingredient has a name and a symbol.

- A gold check marks the next ingredient. A status message announces its lane and name.
- A blue clock marks a real ingredient due later. It can turn gold on the way down. Catching one early is harmless.
- A red cross marks lettuce, cheese, banana peppers, pineapple or tzatziki. Catching one breaks the streak and leaves the donair intact.

Move with the arrow keys, A and D, a mouse or touch. Tap an arrow to move one lane, hold to repeat, or use 1–5 to select a lane. P pauses the shift. Leaving the window pauses it too.

## Shifts

- **Daily** gives you 60 seconds. Red crosses cost two seconds. Correct catches earn 10 points plus the streak, up to 20 extra points. Each completed order earns another 75.
- [**Sprint**](https://funapps.ca/play/donair-dash/?mode=sprint&view=counter) times three orders. Align the tray early to accelerate the line. Each red cross adds two seconds to the finish time.
- [**Last Call**](https://funapps.ca/play/donair-dash/?mode=last-call&view=pixels) starts with three lives. A missed gold check or a caught red cross costs one life. The drops speed up over time.
- **Practice** gives you one slower, untimed order. Afterwards you can start your selected shift.

The Halifax date seeds the lanes and the order of the diced toppings. The queue adapts to catches. Missing an ingredient brings it back. Copy challenge shares the result and a replay link with the date, shift, view and Studio look. The site stores no public scores.

Daily points, Sprint tenths of a second and Last Call points use separate browser records (`donairDashBest`, `donairSprintTenths` and `donairLastCallBest`). Sound starts off. Motion follows the device setting unless the player changes it. Both preferences stay local.

## Four views, one round

Press V or use the arcade bar to switch in mid-shift. Classic draws the harbour in the main page. [Diner](https://funapps.ca/play/donair-dash/?view=pixels) loads `web/pixel-shop.mjs` and its stylesheet. [Counter](https://funapps.ca/play/donair-dash/?view=counter) loads `web/counter.mjs`, which projects the same five lanes onto a waterfront prep table and maps touches back to the tray. [Stand](https://funapps.ca/play/donair-dash/?view=stand) looks out over Halifax Harbour from the takeout window. All four share the ticket, timing, score and input state. Studio applies one art, light and sky selection across views.

## Checks

Run `node --test tests/*.test.mjs` here for current and legacy rules. The current suite in `tests/drop.test.mjs` covers shifts across frame rates, Halifax dates, all four modes, catch penalties and sharing. Run `tests/compare_views.py` from the hub after building to check browser controls, view switching and fallback.
