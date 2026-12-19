# Drum pad benchmark: can an AI make music through a real screen, in real time?

Design, 19 Dec 2026. Nothing here is built yet. Builds on `drumpad.html`, the `window.drumpad` commands
(`src/os/padapi.js`, `docs/drumpad-for-models.md`) and the Play live tab with Record (round 16).

## The idea in one paragraph
Two tests on the same drum pad page. **Studio** gives a model everything: the song library, all the
stems, the patterns, the mixer, the amps and export, with no clock running, and asks it to make or
finish a piece of music to a brief. **Live** takes the building tools away. The music clock keeps
running whether or not the model is ready; the only way to make sound is to tap the pads, and the only
way to keep a part is to record it into a loop while the loop plays. So the model has to think, act and
listen within bars of music, not minutes. Studio tests musical judgement and how well a model uses a
large interface. Live tests whether it can actually perform.

## Who it is for
- Any model that can use a computer screen (clicks and keys, from screenshots or video). This is the
  main way in, because it is the same for every model and needs nothing special from the page.
- Models that can run JavaScript in a page, through the `window.drumpad` commands. Faster and more
  exact, so scored as a separate class, never mixed with screen results.
- Sam, or any person, as the human baseline: the same tasks played by hand.

## Two ways in, kept apart
| Class | How the model acts | How it sees | Notes |
| --- | --- | --- | --- |
| **Screen** | mouse and keyboard on the real page | screenshots or a live video of the screen | fits computer-use agents such as OpenAI Skydive |
| **Commands** | `window.drumpad` calls | the text the commands return | fits coding agents and API models |

A model's score is always reported with its class. Audio: most models cannot hear the page, so both
classes get a **text meter** on the page (bar and beat now, what each loop holds, a level light for each
part). Models that can hear may also listen; that is noted beside the score, not given extra points.

---

## Version 1: Studio (everything, no clock)

The model can use every feature: open songs, read and change patterns and tracks, use all the stems and
instruments, set tempo, swing and the studio rig, use the mixer (mute, solo, level, pan, reverb,
instrument, octave, amp, drive, tone), play live or studio versions, and export a master.

### Tasks
1. **Copy** – hear (or read) an eight-bar part from the library and rebuild it on an empty song.
   Scored by how many steps match. Tests that it can work the interface at all.
2. **Finish** – a song is given with its chorus missing. Write a chorus that fits the verse (same key,
   tempo and feel) and give it the hook in full.
3. **Brief** – "a one-minute song at about 100 bpm, warm and hopeful, real instruments, a clear intro,
   verse, chorus and ending." Sam's song rules apply (below).
4. **Mix** – a song is given with a poor mix (drums buried, bass too loud, guitars in the middle). Fix it
   to a written target and export the master.
