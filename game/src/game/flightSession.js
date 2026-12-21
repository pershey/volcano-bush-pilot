// One flight in the world: the run from sortieRunner plus everything that makes it visible. The session
// builds the airframe for the sortie's aircraft, dresses the world for its hour and plume stage, drives
// the camera rig from the chosen view, stands the target markers, hands the controls to the player or
// the autopilot, stages the wreck after a crash, and refreshes the HUD. The same session also parks the
// aircraft for the hangar and briefing screens and holds the scene for the debrief.
import { buildAirframe, animateAirframe } from '../4-look-and-originality/aircraftThatLooksBuilt.js';
import { viewPose, nextView } from '../1-complete-flight-game/chaseAndCockpitView.js';
import { createCameraRig, followWithoutFighting, applyRigToCamera, snapRig } from '../3-feel-and-polish/cameraNeverFightsThePilot.js';
import { stageWreck, animateWreck, clearWreck } from '../3-feel-and-polish/crashesReadAsWhatHappened.js';
import { styleWorldForSortie, animateWorld, fogForAsh } from './world/buildWorld.js';
import { createTargetMarkers, syncTargetMarkers, approachGateFor } from './world/targetMarkers.js';
import { startSortieRun, stepSortieRun } from './flight/sortieRunner.js';
import { createAutopilot, flyByAutopilot } from './flight/autopilot.js';
import { readPilot, pilotIsFlying } from './flight/pilotInput.js';
import { fittedRefits } from './progress/saveSlots.js';
import { orbitCamera } from './stageView.js';
import { castShadowsFrom } from './world/sunShadows.js';
import { dressSkyForFront } from './world/weatherSky.js';
import { createFlightEffects, resetFlightEffects, animateFlightEffects } from './world/flightEffects.js';
import { buildCockpitInterior, showCockpitInterior } from './world/cockpitInterior.js';
import { playFlightSound, hushFlightSound } from './sound/flightSynth.js';

const HOLD_AFTER_END_SEC = 3.2;

/** A session bound to the game, the world, the stage view and the HUD. */
export function createFlightSession(game, world, view, hud) {
  return { game, world, view, hud, run: null, airframe: null, rig: createCameraRig(), pose: undefined, viewId: 'chase', markers: createTargetMarkers(world), autopilot: createAutopilot(), autopilotOn: false, wreck: null, paused: false, endedSec: 0, orbitRad: 0.6, effects: createFlightEffects(world) };
}

/** Start (or preview) a sortie: the world is re-dressed, the aircraft is built and placed. */
export function beginSession(session, sortieId, options = {}) {
  const { game, world } = session;
  const content = game.content;
  const sortie = content.SORTIES.find((entry) => entry.id === sortieId) ?? content.SORTIES[0];
  const stage = content.PLUME_STAGES.find((entry) => entry.id === sortie.plume.stage) ?? content.PLUME_STAGES[0];
  styleWorldForSortie(world, sortie.timeOfDay, stage);
  world.windDeg = sortie.wind.fromDeg;
  const refits = fittedRefits(game.progress, sortie.aircraft, content.REFITS);
  session.run = startSortieRun(content, world, sortie, { ...options, refits });
  // The windsocks follow the front's steady wind (Settled Air: the sortie's own wind, as before).
  if (session.run.weather) world.windDeg = session.run.weather.state.fromDeg;
  // The sky wears the front that is flown, and the sun's shadows stay around this aircraft.
  dressSkyForFront(world, session.run.weather ?? null);
  world.shadowFocus = session.run.flight.pos;
  if (session.wreck) clearWreck(session.wreck);
  session.wreck = null;
  if (session.airframe) world.scene.remove(session.airframe);
  session.airframe = buildAirframe(session.run.aircraft);
  world.scene.add(session.airframe);
  castShadowsFrom(session.airframe);
  session.cockpit = buildCockpitInterior(session.run.aircraft, session.airframe);
  resetFlightEffects(session.effects, session.run, session.airframe);
  session.autopilot = createAutopilot();
  session.autopilotOn = Boolean(options.autopilot);
  session.paused = false;
  session.endedSec = 0;
  session.viewId = options.view ?? 'chase';
  snapRig(session.rig);
  syncTargetMarkers(session.markers, [], 0);
  return session.run;
}

