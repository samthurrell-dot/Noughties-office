# Status

Last updated: 13 Dec 2026

## Done
- [x] Copied build 05 ("The studio") from Fable-test (`main` here is that copy and runs).
- [x] Sam's notes in `docs/ideas.md`; the plan in `docs/plan.md`.
- [x] **Round 2, merged into `main`**: the walkable room. Four walls of things (`src/room.js`), five
  baked light layers, props from the snapshot (`src/props.js`), walking (`src/walk.js`), a panel for
  each thing (`src/panels.js`), the lava lamp with colours (`src/lava.js`), sky and weather for the
  hour (`src/sky.js`), the window feeder (`src/feeder.js`), a phone page (`phone.html`).
  Checked in the browser: every wall, the panels, the lava colours, the feeder, and the full
  16-sample bake by day (13:00) and at night (21:30).
- [x] Rebake with the sky stored 8× stronger (13 Dec, 16 samples, 9½ minutes with the PC to itself).
  Checked by day with the lamps off and at night. A `?bake=` page now skips the phone redirect,
  which had sent two headless bakes to `phone.html`.

## In progress
- Nothing half-done. `wip/room` is merged into `main`.

## Next
- Drum pad (rounds 3-4): longer patterns or a song mode; export a groove as a WAV; light the desk
  machine's pads in time.
- Loading takes about 30 s on this PC (five 2048² light PNGs, the props canvas): look at smaller or
  combined images, or show the room before every layer is in.
- Frame every close view at a few window sizes; check Tab tour and M list end to end.
- Snow/rain/night stills; tune the daylight exposure against the bake.
- A new still for `share/og.jpg` and the phone page.
- Map pins: Paris and Orlando visited (done). Wallhold, Undergrowth, Chivereen and Rufus have no
  public page yet (see docs/plan.md); add a link to the snapshot when one is published.
