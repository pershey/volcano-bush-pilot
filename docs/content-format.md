# Kalderra Airlift: content file formats

Every piece of content is one ES module under `game/src/content/<category>/`, with a two or three line
header comment and a single `export default { ... }`. Content files import nothing. Each category has an
`index.js` that imports every file and exports the list (see `airfields/index.js` for the pattern); the
numbers on the title screen are the lengths of those lists, so every file must be imported there.

House rules for all content:

- English, plain ASCII, single quotes, two-space indent, trailing commas, a semicolon after the object.
- Every name is original to Kalderra. No real aircraft, manufacturer, airline, airport, person, film or
  game names. Generic aviation words (bingo fuel, go-around, final, flare, pitot, magneto) are fine.
- The setting: Kalderra is a volcanic island. Mount Varn is erupting; its ash plume spreads every minute
  and closes airstrips from the crater outward. The player flies relief sorties (mail, medicine,
  evacuation, survey) for the Kalderra Airlift and must land before the ash closes the strip.
- Tone: dry, practical, a little wry. People on the radio are tired professionals.
- Text shown on the HUD must be short: titles under 32 characters, radio lines under 110.

## Geography (ids to use; x east, z south, metres)

Airfields (`content/airfields/`): `sallow-field` (main base, asphalt 900 m, runway 30, lit, far south-east),
`ostrel-grass` (grass 540 m, south coast village), `hask-strip` (gravel 480 m, on the ridge shoulder,
north-east), `tarn-shore` (sand 450 m, lakeside, west), `brine-point` (gravel 420 m, cliff top by the
lighthouse, north-east cape), `cinder-flats` (basalt 640 m, on the lava plain nearest the crater, west).
Ash closes them roughly in this order: cinder-flats, tarn-shore, hask-strip, ostrel-grass, brine-point,
sallow-field.

Places (`content/places/`): `mount-varn`, `port-sallow`, `ostrel`, `hask`, `brine-point-light`,
`greywater-bridge`, `greywater-gorge`, `tarn-lake`, `the-cinder-flats`, `hask-ridge`,
`saddle-relay-mast`, `kelder-farms`, `wreck-sands`. Read the files for what each is.

Plume stages (`content/plume/`), by order: `first-breath` (1), `grey-curtain` (2), `black-anvil` (3),
`ember-fall` (4), `long-dark` (5).

Aircraft (`content/aircraft/`): `tolvar-packmule` (starter), `kessa-sprite` (light scout),
`orrin-longhaul` (long-range twin), `hask-bulkhead` (heavy freighter), `varn-cinderjack` (armoured ash
sampler), `sallow-gull` (fast courier).

## Sorties (`content/sorties/NN-id.js`) - sample: `01-first-light-mail.js`

Keys: `id`, `order` (1..12), `title`, `brief` (one or two sentences), `aircraft` (an aircraft id),
`origin` (an airfield id), `start` (`'runway'` or `'airborne'`), `timeOfDay` (`'dawn'`, `'day'`, `'dusk'`),
`wind` (`fromDeg`, `kt` 0..22), `plume` (`stage` id, `clockStartMin` 0..3), `fuelL`, `cargo`
(`name`, `kg`), `payKr`, `stages` (2 to 4), `decisions` (1 or 2), `debrief` (`win`, `lose`).

A sortie should take four to seven minutes at about 100 kt (3 km a minute). Later sorties use later plume
stages, less spare fuel and harder strips. Each sortie mixes at least two different goal kinds and ends
with a stage that puts the aircraft on the ground (`precision-landing`, `medevac-pickup` followed by a
landing, or `dead-stick`).

Stage goal kinds and their parameters (every stage also has `title`):

| goal | parameters |
| --- | --- |
| `ring-gates` | `gates`: 2 to 5 of `{ at: place or airfield id, altM: 120..900, radiusM: 40..60 }`, flown in order |
| `airdrop` | `zone: { at: place or airfield id, radiusM: 70..140 }`, `crates` 1..4, `maxAglM` 90..160, `maxKt` 85..110 |
| `precision-landing` | `airfield`, `maxSinkFpm` 300..600 |
| `medevac-pickup` | `airfield`, `patients` 1..4, `loadSeconds` 8..16 (land, stop, wait, then take off) |
| `plume-sample` | `seconds` 8..20 inside the plume edge, `minAltM`, `maxAltM` (a 300..500 m band between 500 and 1400) |
| `survey-orbit` | `around: place id`, `radiusM` 500..900, `toleranceM` 150..250, `altM`, `seconds` 25..50 |
| `low-pass` | `over: place or airfield id`, `maxAglM` 30..60, `lengthM` 400..800 |
| `ferry-climb` | `to: place or airfield id`, `minAltM` 600..1300 (arrive over the point above that height) |
| `dead-stick` | `airfield` (the engine is shut down when the stage starts; glide in) |

