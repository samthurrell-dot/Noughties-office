# Rules for any model working in this repo

This repo is Sam's walkable room: a desktop 3D room where each object opens one of his builds. Usage and output limits will be hit mid-task. Work so that a cut-off never loses work.

## Read first
1. `STATUS.md` – what is in progress, what is done, what to do next.
2. `docs/ideas.md` – Sam's notes and decisions for the room.
3. `ROUNDS.md` – per round: the three weakest things and what changed.

## Checkpoint rules
- Commit **and push** after the first working version and after every improvement round. Small commits are fine.
- Commit message format: `<what changed> (round N)`.
- Before you stop for any reason, update `STATUS.md` and push.
- Never leave `main` broken. Half-done work goes on a branch called `wip/<topic>`; say so in `STATUS.md`.
- Keep the final reply to five lines or fewer.

## Decisions (from `docs/ideas.md`)
- Desktop only: a full 3D room you move around with mouse and keyboard.
- Notion data is a dated snapshot copied into the repo, never a live connection. Nothing private goes in.

## House rules
- UK English, plain words.
- Raw WebGL2, no CDN; everything the page needs lives in this repo.
- Large binary files (videos, bakes over about 20 MB) do not go in git. Note where they are instead.
- `TECHNIQUES.md` – what each engine does, why, key parameters, cost, mistakes fixed.
- `prompt.txt` – the prompt the original studio build was made from, and which model ran it.
- `tools/cdp.py` drives headless Edge for screenshots; `tools/receive.py` saves pictures posted from the page.
- `tools/bake/` makes the light (see TECHNIQUES.md). After changing `src/room.js`, bake again. Before merging, run `tools/checks/use.py` and `steps.py`.
