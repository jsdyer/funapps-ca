# Newfoundland Ferry

## Boarding Rush

Send twelve vehicles from North Sydney to Port aux Basques. A symbol above the waiting car, pickup or camper shows which bay needs it. Tap the matching button or use 1, 2 and 3 from left to right. Four vehicles fit in each bay. The incoming queue is shuffled for each run.

- Morning gives you 60 seconds and highlights the matching button. The first vehicle always has a triangle.
- Sunset gives you 36 seconds without the highlight.
- Midnight gives you 24 seconds. The buttons rotate after the fourth and eighth vehicles. Keys follow the button positions.
- No timer allows unlimited practice on any sailing. Practice leaves saved best scores untouched.

The first match earns 100 points and each consecutive match earns 20 more up to 200. Every clean run earns 2,100. Wrong answers reset the streak and leave the vehicle available. If the bar runs out, the driver misses the boat and a replacement arrives. The ship sails as soon as all twelve are aboard. Each timed sailing saves its own best on this device.

P or Escape pauses and resumes boarding and the crossing. Space starts or pauses when the game area has focus. Switching tabs pauses the game. All controls support keyboard focus. Sound starts off and uses Web Audio for the boarding cues and horn. Reduced motion disables the moving waves, birds, vehicle and ferry animations.

The original five deck-packing puzzles remain available at `?mode=puzzles`. They load separately. The scenes in `src/Harbour.tsx` use original vector artwork. Both modes run locally without external runtime requests.

### Quick-play verification

Run `npm test` to check all three clocks, scoring, wrong choices, misses, lane capacity, the midnight sign changes, pause/resume, practice and deck puzzles. Run `npm run build` for TypeScript checks and browser assets. The hub applies favicon links when it copies the release.

In a browser, tap **Start boarding**, try one incorrect lane, and check that the same vehicle still waits. Load all twelve, pause the three-second crossing and resume it. Try replay, compare saved scores after reloading, and verify that Deck puzzles returns to quick play. On Midnight, confirm the buttons rotate twice.

## Optional deck-packing puzzles

A five-crossing deck-packing puzzle built with **React 19, TypeScript, Vite and native SVG**. It runs entirely in the browser; React and all game assets are bundled in `web/`. No external font, image, CDN, API or WebGL dependency is needed.

## Play

Pick a waiting vehicle and then select a deck lane. Each vehicle has a length in deck squares and a separate load weight. Load everyone within the lane capacities, then balance the total **Port** and **Starboard** weights within the displayed departure tolerance. Centre load does not affect the side difference. Later manifests require exact balance; wide lorries require the centre lane.

Select a loaded vehicle to return it to the queue. Other vehicles automatically close the gap. Undo reverses the latest change, and Harbour tip searches for a completion from the current deck. If an arrangement cannot be completed, it explains that a vehicle must be moved. Every manifest has a verified solution. There is no timer, money penalty or unwinnable locked state.

Once the deck is ready, **Sound the horn & sail** starts a 4.5-second decorative crossing. **Skip to arrival** completes it immediately. Arrival awards one to three stars and offers the next manifest or replay. All five crossings are selectable from the top row. The final crossing shows a deckmaster message once all five have been completed.

### Controls and accessibility

- Mouse/touch: choose vehicle, choose lane; select an aboard vehicle to unload it.
- Keyboard: Tab and Enter/Space work for every action, including SVG vehicles. When the page background is focused, `1`, `2`, `3` load the selected vehicle and `U` undoes.
- No dragging, held controls or time-critical input.
- Status messages are announced through a polite live region; selection uses `aria-pressed`; lane controls describe the selected vehicle.
- Reduced-motion users get a static crossing scene. Best stars are saved locally, with unavailable/malformed storage handled safely.

## Development

Requires Node 22.12+ (verified on Node 24.22.3).

```sh
npm ci
npm test
npm run build
```

`npm run dev` starts Vite. `npm run build` type-checks the app and regenerates `web/` with relative asset URLs. The repository's hub build copies `web/` to `/play/newfoundland-ferry/`.

`src/engine.ts` contains pure puzzle rules and the recursive hint solver. `src/Classic.tsx` contains the puzzle UI and SVG artwork. `src/style.css` includes responsive layouts and reduced-motion styling.

## QA walkthrough

1. First crossing: load **Red hatchback → Port**, **Blue coupe → Port**, **Bakery van → Centre**, **Garden van → Centre**, **Weekend camper → Starboard**. Port and Starboard both weigh 2; all five are aboard. Sail, skip to arrival, and verify three stars plus the next-crossing button.
2. Before finishing, select an aboard vehicle and confirm it returns to the queue; Undo restores it. Try a vehicle in a full lane and verify the explanatory message without losing the vehicle.
3. Open Freight night: select Wide grocery lorry and try Port. It must refuse with a centre-lane explanation. Load it in Centre.
4. Use Harbour tip repeatedly, loading the selected vehicle into the suggested lane. It should reach a valid full deck on every manifest. More than one hint earns one star, and no existing higher medal should be overwritten.
5. Final manifest solution in queue order: **Wide grocery lorry → Centre**, **Fish delivery → Port**, **Building supplies → Starboard**, **Family camper → Centre**, **Bakery van → Port**, **Mail van → Starboard**, **Cream hatchback → Port**, **Rose coupe → Centre**, **Sea-blue hatchback → Starboard**. Each side weighs 6; all capacities are exactly filled.
6. At phone width, verify queue cards form two columns, three lane buttons remain usable, SVG vehicles can be tapped, and balance/dispatch appear below the deck. Use Tab through controls at desktop width.
7. Reload after earning a medal to verify saved progress. Clear/block local storage and verify the game remains playable.

Tests cover every manifest's solvability, progressively constrained hint solutions, lane capacity, wide vehicle restrictions, incomplete/invalid decks, exact balance, and scoring.

## Regional inspiration and sources

The real Marine Atlantic route connects **North Sydney, Nova Scotia, and Port aux Basques, Newfoundland and Labrador**. The vessel, miniature deck, loads, crossing duration and rules in this game are fictional. They are not a real ferry loading or operating model, and the game does not present live schedules.

- [Marine Atlantic — Sailing Routes](https://www.marineatlantic.ca/sailing-information/sailing-routes)
- [Vite — Building for Production](https://vite.dev/guide/build.html) (relative `base: './'` for portable bundles)

Regional source checked on 2026-11-23. All artwork is original SVG/CSS.
