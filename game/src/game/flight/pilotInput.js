// The player's hands. Keys are held or tapped; this file turns them into what the pilot is asking for
// this frame: pitch, roll, rudder, a throttle rate, brakes, and the one-shot actions (flaps, drop,
// decide, change view, pause, autopilot). The stick itself is slewed in 3-feel-and-polish, so nothing
// here snaps.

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

/** Write this frame's asks into run.pilot and return the taps that are not flight controls. */
export function readPilot(input, pilot) {
  const held = (name) => HELD[name].some((code) => input.held.has(code));
  pilot.pitch = (held('pitchUp') ? 1 : 0) - (held('pitchDown') ? 1 : 0);
  pilot.roll = (held('rollRight') ? 1 : 0) - (held('rollLeft') ? 1 : 0);
  pilot.yaw = (held('yawRight') ? 1 : 0) - (held('yawLeft') ? 1 : 0);
  pilot.throttle = (held('throttleUp') ? 1 : 0) - (held('throttleDown') ? 1 : 0);
  pilot.throttleSet = null;
  pilot.brake = held('brake');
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
  return false;
}

/** The control strip's text: every key and what it does, with the current view named on the view key. */
export function keyGuideWithView(viewName) {
  return KEY_GUIDE.map((entry) => (entry.does === 'VIEW' ? { keys: entry.keys, does: `VIEW: ${viewName}` } : entry));
}
