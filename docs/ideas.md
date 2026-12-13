# The Room — physicalising my digital life

**Started:** 6 December 2026
**Status:** idea / notes

## Decisions so far

- **Desktop only.** No mobile version. This frees it up to be a full 3D room you move around with mouse and keyboard.
- **Notion data is a snapshot, not live.** Bar, plants, art supplies and Build Log are copied in at a fixed date and shown as "the room as it was on [date]". No live Notion connection, so nothing private leaks and nothing breaks if Notion changes.

## The core idea

Take the Fable-test "virtual room with an interactive desk" and grow it into a room you walk around, where each object opens one of my builds. Instead of a list of links, you find things by looking around a space. Like a 2000s personal homepage, but as a place rather than a page.

## Objects in the room → what they open

**Wall and furniture**

- **Bookshelf** – Echoes Among the Stars (a book you pull out), plus my Marvel and Titans Who's Who reference pages as slim guides.
- **Drinks cabinet / bar cart** – snapshot of my Cocktail Recipes and Drinks Inventory. Bottles on the shelf match what I owned on the snapshot date.
- **Window sill plants** – snapshot of my Plant database.
- **Window view** – Stockport/Manchester weather and time of day, with birds from UK specimen / GBIF data or my own sightings.
- **Arcade cabinet or game shelf** – the games: Wallhold, Undergrowth bug RPG, Chivereen map game, Rufus deck builder, Bunker Billionaire, Apollo computer game. Each a box on the shelf; unfinished ones as sealed "prototype" boxes.
- **Colour swatch wall or paint chart** – the Wada projects. Today's Wada Daily colour pair, link to the quiz.
- **Map pinned to the wall** – Disney parks plan (visited vs still to go) and the Garda trip.
- **Framed pictures** – art I own or want (the Rukiye Garip water paintings wish list).
- **Art supplies drawer** – snapshot of my Art Supplies Inventory, maybe sorted as the colour wheel idea.

**On the desk**

- **Notebook / ledger** – snapshot of the weekly Build Log, one page per week.
- **Desk calendar** – the weekly build check-in and what's next.
- **In-tray / sticky notes** – the idea backlog (Creative AI projects sheet).
- **Daily newspaper** – the daily Wada quiz as the "crossword".
- **Trophy shelf or pinboard** – finished builds, with the model used (Fable 5.2 / Opus 5.5).

## Snapshot idea: the room as a time capsule

- A dated plaque or calendar on the wall shows when the snapshot was taken.
- Take a new snapshot every so often (e.g. each season or each year) and keep the old ones. You could "visit" the room as it was in December 2026 vs later, seeing the bar, plants and builds change over time.
- Updating is a manual step: export from Notion, save as a data file in the repo, push.

## Old-web features, updated

- **Guestbook** – visitors leave a note (Netlify Function + Blobs).
- **Visitor counter** – a small odometer on the wall.
- **Webring door** – a door that leads to a friend's or colleague's room.
- **"Under construction"** – half-built objects for work in progress, covered by a dust sheet.
- **Room changes with real life** – lighting follows UK time of day; seasonal touches (snow on the window in December).

## Bringing it into the physical world

- **QR codes** on real things (bar cabinet, plant pots, sketchbook) that open the matching part of the room. Note: the room is desktop only, so these would need a simple phone page saying "open on a computer", or skip this idea.
- **E-ink frame on a shelf** – shows the daily Wada colours or this week's build.
- **Printed yearly "zine"** – the Build Log turned into a small printed book at the end of each year.
- **Postcards** – each finished build gets a printed card for a real pinboard.

## Practical notes / open questions

- Hosting: GitHub Pages for trying it out; Netlify only if it needs a guestbook/counter (watch the 20 deploys a month).
- What should phone visitors see? A plain "best on a computer" page, or nothing at all?
- Should it follow the Wada Colour System, or have its own look?
- Which Fable tests go in first, and should the room itself be a Fable 5.2 build or Opus 5.5?
