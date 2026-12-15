# twin-lanterns-spot-the-difference

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/izrael666/twin-lanterns-spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/izrael666/twin-lanterns-spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Twin Lanterns** — a spot the difference game across eight lantern-lit scenes:
a harbor at dawn, a tea house, a night market, a mountain shrine, a garden
pond, bakery street, a winter square, and a festival finale where every
lantern in town is lit at once. Sixty-one differences hide in the twins, from
a crab that grows a hat to a frog that gains a crown.

**Play it:** open `game/index.html` in desktop Chrome (or run `node serve.ts`
and open http://localhost:8080). No network, no build step, no image or audio
files — every picture is drawn with canvas paths and every sound is
synthesized with WebAudio.

## The game

- **Two near-identical pictures** side by side in wooden frames, with a
  lantern string between them. Click a difference in either picture and it
  rings itself in both, with a sparkle burst and a note naming the change
  ("the parasol turns teal").
- **A counter that never lies:** the footer always says how many differences
  are still hiding, with a pip for each one — checked off as you find them.
- **Eight scenes, rising difficulty:** six bold changes in the harbor, eleven
  sneaky ones at the festival. Scenes unlock as you finish them, and the
  scene map shows live thumbnails, stars and par times.
- **Scoring with stakes:** combos multiply your points, a wrong click costs
  five seconds and breaks the combo, and three lantern hints per scene pulse
  around a hiding difference. Stars reward fast, flawless, hint-free play.
- **A complete loop:** animated title screen with a living preview, scene
  map, pause, scene-complete report card, a confetti finale, and progress
  (stars, best scores, unlocks) saved between visits.
- **Sound throughout:** pentatonic plucks that rise with your combo, a wooden
  knock for mistakes, a paper shimmer for hints, and a slow lantern-festival
  arpeggio underneath — all synthesized, mutable with the Sound button or M.

## Controls

| Action | Mouse / key |
| --- | --- |
| Mark a difference | Click it in either picture |
| Keyboard aiming | Arrow keys move the ring, Tab switches picture, Enter marks |
| Hint | Hint button or H |
| Pause | Pause button, P or Esc |
| Sound on/off | Sound button or M |

## How the pictures work

Each scene is one list of placed elements (`game/src/scenes.js`) painted by
small vector painters (`game/src/paint.js`) — boats, pagodas, cats, stalls,
snowmen, thirty-odd kinds in all. The left picture paints the list as
written; the right picture merges each difference element's `alt` over it (a
recolour, a flip, a hidden gull, an extra stripe). The twins are therefore
near-identical by construction, and every difference sits exactly where its
element is. Animation (bobbing boats, swaying lanterns, fireflies, steam) is
a pure function of time, so screenshots from the `?shot=` scenes are honest,
deterministic renders of the real game.

## Run it

```sh
node serve.ts        # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # write the entry dossier
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
