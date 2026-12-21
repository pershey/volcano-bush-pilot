// The player's hands. Keys are held or tapped; this file turns them into what the pilot is asking for
// this frame: pitch, roll, rudder, a throttle rate, brakes, and the one-shot actions (flaps, drop,
// decide, change view, pause, autopilot). The stick itself is slewed in 3-feel-and-polish, so nothing
// here snaps. A standard gamepad, when one is connected, adds analogue sticks and triggers.
import { PAD_GUIDE, readGamepad, firstGamepad } from '../../3-feel-and-polish/gamepadSticksFlyItSmoothly.js';

export const KEY_GUIDE = [
  { keys: 'W S', does: 'PITCH' },
  { keys: 'A D', does: 'ROLL' },
  { keys: 'Q E', does: 'RUDDER' },
  { keys: 'SHIFT CTRL', does: 'THROTTLE' },
  { keys: 'F G', does: 'FLAPS' },
  { keys: 'B', does: 'BRAKE' },
  { keys: 'SPACE', does: 'DROP' },
  { keys: '1 2', does: 'DECIDE' },
  { keys: 'C', does: 'VIEW' },
  { keys: 'P', does: 'PAUSE' },
  { keys: 'M', does: 'SOUND' },
];

const HELD = { pitchUp: ['KeyS', 'ArrowDown'], pitchDown: ['KeyW', 'ArrowUp'], rollLeft: ['KeyA', 'ArrowLeft'], rollRight: ['KeyD', 'ArrowRight'], yawLeft: ['KeyQ'], yawRight: ['KeyE'], throttleUp: ['ShiftLeft', 'ShiftRight', 'Equal'], throttleDown: ['ControlLeft', 'ControlRight', 'Minus'], brake: ['KeyB'] };
const TAPPED = { KeyF: 'flapsDown', KeyG: 'flapsUp', Space: 'drop', Digit1: 'choose0', Digit2: 'choose1', KeyC: 'view', KeyP: 'pause', KeyT: 'autopilot', KeyR: 'retry', Escape: 'quit' };

/** Listen to the keyboard on a target (the window) and keep the held keys and the taps since last read. */
export function listenToPilot(target) {
  const input = { held: new Set(), taps: [], enabled: true, detach: null };
  const down = (event) => {
    if (!input.enabled) return;
    if (TAPPED[event.code] && !event.repeat) input.taps.push(TAPPED[event.code]);
    input.held.add(event.code);
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  };
  const up = (event) => input.held.delete(event.code);
  const blur = () => input.held.clear();
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', blur);
  input.detach = () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
    target.removeEventListener('blur', blur);
  };
  return input;
}

/** The browser's first standard pad, or null where there is no Gamepad API (Node, checks, old browsers). */
function connectedPad() {
  try {
    const nav = globalThis.navigator;
    if (!nav || typeof nav.getGamepads !== 'function') return null;
    return firstGamepad(nav.getGamepads());
  } catch {
    return null;
  }
}

/** Is a standard-mapping gamepad connected right now? (For the HUD's control strip.) */
export function gamepadIsConnected() {
  return connectedPad() !== null;
}

/** Read the pad once per frame onto input: its asks, plus its one-shot presses queued as taps. */
function pollPad(input) {
  const pad = input.enabled === false ? null : connectedPad();
  if (!pad) {
    input.pad = null;
    input.padPressed = null;
    return null;
  }
  const read = readGamepad(pad, input.padPressed ?? null);
  input.padPressed = read.pressed;
  input.pad = read;
  for (const tap of read.taps) input.taps.push(tap);
  return read;
}

/** Write this frame's asks into run.pilot and return the taps that are not flight controls. */
export function readPilot(input, pilot) {
  const held = (name) => HELD[name].some((code) => input.held.has(code));
  const pad = pollPad(input);
  // A held key wins its axis; otherwise the pad's analogue value passes straight through.
  const axis = (key, padValue) => (key !== 0 || !pad ? key : padValue);
  pilot.pitch = axis((held('pitchUp') ? 1 : 0) - (held('pitchDown') ? 1 : 0), pad?.pitch);
  pilot.roll = axis((held('rollRight') ? 1 : 0) - (held('rollLeft') ? 1 : 0), pad?.roll);
  pilot.yaw = axis((held('yawRight') ? 1 : 0) - (held('yawLeft') ? 1 : 0), pad?.yaw);
  pilot.throttle = axis((held('throttleUp') ? 1 : 0) - (held('throttleDown') ? 1 : 0), pad?.throttle);
  pilot.throttleSet = null;
  pilot.brake = held('brake') || Boolean(pad?.brake);
  const commands = [];
  for (const tap of input.taps) {
    if (tap === 'flapsDown') pilot.flapsStep = 1;
    else if (tap === 'flapsUp') pilot.flapsStep = -1;
    else if (tap === 'drop') pilot.drop = true;
    else if (tap === 'choose0') pilot.choose = 0;
    else if (tap === 'choose1') pilot.choose = 1;
    else commands.push(tap);
  }
  input.taps.length = 0;
  return commands;
}

/** Is the pilot touching the flight controls at all? The autopilot hands back when they do. */
export function pilotIsFlying(input) {
  for (const name of ['pitchUp', 'pitchDown', 'rollLeft', 'rollRight', 'yawLeft', 'yawRight']) {
    if (HELD[name].some((code) => input.held.has(code))) return true;
  }
  // A stick counts once it is past its deadzone (shapeStick returns exactly 0 inside it).
  const pad = input.pad;
  return Boolean(pad && (pad.pitch !== 0 || pad.roll !== 0 || pad.yaw !== 0));
}

/** The control strip's text: every key and what it does, with the current view named on the view key. */
export function keyGuideWithView(viewName, soundOn = true, onPad = false) {
  // With a pad connected the strip names the pad's sticks and buttons; sound stays on the M key.
  const guide = onPad ? [...PAD_GUIDE.map((entry) => ({ keys: entry.pad, does: entry.does })), KEY_GUIDE[KEY_GUIDE.length - 1]] : KEY_GUIDE;
  return guide.map((entry) => {
    if (entry.does === 'VIEW') return { keys: entry.keys, does: `VIEW: ${viewName}` };
    if (entry.does === 'SOUND') return { keys: entry.keys, does: `SOUND ${soundOn ? 'ON' : 'OFF'}` };
    return entry;
  });
}