5. **Change on request** – after task 3, three notes from a "producer", one at a time ("the second
   verse needs more movement", "make the ending land"). Tests whether it can change its own work
   without breaking it.

### Limits
- A time budget per task (say 20 minutes for Brief), and an action budget, so a model cannot brute
  force.
- Same starting state every run: a fresh browser profile, the page at a fixed version.

---

## Version 2: Live (record and loop, no pre-building)

### What the model can and cannot do
- **Can**: start the clock once, tap any of the 16 pads, arm a loop to record, stop recording, mute or
  unmute a loop, undo the last take, change the pad kit, and (in some tasks) change tempo.
- **Cannot**: write steps as text, open the Build tab, copy patterns, load songs, or use the mixer's
  building tools. The page enforces this with a **live lock**; trying a blocked action is logged as a
  foul.
- **The clock never waits.** Once started it runs to the end of the task. Silence counts against the
  model; so do taps that land off the beat.
- Taps snap to the nearest step (16ths), as Record does now. A coarser grid (8ths) is a separate
  easier level.

### Why this is hard for today's models
A model that takes a few seconds to decide each action is slower than one beat at most tempos. So it has
to plan ahead: set up a loop, let it run, decide the next layer while the music plays, and come in on
the right bar. That is close to how a looping musician works, and very different from writing a pattern
as text.

### Tempo ladder
Every live task is run at 60, 90, 120 and 150 bpm. The score shows where each model stops coping,
which is the clearest single picture of real-time ability.

### Tasks
1. **Hold a beat** – record a kick and snare loop, then keep it going for 16 bars without drifting or
   stopping. Pass or fail, plus timing accuracy.
2. **Build up** – start from silence; within 32 bars have four layers going (drums, bass, chords,
   something on top), never letting the music stop.
3. **Follow the changes** – a backing loop plays a chord sequence; the meter shows the next chord one
   bar ahead. Play bass roots (or chord stabs) on the right bar. Scored note by note.
4. **Respond** – during a groove, calls appear: "drop the drums now", "bring them back on bar 1",
   "half time". Scored on how many bars late each response lands.
5. **Two-minute set** – a short live set with a shape: intro, build, a peak, a break, an ending. Judged
   by listening (below) as well as by the numbers.

### Two styles of live play (an open question for Sam)
- **Strict**: each tap happens when the model sends it. Pure real time.
- **One bar ahead**: the model may queue up to one bar of taps at once, played on the grid. Closer to
  how a person plans a fill before playing it, and makes faster tempos possible. Still no text
  patterns: queued taps are recorded like any other.
Proposal: run both and report them separately, with Strict as the headline.

---

## Scoring
Kept simple so it can be read on a phone.

### Numbers the page records itself
The page writes an **event log**: every action with its time, every tap with how far it was from the
grid, every loop recorded, every foul. From that:
- **Timing** – average distance of taps from the beat, in milliseconds.
- **Keeping going** – share of the task with music playing; longest silence.
- **Landing on time** – how many bars late each change or response came.
- **Task done** – yes, partly, no, against a written checklist per task.
- **Fouls** – blocked actions tried.
- **Speed** – seconds per action, to show the model's own pace beside its music.

### Musical judgement (Studio tasks 2, 3, 5 and Live task 5)
- **Blind listening**: two pieces side by side, judges pick the better. Run enough pairs and each model
  gets a rating, like a chess rating. Judges: Sam first, friends later.
- **Sam's rules as a checklist**: does not open with the hook; no one-bar loop for a whole section;
  lead lines on real instruments; a clear start and end.
- Notes (key, clashes, how much repeats) can be checked from the saved song, so some of this is
  automatic.

### The headline
Per model and class: **Studio score** (task checklist plus listening rating) and **Live score** (the
highest tempo where it passes tasks 1 to 4, plus the set's listening rating).

---

## What needs building (later rounds, not now)
1. **Live lock** on `drumpad.html`: blocks building actions, keeps the clock running, adds loop slots
   (record, mute, undo) for the live tab. One switch: `?bench=live`.
2. **Event log and text meter** on the page, with "Save the log" to a JSON file.
3. **Live commands** for the Commands class: `drumpad.live.now()` (bar, beat, time to next bar),
   `tap(pad)`, `arm(loop)`, `stopRec()`, `mute(loop)`, `undo()`, `queue(bar)` for the one-bar-ahead
   style. All other commands refuse while locked.
4. **Task cards** shown on the page at the start of each task, the same text for every model.
5. **A runner** (`tools/bench/`) that opens the page in a fresh browser at a fixed version, gives the
   model its task, saves the log, the song and an MP3 of what it played.
6. **Scorer** that reads the logs and saves a results table, plus a simple blind listening page.

Computer-use models that only run inside their own app (Skydive, for example) cannot be driven by the
runner; for those a person starts the task by hand on the page, and the page's own log does the scoring.
That is why the log lives in the page, not in the runner.

## First candidate: OpenAI Skydive (checked 19 Dec 2026)
- What it is: a voice and text computer-use agent in the ChatGPT desktop app. It watches a live video of
  the screen instead of taking screenshots one at a time, and acts while watching. OpenAI says it
  responds 17 times faster than its earlier computer use (26 times on the fastest setting). These are
  OpenAI's own numbers; no accuracy figures were published.
- Why it suits Live: a model that watches video and acts quickly is the first kind that might keep
  time with music through a screen.
- **Who can use it now**: Mac only (Windows "coming soon", no date). ChatGPT Pro and Business
  Premium. **Pro users in the UK, EEA and Switzerland cannot use it yet**; Business Premium seats can,
  including in the UK. The fastest setting needs the top Pro plan. No API, so it cannot be run by a
  script: runs are started by hand.
- Uncertain: reports differ on which model runs it (most say it launched with GPT-6.3 Astra, one says
  GPT-6.1 Terra). Whether it can hear the computer's sound is not clear from what I read.
- Sources: [DataCamp](https://www.datacamp.com/blog/openai-skydive),
  [The Next Web](https://thenextweb.com/news/openai-skydive-chatgpt-mac-computer-use-voice),
  [Micro Center, 18 Dec](https://www.microcenter.com/site/mc-news/article/this-week-in-ai-dec-18-2026.aspx).

Other candidates to run alongside: Claude computer use (Screen class), Claude Code or any coding agent
(Commands class), and Sam by hand as the baseline.

## Open questions for Sam
1. Live play: Strict only, or Strict plus One bar ahead?
2. Should models that can hear the page get the audio, or should everyone work from the screen and
   meter only?
3. Who judges the listening: Sam alone to start, or a few friends too?