Decision kinds (`decisions: [{ kind, ...params }]`):

| kind | when it is offered | parameters |
| --- | --- | --- |
| `land-or-go-around` | on final to the landing strip | none |
| `press-or-divert` | when the ash is close to shutting the landing strip | `alternate`: airfield id |
| `jettison-or-carry` | when the engine is hurt or the aircraft is climbing heavy | none |
| `sample-deeper-or-leave` | during a `plume-sample` stage | none |
| `refuel-or-turnaround` | stopped on the ground during a `medevac-pickup` | none |

## Aircraft (`content/aircraft/id.js`) - sample: `tolvar-packmule.js`

`specs` ranges: `emptyKg` 520..2100, `payloadKg` 160..1200, `maxFuelL` 90..520, `wingAreaM2` 12..34,
`spanM` 8.5..18, `lengthM` 6.5..13, `powerKw` 110..560 (total), `stallKt` 38..62, `cruiseKt` 90..160,
`vneKt` 140..230, `rollRateDps` 35..95, `pitchRateDps` 22..42, `yawRateDps` 16..30, `burnLphCruise`
38..150, `gearStrengthFpm` 520..900. `build`: `wing` (`'high'`, `'low'`, `'parasol'`), `struts`
(boolean), `gear` (`'taildragger'`, `'tricycle'`), `engines` (1 or 2), `propBlades` (2 or 3), `tail`
(`'conventional'`, `'twin'`, `'t-tail'`), `registration` (`'KA-'` plus three letters), `colors` (`body`,
`trim`, `wing`, `cowl` as `#rrggbb`). `unlockSortie` 1..10, `quirks`: two short lines.

## Failures (`content/failures/id.js`) - sample: `ash-choked-intake.js`

`part`: one of `engine`, `left-wing`, `right-wing`, `elevator`, `rudder`, `gear`, `pitot`, `windscreen`,
`fuel-tank`, `flaps`. `damage` 0.15..0.6. `annunciator`: at most 12 capital letters.

`trigger.kind` and its parameter: `ash-exposure` (`seconds` 8..40), `overspeed` (`kt` over the aircraft's
vne: 0..25, `seconds` 2..8), `over-g` (`g` 3.2..4.5), `hard-landing` (`fpm` 500..900), `overboost`
(`seconds` 15..40 at full throttle), `fuel-starve` (`belowL` 8..20, `bankDeg` 35..55), `rough-field`
(`kt` 35..60 rolling off a runway), `crater-heat` (`withinM` 600..1200 of the crater, `seconds` 4..12).

`effect` keys (use one to three): `powerMul` 0.4..0.9, `liftMul` 0.8..0.95, `dragAdd` 0.005..0.03,
`rollBias` -0.3..0.3, `pitchAuthMul` 0.5..0.85, `rollAuthMul` 0.5..0.85, `yawAuthMul` 0.4..0.85,
`asiErrorKt` -30..30, `visibility` 0.3..0.7, `fuelLeakLph` 20..90, `brakeMul` 0.3..0.7, `flapsJam`
(true), `vibration` 0.1..0.6.

## Refits (`content/refits/id.js`) - sample: `cyclone-ash-filter.js`

`slot`: `engine`, `airframe`, `tanks`, `avionics`, `gear`, `cargo`. `costKr` 80..900, `unlockSortie`
1..11. `modify` keys (one to three): `powerMul` 0.95..1.2, `emptyKgAdd` -40..60, `maxFuelLAdd` 20..120,
`dragMul` 0.92..1.06, `liftMul` 1.0..1.08, `stallKtAdd` -5..3, `rollRateMul` 1.0..1.25, `pitchRateMul`
1.0..1.2, `brakeMul` 1.0..1.6, `ashResist` 0.2..0.6, `gearStrengthMul` 1.0..1.4, `payloadKgAdd` 40..200,
`burnMul` 0.85..1.0, `pitotHeat` (true), `radarAltimeter` (true), `rangeRing` (true).

## Plume stages (`content/plume/id.js`) - sample: `grey-curtain.js`

