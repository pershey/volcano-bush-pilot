// The AHEAD tag: a label pinned in the picture to whatever the pilot is flying to, the runway with its
// number or the next target ring, giving its distance and how far off the nose it sits. The tag is
// placed by projecting the target through the real camera, and it slides to the edge of the open part
// of the picture when the target is off screen, so it always points the way.
import * as THREE from '../../../vendor/three.module.min.js';
import { aheadTag } from '../../1-complete-flight-game/runwayAndTargetRings.js';
import { el, setText } from './dom.js';

const OPEN_AREA = { left: 330, right: 950, top: 196, bottom: 520 };
const POINT = new THREE.Vector3();

/** Build the tag; returns update(run, camera, gate) where gate is the approach gate of a runway target. */
export function buildAheadTag(parent, stage) {
  const tag = el('div', 'hud-ahead', null, parent);
  const name = el('div', 'hud-ahead-name', '', tag);
  const where = el('div', 'hud-ahead-where', '', tag);

  return (run, camera, gate) => {
    const target = run.target;
    if (!target) {
      tag.style.display = 'none';
      return;
    }
    tag.style.display = '';
    const anchor = gate ?? target;
    const tagged = aheadTag(run.flight, { x: target.x, y: target.y, z: target.z, label: target.label });
    setText(name, `AHEAD \u25b8 ${tagged.label}`);
    const height = Math.abs(tagged.aboveM) < 15 ? 'LEVEL' : `${Math.round(Math.abs(tagged.aboveM) / 5) * 5} M ${tagged.aboveM > 0 ? 'ABOVE' : 'BELOW'}`;
    setText(where, `${tagged.distanceText.toUpperCase()} \u00b7 ${tagged.turn} \u00b7 ${height}`);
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
    tag.style.left = `${Math.round(Math.max(left, Math.min(right, x)))}px`;
    tag.style.top = `${Math.round(Math.max(OPEN_AREA.top, Math.min(OPEN_AREA.bottom, y)))}px`;
  };
}
