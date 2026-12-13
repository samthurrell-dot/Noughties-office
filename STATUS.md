# Status

Last updated: 13 Dec 2026

## Done
- [x] Copied build 05 ("The studio") from Fable-test as it was on its `main` branch (v1 + round 1): a studio at dusk with baked light, work on the shelves, and Studio OS on the monitor. Links to the other builds now point at the Fable-test site; the print above the desk is `share/tree-print.jpg`.
- [x] Sam's notes copied to `docs/ideas.md`.

## In progress
- **`wip/room` branch:** the first step towards the walkable room: `src/room.js` rewritten as four walls of objects (bookcase, bar, plan chest and paint chips, map, games shelf, arcade cabinet, pinboard, dust sheet, plaque, door and light switch, guestbook and counter, idea board, sill for plants), with named surfaces (`host`) for snapshot props and four light layers (lamps, sky, sun, monitor). The rest of the code does not use it yet, so that branch does not run. Plan: `docs/plan.md`.

## Next
- Geometry: a `lathe` part kind, record `host` faces, walk-blocking footprints.
- Bake: four layers in the worker and the page; re-bake.
- Walking camera, inspect views, props from a dated snapshot, panels per object.
- Window: time of day, weather, the bird feeder.
