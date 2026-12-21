// Sticks that fly it smoothly. A pad's sticks are read through a small deadzone, so a resting thumb
// never wanders the nose, and through a curve that is fine near the centre and full at the edge, so a
// small correction stays small. Triggers move the throttle as far as they are squeezed, and a button
// acts once when pressed, never again while it is held. Pure functions over a standard-mapping pad.

export const PAD_GUIDE = [
  { pad: 'L STICK', does: 'PITCH ROLL' },
  { pad: 'R STICK', does: 'RUDDER' },
  { pad: 'LT RT', does: 'THROTTLE' },
  { pad: 'D-PAD', does: 'FLAPS' },
  { pad: 'B', does: 'BRAKE' },
  { pad: 'A', does: 'DROP' },
  { pad: 'X Y', does: 'DECIDE' },
  { pad: 'BACK', does: 'VIEW' },
  { pad: 'START', does: 'PAUSE' },
];

/** Deadzone, then a curve: about a third as strong near the centre, exactly 1 at full deflection. */
export function shapeStick(value, deadzone = PAD_FEEL.deadzone, curve = PAD_FEEL.curve) {
  const v = Number.isFinite(value) ? value : 0;
  const size = Math.abs(v);
  if (size <= deadzone) return 0;
  const t = Math.min(1, (size - deadzone) / (1 - deadzone));
  return Math.sign(v) * t * (1 - curve + curve * t * t);
}

/** Turn one pad into this game's asks. `wasPressed` is last frame's button state (null on first sight). */
export function readGamepad(pad, wasPressed) {
  const axes = pad?.axes ?? [];
  const buttons = pad?.buttons ?? [];
  const pressed = [];
  for (let i = 0; i < buttons.length; i++) pressed.push(isDown(buttons[i]));
  const level = (i) => {
    const b = buttons[i];
    if (!b) return 0;
    const v = typeof b === 'object' ? (Number.isFinite(b.value) ? b.value : (b.pressed ? 1 : 0)) : Number(b) || 0;
    return Math.max(0, Math.min(1, v));
  };
  const bumpers = (pressed[PAD.rb] ? 1 : 0) - (pressed[PAD.lb] ? 1 : 0);
  const stickYaw = shapeStick(axes[2]);
  const triggers = shapeStick(level(PAD.rt), PAD_FEEL.triggerDeadzone, 0) - shapeStick(level(PAD.lt), PAD_FEEL.triggerDeadzone, 0);
  const taps = [];
  if (wasPressed) {
    for (const [index, tap] of PAD_TAPS) if (pressed[index] && !wasPressed[index]) taps.push(tap);
  }
  return {
    pitch: shapeStick(axes[1]),
    roll: shapeStick(axes[0]),
    yaw: Math.max(-1, Math.min(1, stickYaw !== 0 ? stickYaw : bumpers)),
    throttle: triggers,
    brake: Boolean(pressed[PAD.b]),
    taps,
    pressed,
  };
}

/** The first connected standard-mapping pad in a getGamepads() list, or null. */
export function firstGamepad(list) {
  if (!list) return null;
  for (const pad of Array.from(list)) {
    if (pad && pad.connected !== false && pad.mapping === 'standard') return pad;
  }
  return null;
}

const PAD_FEEL = { deadzone: 0.12, curve: 0.65, triggerDeadzone: 0.06 };
const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, r3: 11, up: 12, down: 13 };
const PAD_TAPS = [[PAD.a, 'drop'], [PAD.x, 'choose0'], [PAD.y, 'choose1'], [PAD.down, 'flapsDown'], [PAD.up, 'flapsUp'], [PAD.back, 'view'], [PAD.start, 'pause'], [PAD.r3, 'autopilot']];

function isDown(button) {
  if (!button) return false;
  if (typeof button === 'object') return Boolean(button.pressed) || (Number.isFinite(button.value) && button.value > 0.5);
  return Number(button) > 0.5;
}
