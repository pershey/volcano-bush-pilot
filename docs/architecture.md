# Kalderra Airlift: how the game is put together

One rule runs the whole game: **the ash spreads every minute; fly the sortie and land before your strip
closes.** Everything below exists to make that rule a flight game with decisions in it.

## Load order (what a reader of the source sees first)

`game/index.html` loads `game/src/main.js`. `main.js` imports, in this order, one file per phrase of what
a flight game has to be, and then the assembly:

1. `1-complete-flight-game/`: `chaseAndCockpitView` (chase, cockpit, flyby and quarter),
   `recognisableTerrain`, `litInstrumentPanel`, `runwayAndTargetRings` (with the approach slope lights
   and the glide path reading), `altitudeSpeedHeadingHud`, `flightPathMarker`
2. `2-fun-and-depth/`: `throttleDiscipline`, `turnDiscipline`, `12MissionsWith9DifferentGoals`,
   `fuelPlanning`, `16DamageFailuresOn10PartsChangeHandling`, `5SortieDecisionsWithACost`,
   `ashPlumeClockCloses6Airstrips`, `5WeatherFrontsMake60Flights`. The numbers in these names are
   the sizes of the content lists they run (`content/sorties`, `goals`, `failures`, `decisions`,
   `airfields`, `fronts`) and of `AIRFRAME_PARTS`; `tools/verify.mjs` fails if a name and its list
   disagree
3. `3-feel-and-polish/`: `controlsAnswerAtEverySpeed`, `cameraNeverFightsThePilot`,
   `landingsReadAsWhatHappened`, `crashesReadAsWhatHappened`, `soundComesFromTheFlight`,
   `gamepadSticksFlyItSmoothly`, `flightModel`

Sound and the gamepad only read. `soundComesFromTheFlight` turns the flight state and the run's events
into numbers for each voice, and `game/sound/flightSynth.js` plays them with the browser's own audio
nodes (no audio files; the context is created on the first real key or pointer press, and M mutes it).
`gamepadSticksFlyItSmoothly` shapes a standard pad's sticks and triggers, `game/flight/pilotInput.js`
merges them with the keys, and `game/screens/padOnScreens.js` lets the pad work the screens. Neither
changes the simulation: the autopilot's flights are the same with or without them.
4. `4-look-and-originality/`: `terrainAndSkyInOneStyle`, `aircraftThatLooksBuilt`,
   `instrumentsFlownNotDrawn`, `weatherAndDamageYouCanSee` (the rules the three drawing files below follow)
5. `game/assembleGame.js`, which imports everything else (content, world, HUD panels, screens).

What is drawn over the island only reads as well. `game/world/weatherSky.js` builds the clouds, the rain
and the blown dust from the `sky` block of the front being flown and drifts them down the front's wind.
`game/world/sunShadows.js` makes the sortie's sun cast the aircraft's shadow on the ground and on
itself, in a small shadow box that follows the aircraft along the sun's ray. `game/world/flightEffects.js`
draws what the flight leaves behind from the run's state and events: smoke from a damaged engine, tyre
smoke at touchdown, dust on a rough strip, wingtip trails under load, ash streaming past inside the
plume. `game/world/cockpitInterior.js` builds what the pilot sees from the seat in the cockpit view: the
windscreen frame, the glareshield, the painted nose, a stick that moves with pitch and roll and a throttle
knob that moves with the throttle; it is shown in the cockpit view only. None of the four writes to the run.

The flight HUD (`game/hud/` and `styles/hud.css`) keeps the middle of the picture for the aircraft and the
runway: the rule is a headline over the sky, speed, heading and altitude sit in three plates under it, and
the panels are two narrow columns in the top corners with the map and the instrument row along the bottom.

**Rule for the files in folders 1 to 4:** they import the vendored `../../vendor/three.module.min.js` or
nothing at all, never another file of ours. Whatever they need (the palette, the ground sampler, the
content lists) is passed in as an argument. They export plain functions and plain objects.

Code style everywhere: ES modules, English, two-space indent, single quotes, semicolons, a three to five
line header comment saying what the file is for, a one-line `/** ... */` above each export. No `eval`, no
`new Function`, no network, no external fonts or images. Units: metres, seconds, x east, z south, y up;
heading 0 = north (-z), 90 = east (+x). The HUD speaks knots, feet, feet per minute, litres.