`order` 1..5, `radiusKm` 1.4..4.6 rising with order, `growthKmPerMin` 0.3..1.0 rising, `ceilingM`
1800..3600, `ashDensity` 0.2..1.0 rising, `driftDeg` 100..140, `driftKmPerMin` 0.05..0.25,
`visibilityKm` 14 falling to 4, `skyTint` (`#rrggbb`, from pale straw at stage 1 to dark umber at 5).

## Weather fronts (`content/fronts/id.js`) - sample: `cinder-squall.js`

`order` 1.., `name`, `summary` (one sentence), `windKtAdd` 0..10 and `windKtMul` 1..1.3 (the steady wind is
the sortie's `kt` times the multiplier plus the add, at most 45 kt), `veerDeg` -90..90 (turns the sortie's
wind; optional `fromDeg` replaces its direction first), `gustKt` 0..14 on top of the steady wind,
`gustPeriodSec` 6..20 (one sharp peak per period, from the clock, never random), `downdraftMs` 0..4 (sinking
air at each gust peak), `payMul` 1..1.5 (applied to the finished sortie's pay, harder fronts higher).
`settled-air` is the default: every number neutral, `payMul` 1, the sortie flown exactly as written. A
sortie may name a default with `front: id`; the briefing's arrow keys pick another.

`sky` (drawing only; nothing flown reads it) is the front's sky, laid out from a fixed seed: `gather`
(`scattered` fair cumulus, `onshore` a deck banked over the south coast, `lee-waves` rows of lens clouds
across the wind behind Mount Varn, `squall-line` a line of cells across the wind off Cinder Flats,
`streaks` thin clouds drawn out along the wind), `clouds` 0..80 (on a 48 km tile around the camera),
`scatter` 0..1 (share of them spread evenly instead), `baseM` 1400..4000 (cloud base, above every
circuit), `widthM` 800..3000, `puff` 0.1..1 (height of a billow to its width), `stretch` 1..4 (long axis),
`towers` (squall cells heap up into towers with an anvil), `shade` 0.4..1 (1 bright white, lower darker),
`driftMs` 0..10 (down the front's wind), `rain` 0..1 (streaks under the cells), `dust` 0..1 (a low band of
blown sand off the upwind coast), `tint` (`#rrggbb`) and `tintAmount` 0..0.4 (how far the dome and the
clouds lean toward it). The title, hangar and briefing show `settled-air`'s sky.

## Medals (`content/medals/id.js`) - sample: `feather-touch.js`

`tier`: `bronze`, `silver`, `gold`. `test: { all: [...] }` with entries `{ stat, min }`, `{ stat, max }`
or `{ stat, is }`. Stats of a sortie's flight record:

`completed` (bool), `crashed` (bool), `sortieOrder` (1..12), `touchdownFpm`, `touchdownKt`,
`centrelineM`, `bounces`, `rolloutM`, `landingGradePoints` (0..4), `throttleSmoothPct` (0..100),
`coordinatedPct` (0..100), `bestThrottleStreakSec`, `bestTurnStreakSec`, `peakMultiplier` (1..5),
`fuelUsedL`, `fuelLeftL`, `landedOnReserve` (bool), `flightSec`, `ashExposureSec`, `damageTakenPct`
(0..100), `partsDamaged`, `failuresSurvived`, `gatesCleared`, `gatesMissed`, `cratesOnTarget`,
`cratesDropped`, `patientsDelivered`, `maxG`, `maxKt`, `stalls`, `overspeedSec`, `goArounds`,
`decisionsTaken`, `diverted` (bool), `marginToClosureSec` (seconds left on the ash clock at touchdown),
`payKr`.

## Radio lines (`content/radio/id.js`) - sample: `tower-strip-closing-soon.js`

`on`: one of `sortie-start`, `takeoff`, `stage-start`, `gate-cleared`, `gate-missed`, `crate-on-target`,
`crate-wide`, `pickup-loaded`, `plume-edge`, `plume-inside`, `strip-closing-soon`, `strip-closed`,
`fuel-bingo`, `fuel-reserve`, `fuel-out`, `damage-taken`, `stall-warning`, `overspeed`,
`decision-offered`, `decision-taken`, `final-approach`, `go-around`, `touchdown-smooth`,
`touchdown-firm`, `touchdown-hard`, `crash`, `sortie-complete`, `sortie-failed`.

`speaker`: one of `Sallow Tower`, `Dispatch`, `Varn Observatory`, `Ostrel Clinic`, `Mechanic`,
`Brine Point Light`. Placeholders the game fills: `{strip}`, `{clock}`, `{fuel}`, `{part}`, `{speed}`,
`{sink}`. `weight` 1..3, `oncePerSortie` boolean.
