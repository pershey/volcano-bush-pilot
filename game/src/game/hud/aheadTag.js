// The AHEAD tag: a label pinned in the picture to whatever the pilot is flying to, the runway with its
// number or the next target ring, giving its distance and how far off the nose it sits. The tag is
// placed by projecting the target through the real camera, and it slides to the edge of the open part
// of the picture when the target is off screen, so it always points the way.
import * as THREE from '../../../vendor/three.module.min.js';
import { aheadTag, glidePathReading } from '../../1-complete-flight-game/runwayAndTargetRings.js';
import { el, setText, setClass } from './dom.js';

// Below the speed, heading and altitude readout and above the radio caption, clear of the corner panels.
const OPEN_AREA = { left: 330, right: 950, top: 232, bottom: 520 };
const POINT = new THREE.Vector3();
// The glide path line shows inside this distance from the aim point.
const GLIDE_LINE_M = 6000;

/**
 * Build the tag; returns update(run, camera, gate) where gate is the approach gate of a runway target.
 * The update returns the tag's box on the stage ({ left, right, top, bottom }) or null when hidden.
 */
export function buildAheadTag(parent, stage) {
  const tag = el('div', 'hud-ahead', null, parent);
  const name = el('div', 'hud-ahead-name', '', tag);
  const where = el('div', 'hud-ahead-where', '', tag);
  // Third line on a runway approach: the glide path as the slope lights show it from the wheels.
  const glide = el('div', 'hud-ahead-glide', null, tag);
  el('b', '', 'GLIDE PATH', glide);
  const lampRow = el('span', 'hud-glide-lamps', null, glide);
  const lamps = [0, 1, 2, 3].map(() => el('i', '', null, lampRow));
  const glideWords = el('span', '', '', glide);
  let glideShown = true;

  return (run, camera, gate) => {
    const target = run.target;
    if (!target) {
      tag.style.display = 'none';
      return null;
    }
    tag.style.display = '';
    const anchor = gate ?? target;
    const tagged = aheadTag(run.flight, { x: target.x, y: target.y, z: target.z, label: target.label });
    setText(name, `AHEAD \u25b8 ${tagged.label}`);
    const height = Math.abs(tagged.aboveM) < 15 ? 'LEVEL' : `${Math.round(Math.abs(tagged.aboveM) / 5) * 5} M ${tagged.aboveM > 0 ? 'ABOVE' : 'BELOW'}`;
    setText(where, `${tagged.distanceText.toUpperCase()} \u00b7 ${tagged.turn} \u00b7 ${height}`);
    const reading = glideReading(run.flight, gate);
    if (Boolean(reading) !== glideShown) {
      glideShown = Boolean(reading);
      glide.style.display = glideShown ? '' : 'none';
    }
    if (reading) {
      lamps.forEach((lamp, i) => setClass(lamp, i < reading.red ? 'red' : ''));
      setText(glideWords, `${reading.word} \u00b7 ${reading.angleDeg.toFixed(1)}\u00b0`);
      setClass(glide, reading.red === 2 ? 'hud-ahead-glide on' : 'hud-ahead-glide');
    }
    POINT.set(anchor.x, (anchor.y ?? 0) + (anchor.radiusM ?? 40) * 1.15, anchor.z).project(camera);
    let x = (POINT.x * 0.5 + 0.5) * stage.width;
    let y = (-POINT.y * 0.5 + 0.5) * stage.height;
    if (POINT.z > 1) {
      x = tagged.offNoseDeg > 0 ? OPEN_AREA.right : OPEN_AREA.left;
      y = OPEN_AREA.top + 40;
    }
    // The tag is centred on its point: keep its whole width inside the open picture, clear of the side panels.
    const half = tag.offsetWidth / 2;
    const left = Math.min(OPEN_AREA.left - 12 + half, stage.width / 2);
    const right = Math.max(OPEN_AREA.right + 12 - half, stage.width / 2);
    const cx = Math.round(Math.max(left, Math.min(right, x)));
    const cy = Math.round(Math.max(OPEN_AREA.top, Math.min(OPEN_AREA.bottom, y)));
    tag.style.left = `${cx}px`;
    tag.style.top = `${cy}px`;
    return { left: cx - half, right: cx + half, top: cy - tag.offsetHeight, bottom: cy + 9 };
  };
}

/** The glide path from the wheels on a runway approach, or null when it does not apply. */
function glideReading(flight, gate) {
  if (!gate || !gate.field || gate.glideDeg === undefined || flight.onGround) return null;
  const gearM = flight.aero ? flight.aero.gearHeightM : 0;
  const reading = glidePathReading(gate.field, flight.pos.x, flight.pos.y - gearM, flight.pos.z, gate.glideDeg);
  return reading.facing && reading.toAimM < GLIDE_LINE_M ? reading : null;
}
