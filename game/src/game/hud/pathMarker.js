// The flight path marker on the HUD: a small green ring with wings that sits where the aircraft is
// really going. On the way down to a runway it marks the touchdown point and says how far past the
// threshold that is; otherwise it rides the path ahead. It hides rather than sit on a panel or the
// AHEAD tag.
import { flightPathPoint, touchdownPrediction, projectToStage, MARKER_SHAPE } from '../../1-complete-flight-game/flightPathMarker.js';
import { runwayRelative } from '../../1-complete-flight-game/runwayAndTargetRings.js';
import { el, setText } from './dom.js';

// The open picture between the side panels, under the readouts and above the instrument row.
const MARKER_AREA = { left: 334, right: 946, top: 200, bottom: 560 };
const PATH_AHEAD_M = 450;

/** Build the marker; returns update(run, camera, gate, avoid) where avoid is the AHEAD tag's box or null. */
export function buildPathMarker(parent, stage) {
  const { ringRadiusPx: r, wingPx, finPx, linePx, color } = MARKER_SHAPE;
  const marker = el('div', 'hud-fpm', null, parent);
  marker.style.color = color;
  const ring = el('i', 'hud-fpm-ring', null, marker);
  Object.assign(ring.style, { left: `${-r}px`, top: `${-r}px`, width: `${r * 2 - linePx * 2}px`, height: `${r * 2 - linePx * 2}px`, borderWidth: `${linePx}px` });
  for (const side of [-1, 1]) {
    const wing = el('i', 'hud-fpm-line', null, marker);
    Object.assign(wing.style, { left: `${side < 0 ? -r - wingPx : r}px`, top: `${-linePx / 2}px`, width: `${wingPx}px`, height: `${linePx}px` });
  }
  const fin = el('i', 'hud-fpm-line', null, marker);
  Object.assign(fin.style, { left: `${-linePx / 2}px`, top: `${-r - finPx}px`, width: `${linePx}px`, height: `${finPx}px` });
  const label = el('div', 'hud-fpm-label', '', marker);
  label.style.left = `${r + wingPx + 5}px`;
  let shown = true;
  const show = (on) => {
    if (on !== shown) {
      shown = on;
      marker.style.display = on ? '' : 'none';
    }
  };

  return (run, camera, gate, avoid) => {
    const flight = run.flight;
    if (!flight || flight.onGround || flight.crashed || run.over) return show(false);
    let point = null;
    let words = '';
    if (gate && gate.field) {
      const field = gate.field;
      const touch = touchdownPrediction(flight, field.elevationM, flight.aero ? flight.aero.gearHeightM : 0);
      const rel = touch ? runwayRelative(field, touch.x, touch.z) : null;
      if (rel && rel.pastThresholdM > -2500 && Math.abs(rel.rightOfCentreM) < 400) {
        point = touch;
        const past = Math.round(rel.pastThresholdM / 10) * 10;
        words = past < 0 ? `TOUCHDOWN ${-past} M SHORT` : past > field.lengthM ? 'TOUCHDOWN PAST THE END' : `TOUCHDOWN +${past} M`;
      }
    }
    if (!point) point = flightPathPoint(flight, PATH_AHEAD_M);
    const at = point ? projectToStage(point, camera, stage, MARKER_AREA) : null;
    if (!at) return show(false);
    const width = words ? r + wingPx + 5 + label.offsetWidth : r + wingPx;
    if (avoid && at.x + width > avoid.left && at.x - r - wingPx < avoid.right && at.y + r > avoid.top && at.y - r - finPx < avoid.bottom) return show(false);
    show(true);
    setText(label, words);
    label.style.display = words ? '' : 'none';
    // Near the right-hand panels the words go on the left of the marker instead.
    const flip = words && at.x + r + wingPx + 5 + label.offsetWidth > MARKER_AREA.right + 20;
    label.style.left = flip ? '' : `${r + wingPx + 5}px`;
    label.style.right = flip ? `${r + wingPx + 5}px` : '';
    marker.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
  };
}