/** One frame of a flown sortie. Returns 'over' once the sortie has ended and the scene has been held. */
export function stepSession(session, dt, timeSec, input) {
  const { run, world, view } = session;
  const commands = input ? readPilot(input, run.pilot) : [];
  for (const command of commands) {
    if (command === 'view') {
      session.viewId = nextView(session.viewId);
      snapRig(session.rig);
    } else if (command === 'pause') {
      session.paused = !session.paused;
      session.hud.setPaused(session.paused);
    } else if (command === 'autopilot') {
      session.autopilotOn = !session.autopilotOn;
    } else if (command === 'retry') {
      return 'retry';
    } else if (command === 'quit') {
      return 'quit';
    }
  }
  if (session.autopilotOn && input && pilotIsFlying(input)) session.autopilotOn = false;
  if (!session.paused) {
    if (session.autopilotOn && !run.over) flyByAutopilot(session.autopilot, run, dt);
    stepSortieRun(run, dt);
  }
  drawSession(session, dt, timeSec);
  playFlightSound(session.sound, run, !session.paused);
  if (run.crash && !session.wreck) {
    const event = run.crash.event ?? { cause: 'hard-impact' };
    session.wreck = stageWreck(world.scene, session.airframe, { ...event, groundM: world.groundAt(run.flight.pos.x, run.flight.pos.z).heightM });
  }
  if (run.over && !session.paused) {
    session.endedSec += dt;
    if (session.endedSec > HOLD_AFTER_END_SEC) return 'over';
  }
  return null;
}

/** Simulate without drawing: used to fast-forward a screenshot scene or the headless playthrough. */
export function simulateSession(session, seconds, stepSec = 1 / 60) {
  const { run } = session;
  for (let t = 0; t < seconds && !run.over; t += stepSec) {
    if (session.autopilotOn) flyByAutopilot(session.autopilot, run, stepSec);
    stepSortieRun(run, stepSec);
  }
  return run;
}

/** Draw the session as it stands: aircraft, camera, markers, world and HUD. */
export function drawSession(session, dt, timeSec) {
  const { run, world, view } = session;
  if (!session.wreck) animateAirframe(session.airframe, run.flight, run.stick, timeSec, session.viewId === 'cockpit');
  showCockpitInterior(session.cockpit, run, session.viewId === 'cockpit' && !session.wreck, timeSec);
  session.pose = viewPose(session.viewId, run.flight, session.pose);
  session.pose.shake = Math.max(run.stick.buffet ?? 0, run.flight.mods.vibration ?? 0) * (run.flight.onGround ? 0.4 : 1);
  followWithoutFighting(session.rig, session.pose, run.flight, run.env, dt);
  applyRigToCamera(session.rig, view.camera, timeSec);
  syncTargetMarkers(session.markers, run.targets ?? [], timeSec);
  const gate = run.target && run.target.kind === 'runway' ? approachGateFor(world, run.target.fieldId) : null;
  animateWorld(world, run.clock, view.camera, timeSec);
  fogForAsh(world, run.ash.density, run.flight.mods.visibility);
  if (session.wreck) animateWreck(session.wreck, timeSec);
  animateFlightEffects(session.effects, run, session.airframe, session.paused ? 0 : dt, timeSec);
  session.hud.update(run, view.camera, session.viewId, gate, dt, timeSec);
}

/** Behind the hangar, the briefing and the debrief: the aircraft where it stands, the camera circling it. */
export function showSessionParked(session, dt, timeSec, closeUp) {
  const { run, world, view } = session;
  hushFlightSound(session.sound);
  if (!run) return;
  if (!session.wreck) animateAirframe(session.airframe, run.flight, run.stick, timeSec);
  else animateWreck(session.wreck, timeSec);
  session.orbitRad += dt * (closeUp ? 0.1 : 0.16);
  const length = run.spec.lengthM;
  const centre = { x: run.flight.pos.x, y: run.flight.pos.y, z: run.flight.pos.z };
  // Close and low in the hangar and the briefing; a little farther back for the debrief, and low
  // enough there that the strip, the island and the sky stand behind the aircraft.
  orbitCamera(view.camera, centre, closeUp ? length * 2.3 : length * 2.9, closeUp ? length * 0.5 : length * 0.3, session.orbitRad, length * 0.08);
  const floor = world.groundAt(view.camera.position.x, view.camera.position.z).heightM + 2.5;
  if (view.camera.position.y < floor) view.camera.position.y = floor;
  animateFlightEffects(session.effects, run, session.airframe, dt, timeSec);
  animateWorld(world, run.clock, view.camera, timeSec);
}
