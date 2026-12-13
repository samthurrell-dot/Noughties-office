# Status

Last updated: 13 Dec 2026

## Done
- [x] Copied build 05 ("The studio") from Fable-test (`main` here is that copy and runs).
- [x] Sam's notes in `docs/ideas.md`; the plan in `docs/plan.md`.
- [x] **`wip/room` branch** (round 2): the walkable room. Four walls of things (`src/room.js`), five
  baked light layers, props from the snapshot (`src/props.js`), walking (`src/walk.js`), a panel for
  each thing (`src/panels.js`), the lava lamp with colours (`src/lava.js`), sky and weather for the
  hour (`src/sky.js`), the window feeder (`src/feeder.js`), a phone page (`phone.html`).
  Checked in the browser with flat light: every wall, the panels, the lava colours, the feeder.

## In progress
- The full light bake (16 samples) runs in headless Edge (see TECHNIQUES.md); the PNGs in `bake/`
  are an old 1-sample test until it lands. When it does: look at the room by day, at dusk and at
  night, then merge `wip/room` into `main` and push.

## Next
- Frame every close view at a few window sizes; check Tab tour and M list end to end.
- Snow/rain/night stills; tune the daylight exposure against the bake.
- A new still for `share/og.jpg` and the phone page.
- Map pins: Paris and Orlando visited (done). Wallhold, Undergrowth, Chivereen and Rufus have no
  public page yet (see docs/plan.md); add a link to the snapshot when one is published.
