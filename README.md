# volcano-bush-pilot

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/pershey/volcano-bush-pilot/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/pershey/volcano-bush-pilot/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Kalderra Airlift is a bush-flying game on a volcanic island. Mount Varn is erupting, and its ash plume
widens every minute. You fly relief sorties in six small aircraft: thread ring gates down a river gorge,
drop crates, orbit a survey mast, pick up evacuees from a gravel strip, sample the ash itself, and then
land before the ash closes the strip you are heading for.

The one rule: **the ash spreads every minute; fly the sortie and land before your strip closes.**

- 12 sorties, each a chain of stages of different goal kinds (9 kinds)
- 5 weather fronts to fly any sortie under (gusts, crosswind, downdraughts, a better rate of pay): 60 flights
- 6 aircraft with their own handling, 24 refits to buy between sorties
- 16 failures that change how the aircraft flies (less power, a wing that pulls, half the brakes)
- 5 decisions that the sortie puts to you in the air, with their cost in fuel, time and pay
- 6 airstrips that close one by one as the plume grows through 5 stages
- throttle discipline and turn discipline that multiply the pay; 30 medals; 60 radio lines
- a chase view, a cockpit view, a flyby view and a quarter view, eight lit instruments, an island map, and a debrief
  that reads every landing and crash back as what happened
- approach slope lights that turn red or white with your real glide angle, a flight path marker that
  shows where the wheels will meet the strip, and the glide path read out on the AHEAD tag
- sound made from the flight itself (engine, propeller, wind, stall horn, wheels, touchdown, height
  calls on short final), synthesised in the browser with no audio files
- keyboard, or a gamepad with analogue sticks and triggers
- a sky that wears the weather front you fly under (five skies of cloud, rain and blown dust), the sun's
  shadow under the aircraft, and smoke, tyre smoke, dust and wingtip trails that come from the flight

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080/index.html
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/game, out/screenshots, out/dossier.json
```

Node 22.18 or later, and a desktop browser. Nothing is installed and nothing is fetched at run time.

## Controls

| Keys | Action |
| --- | --- |
| W / S | pitch (S raises the nose) |
| A / D | roll |
| Q / E | rudder |
| Shift / Ctrl | throttle up / down |
| F / G | flaps down / up |
| B | wheel brakes |
| Space | drop a crate |
| 1 / 2 | take a decision |
| C | chase view / cockpit view / flyby view / quarter view |
| T | hand the aircraft to the autopilot, or take it back |
| M | sound on / off |
| P, R, Esc | pause, retry, back to the hangar |

A standard gamepad flies it too: left stick pitch and roll, right stick (or LB / RB) rudder, RT / LT
throttle, d-pad down / up flaps, B brakes, A drop, X / Y decide, Back view, Start pause. On the screens
the d-pad is the arrows, A is Enter and B is Escape. The control strip names whichever is in your hands.

## How it is laid out

- `game/index.html` loads `game/src/main.js`, which imports one file for each thing a flight game has
  to be, in this order, and then assembles the game:
  - `game/src/1-complete-flight-game/`: chase, cockpit and flyby view, recognisable terrain, the lit
    instrument panel, runway, approach slope lights and target rings, altitude, speed and heading on the
    HUD, the flight path marker
  - `game/src/2-fun-and-depth/`: throttle discipline, turn discipline, missions with different goals,
    fuel planning, damage that changes handling, the sortie's decisions, the ash plume clock
  - `game/src/3-feel-and-polish/`: the flight model, controls that answer at every speed, a camera that
    never fights the pilot, landings and crashes read back as what happened, sound that comes from the
    flight, gamepad sticks that fly it smoothly
  - `game/src/4-look-and-originality/`: terrain and sky in one style, an aircraft that looks built,
    instruments that are flown rather than drawn, weather and damage you can see
- `game/src/content/`: one file per sortie, goal kind, decision, aircraft, refit, failure, airstrip,
  place, plume stage, medal and radio line. Every count the game prints is the length of one of these lists.
- `game/src/game/`: the assembly: world, flight session, autopilot, HUD panels, screens, progress,
  screenshot scenes and the scripted playthrough.
- `docs/architecture.md` and `docs/content-format.md` describe the shared `run` object and the content formats.
- `main.ts` hands the entry in; `vendor/makefun-game.ts` is the kit's file, unchanged.

## Tools

```sh
node tools/capture.mjs       # takes the screenshots in shots.json from the running game (headless Chrome)
node tools/playthrough.mjs   # plays title, hangar, briefing, flight and debrief with the autopilot
node tools/verify.mjs        # byte-identical hand-in, screenshot and size caps, import references
node tools/sheet.mjs         # the judge's contact sheet of the screenshots, for looking at locally
node tools/outline.mjs       # the source outline in the order the dossier lists it
```

The screenshots are real renders of the game. Each `?shot=` scene (see `game/src/game/shots/shotScenes.js`)
puts the simulation into a real state, lets the autopilot fly it, and the picture is taken from the page.

## Third-party code

- `game/vendor/three.module.min.js`: three.js 0.160.0 (MIT), the minified module build, unmodified, from
  `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js`. 670,681 bytes,
  sha256 `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6`. Its license notice is in the file's first lines.

Everything else under `game/` was written for this entry. The island, its place names, the aircraft
and their makers are invented.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0xhfwpmz&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
