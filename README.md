# TIDELOCK GP — the tide redraws the shortcut every lap, so last lap's fast line is this lap's trap (9,999 seeded circuits, 8-kart grids, 5 comeback items, 3 laps, 2 tide states, 24 item boxes)

![bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/yuzzally/tidelock-gp-kart/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/yuzzally/tidelock-gp-kart/reward.svg)

A complete, original coastal kart racer built for the
[make.fun best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Referral code: `fsk7668w`.

## The idea

One sunset island circuit, one sandbar shortcut across the lagoon bay, and a
tide that flips every lap. At **low tide** the sandbar is packed, fast and
open. At **high tide** the same chord is flooded, and the shortcut becomes a
slow trap while rivals sail past on the bay route. Reading the tide pill,
the minimap and the shortcut signs, and choosing your line lap by lap, is
the race.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no external assets.

- **W A S D / arrow keys** — drive
- **SHIFT / SPACE** — drift; hold through the corner and release for a
  mini-turbo (yellow charge) or a super turbo (blue charge)
- **E / click** — use the item in your slot
- **Mouse hold** — also drives, steering toward the pointer
- **P** pause, **R** restart, **M** mute, **ENTER** start

## What is in the race

- **8 karts on a staggered grid** — you start fifth against seven named,
  colour-coded AI rivals who follow racing lines, drift corners, use items
  and rubber-band gently so the pack stays a race.
- **3 laps** with a lap counter, position (1/8 to 8/8), race timer, best
  lap, minimap, speedometer and drift-charge meter.
- **24 item boxes** on the circuit and **5 original comeback items**,
  weighted by position so the leader draws defence and the tail draws
  speed: Sunpepper Boost, Tide Bubble shield, Coconut Roller hazard,
  Seagull Swoop homing strike, and the Starfruit Triple boost.
- **Hits spin a kart exactly once** — a Tide Bubble eats one hit, and a
  kart already spinning cannot be re-spun.
- **2 tide states** flipping every lap, with the flooded shortcut visibly
  under animated water and splashing any kart that risks it.
- **9,999 seeded circuits** — add `?seed=1` to `?seed=9999` to the address:
  decoration placement, item-box shuffle, AI skill and name order, kerb
  colours and the starting tide phase all change with the seed. Same seed,
  same circuit.
- Synthesised WebAudio engine, countdown, pickups, boosts, hits and finish
  jingle. Everything is drawn in code on a 2D canvas.

## Source layout

`game/src/` is split into clearly named modules: `config.js` (constants and
circuit points), `random.js` (seeded variants), `track.js` (centreline,
surfaces, tide), `karts.js` (grid and racer state), `drive.js` (physics,
drift, collisions), `ai.js` (rival drivers), `items.js` (boxes, items,
hits), `render.js` (island, karts, arch, particles), `hud.js` (lap counter,
minimap, item slot, results), `audio.js`, `input.js` and `main.js` (race
orchestration). `main.ts` hands the game and screenshots in with the
make.fun dossier builder in `vendor/makefun-game.ts`.
