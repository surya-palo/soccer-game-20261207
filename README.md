# Striker Showdown — Harbor Cup Final

[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/surya-palo/soccer-game-20261207/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/surya-palo/soccer-game-20261207/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A complete, original 2D soccer game for the make.fun **best-soccer-game-20261207-1600**
bounty ($100, 50 paid places). No libraries, no network requests, no copied art or
names — every pixel, sound and line is ours.

## The game

**Azure Strikers vs Crimson Rovers**, a 2-minute Harbor Cup final on a striped pitch
with marked boxes, two goals with nets, a roaring crowd and a scoreboard clock.

- **Play it:** `node serve.ts`, then open http://localhost:8080 in desktop Chrome.
- **Move:** WASD / arrow keys. **Shoot:** hold SPACE to charge, release to strike —
  the ball rises and dips. **Pass:** X picks the most open team-mate in your aim.
  **Sprint:** SHIFT, but it drains stamina. **Mouse:** aim, click to shoot at the pointer.
  **TAB** switches player, **M** mutes, **R** rematches at full time.
- **Depth:** team-mate support runs and far-side winger bursts, opponent pressing and
  tackles, a goalkeeper who tracks the ball, steps out and dives at hard shots, stamina
  that punishes endless sprinting, kickoffs after every goal, and a full-time result.
- **Feel:** shots rise with a shrinking shadow, the screen shakes on a goal, the crowd
  jumps and cheers, and every sound (kick, whistle, cheer) is synthesized live with
  WebAudio — no audio files.

## Structure

| File | Job |
| --- | --- |
| `game/index.html` | Page shell: canvas + status line |
| `game/src/config.js` | Every tuning number (pitch, physics, stamina, AI) |
| `game/src/main.js` | Game loop, input wiring, shooting and passing |
| `game/src/match.js` | Match state: teams, kickoff, score, clock, full time |
| `game/src/physics.js` | Ball and player movement, bounces, goals, tackles |
| `game/src/ai.js` | Team-mate runs, opponent pressing, goalkeeper dives |
| `game/src/render.js` | Pitch, crowd, players, ball, scoreboard, screens |
| `game/src/audio.js` | Synthesized WebAudio sounds |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | Kit library, unchanged |

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` is deterministic: two runs write byte-identical output.