## The run (one sortie being flown)

`game/flight/sortieRunner.js` owns a `run` object and steps it. Every system reads and writes this object:

```
run = {
  sortie, aircraft,            // content objects
  spec,                        // aircraft.specs after refits
  flight,                      // flightModel.createFlight(...): pos, vel, quat, throttle, flaps, fuelL, cargoKg,
                               //   onGround, crashed, stalled, mods, read { kt, trueKt, groundKt, altFt, aglFt,
                               //   vsFpm, headingDeg, pitchDeg, rollDeg, aoaDeg, slipDeg, g, turnRateDps,
                               //   stallMarginKt, rpm, surface, runwayId }
  stick,                       // { pitch, roll, yaw, throttle, brake, gain, buffet }
  pilot,                       // what the player or the autopilot asks for this frame: { pitch, roll, yaw,
                               //   throttle, throttleSet, brake, drop (true on the frame the drop key goes down),
                               //   choose (0 or 1 on the frame a decision key goes down, else null) }
  env: { wind /* THREE.Vector3, m/s, rewritten every fixed step by the front */, groundAt(x, z) },
  weather,                     // weather front: { id, name, payMul, state, read { frontId, frontName, payMul,
                               //   fromDeg, kt, steadyKt, gustKt, gustPeakKt, gustLevel, gustPeriodSec, sinkFpm,
                               //   runwayHeadingDeg, headwindKt, crosswindKt, crossFrom, line } }
  world,                       // see below
  clock,                       // ash plume clock: { stage, elapsedSec, footprint { x, z, radiusM }, ceilingM }
  ash: { inside, edgeDistM /* + outside, - inside */, density, exposureSec },
  fuel,                        // fuelPlanning.planFuel(...) result, refreshed every frame
  damage,                      // damage state (16DamageFailuresOn10PartsChangeHandling)
  throttle, turn,              // throttleDiscipline and turnDiscipline states
  mission, desk,               // the mission's stages and the decision desk
  record,                      // flight record: the stats listed under Medals in content-format.md
  radio,                       // radio operator state: radio.log = [{ speaker, text, atSec }]
  cargoKg, payKr, payNotes,    // payKr starts at sortie.payKr; decisions and results change it; payNotes = [text]
  timeSec,                     // seconds since the sortie started
  events,                      // this frame's events: [{ type, ...data }]
  landing, crash,              // set once: landingsReadAsWhatHappened / crashesReadAsWhatHappened results
  over, overReason,            // null, or 'complete' / 'failed' with a sentence
  tools,                       // helpers so content needs no imports (below)
}
```

`run.world = { fields, fieldById(id), placeById(id), pointOf(id), crater: { x, z, rimM }, groundAt(x, z),
palette }`. `fields` are the airfield content objects plus `elevationM`. `pointOf(id)` takes a place id or
an airfield id and returns `{ id, name, x, z, groundM, isField }`. `groundAt` returns `{ heightM, biome,
water, surface?, runwayId? }`.

`run.tools = { distanceM(point), bearingDeg(point), etaSec(point), closesInSec(fieldId), formatClock(sec),
fuelToReachL(point), runwayRelative(field, x, z), push(type, data) }`. `closesInSec` is the seconds until
the ash footprint reaches that strip (0 when it is already closed). `push` appends to `run.events`.

Event types pushed on `run.events`: the flight model's `stall`, `liftoff`, `touchdown`, `bounce`, `crash`,
and the radio keys of content-format.md (`stage-start`, `gate-cleared`, `gate-missed`, `crate-on-target`,
`crate-wide`, `pickup-loaded`, `plume-edge`, `plume-inside`, `strip-closing-soon`, `strip-closed`,
`fuel-bingo`, `fuel-reserve`, `fuel-out`, `damage-taken`, `stall-warning`, `overspeed`, `decision-offered`,
`decision-taken`, `final-approach`, `go-around`, `touchdown-smooth`, `touchdown-firm`, `touchdown-hard`,
`sortie-complete`, `sortie-failed`).

## Goals, missions and decisions

`content/goals/<kind>.js` (nine files, one per goal kind of content-format.md, plus `index.js` exporting
`GOALS` and `goalByKind`). Each imports nothing and exports:

```
{ id, name, verb, summary,
  begin(stage, run) -> state,                 // state.done / state.failed ('reason') are read by the mission
  step(state, stage, run, dt),                // pushes events with run.tools.push
  targets(state, stage, run) -> [{ kind, x, y, z, radiusM, headingDeg, label, status, ...hints }],
  checklist(state, stage, run) -> [{ text, done }],
  progress(state, stage) -> 'short text' }
```

Target `kind` is one of `ring` (a hoop to fly through), `zone` (a drop circle on the ground), `runway`
(land here: `fieldId`, `stop: true`, optional `waitSec`), `orbit` (`radiusM`, `altM`), `plume` (hold a band
inside the ash edge: `minAltM`, `maxAltM`), `pass` (fly low along a line), `point` (arrive above a height).
`status` is `next`, `later` or `done`. The first target with status `next` is what the HUD's AHEAD tag,
the map and the autopilot use. Hints the autopilot reads: `maxKt`, `maxAglM`, `altM`, `fieldId`.

`2-fun-and-depth/12MissionsWith9DifferentGoals.js` runs a sortie's stages in order with a registry passed in:
`startMissionWithDifferentGoals(sortie, goalsByKind, run, fromStage = 0)`, `stepMission(mission, run, dt)`,
`missionTargets(mission, run)`, `missionChecklist(mission, run)` (every stage: `{ title, goalName, status,
lines }`), `missionLandingField(mission)` (the id of the strip the sortie now ends on),
`skipToStage(mission, index, run)`. `mission.stageIndex`, `mission.done`, `mission.failed`.

`content/decisions/<kind>.js` (five files plus `index.js` exporting `DECISIONS` and `decisionByKind`):

```
{ id, title, question,
  offerWhen(run, params) -> boolean,
  options(run, params) -> [{ label, consequence }, { label, consequence }],   // consequence text is computed
  take(run, params, index),                    // changes the run: fuel, clock, cargo, pay, the landing strip
  autoPick(run, params) -> 0 | 1 }
```

`2-fun-and-depth/5SortieDecisionsWithACost.js`: `openSortieDecisions(sortie, decisionsByKind)`,
`watchDecisions(desk, run, dt)`, `takeDecision(desk, run, index)`; `desk.open` is `null` or `{ kind, title,
question, options, secondsLeft }`, `desk.taken = [{ kind, label, atSec }]`. Keys 1 and 2 choose.

## Screens and the game facade

`game/assembleGame.js` builds a `game` object and hands it to every screen:

```
game = {
  content: { SORTIES, AIRCRAFT, REFITS, FAILURES, PLUME_STAGES, MEDALS, RADIO_LINES, AIRFIELDS, PLACES,
             GOALS, DECISIONS },
  counts,                      // [{ n, label }] counted from the lists above, never typed in
  progress,                    // progress/saveSlots.js state
  rule, win, lose,             // the one-line rule and the win and lose conditions, as strings
  actions: { openTitle(), openHangar(), openBriefing(sortieId), fly(sortieId, options), retry(), flyNext() },
  lastRun,                     // the run that just ended (for the debrief)
}
```

A screen module exports `show<Name>Screen(root, game, params)` and returns `{ close() }`. It fills `root`
(an empty `<div>` over the 3D canvas) with its own elements and removes them on `close()`. The 3D scene
keeps drawing behind every screen, so screens leave the middle of the picture open where it helps.

## Styles

`game/styles/palette.css` defines the variables every panel uses: `--ink` (#f4ead2), `--dim` (#b9ad92),
`--amber` (#ffc247), `--green` (#8fe3a0), `--red` (#ff5a48), `--teal` (#6fd6d0), `--panel` (rgba(22, 26,
28, 0.78)), `--panel-solid` (#161a1c), `--line` (rgba(244, 234, 210, 0.22)), `--font-ui`, `--font-num`.
`game/styles/panels.css` defines the shared classes: `.panel`, `.panel-title` (amber, spaced capitals),
`.label` (small dim capitals), `.value`, `.big` (the large numerals), `.unit`, `.good`, `.warn`, `.bad`,
`.key` (a key cap). Screens add their own sheet (`styles/screens.css`) and use the same variables.
The game is drawn for a 1280 x 800 window and must stay readable when that picture is shrunk to 768 x 480:
labels 14 to 16 px, key numbers 28 to 40 px, tile numbers 56 px and up.
