# Cabot Trail — Postcard Cruise

The 55-second arcade drive starts with **Drive!**, steering or a touch on the road. Catch a gold postcard at each of Ingonish, Neils Harbour, Pleasant Bay and Chéticamp to fill the album. Each catch is worth 100 points. A clean finish pays 400 more, reduced by 100 per bump to a minimum of zero. The first three cards appear in the middle, on the left and on the right, followed by a rock. A perfect run is 27 catches and 3,100 points.

- Tap a steering button or press A/D or ←/→ to shift one track. Hold to move across both tracks. If you press both directions, the latest press takes priority. Drag the car or tap a spot on the road for faster steering. Tap a postcard directly to line up with it. Hold S, ↓ or Brake to slow down.
- P, Escape or Space toggles pause outside buttons. Blur and hidden tabs also pause. Reduced motion freezes the opening preview.
- The scorecard shows the longest streak and offers Copy score. The device stores the best cruise locally. Drive again resets the album, clock and score.
- The three tracks are all within the broad right-hand side of a fictional highway. Pickups and the car use the same projection on each bend.
- **Scenic tour** opens the longer four-lookoff adventure described below.

Choose **Chase** to follow the car, **Overhead** to see the map or **Driver** to sit behind the wheel. V cycles through the cameras. Open Studio on any camera to choose a print, a time of day and weather. Look for the lighthouse beam after dark and stars reflected off the coast in Overhead. Try [a snowy night from above](https://funapps.ca/play/cabot-trail/?view=overhead&style=paper&time=night&weather=snow).

Switch cameras or change the look while driving or paused to keep the same steering, braking, postcard positions, time and score. Copy score links to the selected camera and look.

### Quick-play validation

Run `npm test` to exercise both modes. The tests include a perfect arcade run at 15, 30, 60 and 120 fps, quick taps, held crossings, overlapping controls, reversals, drag steering and pickup alignment, finish scoring, pause, resume and a clean reset. Run `npm run build` to syntax-check all eight scripts.

For a browser check, start with Drive!, let the opening postcard come to the car, tap left, then tap right twice. Stay right to avoid the first rock. Pause and resume mid-drive. Try the brake and drag controls, finish the drive and check that Drive again clears the album.

---

# Cabot Trail — The Scenic Route

A complete scenic-driving game built with native JavaScript ES modules and a custom Canvas 2D pseudo-3D road renderer. There are no dependencies, CDNs, images, audio permissions, accounts, or WebGL requirements. All scenery is drawn locally.

## Play

The red car cruises automatically. Steer through the highlands, slow below the displayed speed of **35**, and move right at each of four lookoffs to take a postcard. Reach the end of the tour before daylight expires; all four postcards earn the best result, but missing a stop does not prevent finishing.

- **A/D or left/right**: steer. Make small adjustments.
- **S or down**: hold to brake.
- **W or up**: hold to accelerate above cruising speed (optional).
- **Space / camera button**: photograph a lookoff when ready.
- **P / Escape / Pause**: pause/resume.
- Large pointer controls work with mouse, touch, and pen. Cruise removes the need to hold an accelerator on touch screens; input is released on pointer cancel, blur, and hidden tabs.

Comfort is lost on rough shoulders and restored gradually during gentle road driving, with a larger restoration at photo stops. Running out of comfort or daylight offers a fresh retry from the last photograph. Collected photos are preserved. A recovered tour is marked in the results. Only the best score is saved in localStorage; unavailable storage is handled safely.

## Build / test

`web/` is the complete static deployment directory. Serve it at any path with an ordinary HTTP server; all assets use relative URLs. The expected public path is `https://funapps.ca/play/cabot-trail/`.

```sh
npm test
npm run build
python3 -m http.server 8080 --directory web
```

`npm run build` validates syntax; there is no bundling step. `engine.test.js` tests the full four-photo completion path using ordinary discrete steering/brake inputs, automatic cruise, braking, photo eligibility, duplicate photo prevention, pause, win/loss, checkpoint recovery, bounded frame time, and 30/60 fps consistency.

## Browser QA walkthrough

1. Open `web/` through a server. Intro and dashboard are stationary until Start.
2. Start. The car accelerates automatically to a comfortable cruise; use A/D or arrows to keep it on the road. Check the large pointer controls as well.
3. First lookoff is Ingonish. When the sign appears, slow down near it and gently move right. The camera button changes to **Take the postcard** below displayed speed 35 and while positioned on the right.
4. Take the photo. Daylight stops, a postcard is added to the album, and a photo panel appears. Continue resumes just past the pullout.
5. Repeat at Neils Harbour, Pleasant Bay, and Chéticamp; finish the drive for the album/comfort/score result.
6. Pause, then Resume. Change tabs or blur the window while holding a steering key: the game pauses and input clears. Verify P/Escape resumes a paused game.
7. Drive off-road until comfort empties; retry from last photo stop and verify photos are retained. Start a fresh tour to clear progress.
8. At narrow widths, the journal moves under the road and touch buttons remain usable. Instructions remain in Field notes.

## Geographic inspiration

This is a compressed fictional tour, with invented road geometry, speeds, driving time, and pullout locations. It is not a navigation guide, accurate road model, or road-safety trainer. The selected place names are real Cabot Trail destinations, and the game explicitly labels this distinction.

Primary references checked 23 November 2026:

- Tourism Nova Scotia, [Explore the Cabot Trail](https://novascotia.com/get-inspired/top-25/explore-the-cabot-trail/) — coastal and highland scenery; Ingonish, Neils Harbour, Pleasant Bay and Chéticamp.
- Parks Canada, [Getting here — Cape Breton Highlands National Park](https://parks.canada.ca/pn-np/ns/cbreton/visit/directions) — Cabot Trail setting and the park's western/eastern entrances.

The game includes links to those references. No schedules, weather, travel advisories, trail availability, or other live-data claims are embedded.
