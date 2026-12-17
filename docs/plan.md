# Plan: from the studio to the walkable room

Written 7–13 Dec 2026 (Opus 5.5) from `docs/ideas.md`. Open questions in the notes are answered here with a default; Sam can overrule any of them.

## Defaults chosen
- **Phone visitors:** a plain "best on a computer" page with a still of the room and a list of what is in it, each with its link.
- **Look:** the room keeps its own warm look; the Wada colours appear on the paint-chip board and the newspaper.
- **Model:** the room is built on Opus 5.5.

## How it works
- **Baked shell, live props.** The furniture and walls are baked (path tracer, `tools/bake`, since round 14). Anything that comes from the snapshot (bottles, books, plants, game boxes, postcards, paint chips) is a prop drawn on top, lit by the baked light of the surface it stands on (`host` faces from `src/room.js`), with a soft contact shadow. A new snapshot never needs a new bake.
- **Four light layers** in the bake: lamps (floor lamp, pendant, three LED strips), sky through the window, low winter sun through the window, monitor. The page mixes them for UK time of day, the weather (Open-Meteo, no key) and the light switch by the door.
- **Walking:** drag to look, WASD or arrows to walk, click a thing to step up to it and open its panel, click the floor to walk there, Tab to go from thing to thing, M for a list of everything. Footprints in `BLOCKS` stop you walking through furniture.
- **Snapshot:** `data/snapshot-YYYY-MM-DD.json`, copied by hand from Notion; the plaque by the door names the date and lists other snapshots.

## Objects and what they open
| Where | Object | Opens |
|---|---|---|
| Back wall | Monitor | Studio OS (as before) |
| Back wall | Trophy shelves | The Fable-test builds, with the model used |
| Back wall | Idea board (cork, sticky notes) | The idea backlog (Creative AI Projects), a curated, non-private selection |
| Desk | Ledger | The Build Log, one page per week |
| Desk | Tent calendar | Today's date, the Friday build check-in, what's next |
| Desk | Newspaper | Today's Wada quiz: the ten colours and their cryptic clues, tap to reveal, link to the quiz (logic from Sam's own `game.mjs`) |
| Window sill | Plants | The Plant database: what is in flower or ready this month |
| Window | View and bird feeder | Time, weather, birds recorded near here (GBIF), put seed out |
| Left wall | Two empty frames | The Rukiye Garip wish list (frames kept for the paintings; her work is not copied) |
| Left wall | Bookcase | Echoes Among the Stars, the Who's Who guides, Rufus and the story ideas; a book slides out when picked |
| Left wall | Bar | Drinks Inventory as bottles; Cocktail Recipes as a menu, tried ones ticked |
| Right wall | Plan chest | Art Supplies Inventory: 80 paints on a colour wheel, nearest Wada colour |
| Right wall | Paint-chip board | Today's Wada colours and a combination for the day |
| Right wall | Map | Disney parks (visited vs still to go) and the Garda trip |
| Right wall | Games shelf, arcade | Wallhold, Undergrowth, Chivereen, Rufus, Bunker Billionaire, the Apollo computer (sealed prototype) |
| Front wall | Pinboard | A postcard for each shipped build |
| Front wall | Dust sheet | The next build, not ready to show |
| Front wall | Plaque | The snapshot date and older snapshots |
| Front wall | Door | Other rooms (webring) |
| Front wall | Guestbook, counter | Notes and visits (kept on this computer until a server is added) |

## Privacy rules for the snapshot
- Leave out family history, the house histories, anything about other people, prices and where things were bought.
- Link only to public pages (GitHub Pages, Netlify). Claude artifact and chat links are private: show the entry without a link.

## Answered by Sam (13 Dec 2026)
- Disney parks visited: Disneyland Paris and Walt Disney World (green pins).
- Game links: none of Wallhold, Undergrowth, Chivereen or Rufus is public yet. Wallhold and Rufus
  are private Claude artifacts; Undergrowth (the Bug RPG) and Chivereen (the DnD map) are only on
  Sam's PC. Their boxes stay without links until one is published. "More or less?" now links to
  its playable page.
