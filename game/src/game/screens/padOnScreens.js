// A gamepad on the screens. Outside a flight the title, the hangar, the briefing and the debrief are
// worked by keys; a pad works them too by pressing the same keys: the d-pad is the arrows, A is Enter,
// B is Escape and Y is R (fly it again). A button acts once when pressed, as one keydown and its keyup.
import { firstGamepad } from '../../3-feel-and-polish/gamepadSticksFlyItSmoothly.js';

const PAD_KEYS = [
  [0, 'Enter', 'Enter'],
  [1, 'Escape', 'Escape'],
  [3, 'KeyR', 'r'],
  [12, 'ArrowUp', 'ArrowUp'],
  [13, 'ArrowDown', 'ArrowDown'],
  [14, 'ArrowLeft', 'ArrowLeft'],
  [15, 'ArrowRight', 'ArrowRight'],
];

/**
 * Call once a frame while a screen is up. `state` is an object kept between frames; set state.down to
 * null while a flight is flown, so a button still held when the screen returns does not act on it.
 */
export function pressScreenKeysFromPad(state, target = globalThis) {
  let pad = null;
  try {
    pad = target.navigator && typeof target.navigator.getGamepads === 'function' ? firstGamepad(target.navigator.getGamepads()) : null;
  } catch {
    pad = null;
  }
  if (!pad || typeof target.KeyboardEvent !== 'function' || typeof target.dispatchEvent !== 'function') {
    state.down = null;
    return;
  }
  const down = PAD_KEYS.map(([index]) => Boolean(pad.buttons && pad.buttons[index] && pad.buttons[index].pressed));
  if (state.down) {
    PAD_KEYS.forEach(([, code, key], i) => {
      if (!down[i] || state.down[i]) return;
      target.dispatchEvent(new target.KeyboardEvent('keydown', { code, key, bubbles: true }));
      target.dispatchEvent(new target.KeyboardEvent('keyup', { code, key, bubbles: true }));
    });
  }
  state.down = down;
}
