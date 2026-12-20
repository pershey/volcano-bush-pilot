// Crashes read as what happened: one crash event becomes a headline, the cause in plain words, the
// numbers at impact, the chain that led there (a stall, dry tanks, the ash, a failed part) and the one
// thing that would have saved it. stageWreck then leaves the aircraft lying the way it hit, with smoke.
// Imports the vendored library only, for the wreck scene; the readout itself is plain arithmetic.
import * as THREE from '../../vendor/three.module.min.js';

const WATER_WORDS = { sea: 'the sea', lake: 'the lake', river: 'the river' };
const CAUSES = {
  ditched: {
    headline: 'DITCHED',
    cause: (e) => `Put down in ${WATER_WORDS[e.biome] ?? 'the water'} at ${kt(e)}.`,
    lesson: 'Water is never a strip; turn for the nearest grass or beach while there is still height to reach it.',
  },
  trees: {
    headline: 'INTO THE TREES',
    cause: (e) => (e.sinkFpm > 0 ? `Came down into the forest canopy at ${kt(e)}.` : `Rolled off the strip into the trees at ${kt(e)}.`),
    lesson: 'Pick the clearing before you need it, and keep the wheels on the strip by braking straight, not by steering hard.',
  },
  lava: {
    headline: 'DOWN ON THE LAVA',
    cause: (e) => (e.sinkFpm > 0 ? `Touched down on the live lava field at ${kt(e)}.` : `Ran off onto the hot lava at ${kt(e)}.`),
    lesson: 'Over the lava plain keep enough height to glide clear of it; basalt that glows does not carry wheels.',
  },
  'hard-impact': {
    headline: 'FLOWN INTO THE GROUND',
    cause: (e, gear) => `Hit at ${fpm(e)}${gear ? `, ${(e.sinkFpm / gear).toFixed(1)} times what the gear can take` : ''}, and the airframe folded.`,
    lesson: 'Close to the ground, trade speed for a shallower descent: raise the nose and add power long before the last fifty feet.',
  },
  'wingtip-strike': {
    headline: 'WINGTIP STRIKE',
    cause: (e) => `Met the ground banked ${Math.round(Math.abs(e.rollDeg ?? 0))} degrees ${(e.rollDeg ?? 0) < 0 ? 'left' : 'right'}; the ${(e.rollDeg ?? 0) < 0 ? 'left' : 'right'} wingtip dug in and cartwheeled the aircraft.`,
    lesson: 'Roll the wings level before the flare; under a hundred feet no turn is worth more than ten degrees of bank.',
  },
  'nose-first': {
    headline: 'NOSE FIRST',
    cause: (e) => `Went in ${Math.round(Math.abs(e.pitchDeg ?? 0))} degrees nose down at ${kt(e)}; the propeller and the engine took the first blow.`,
    lesson: 'Never push the nose down near the ground to catch speed; flare to a level or slightly raised nose instead.',
  },
  hillside: {
    headline: 'INTO THE HILLSIDE',
    cause: (e) => `Flew into a ${Math.round(e.slopeDeg ?? 0)} degree slope at ${kt(e)}.`,
    lesson: 'Rising ground climbs faster than a loaded aircraft does; turn away early or climb before the slope fills the windscreen.',
  },
};

/** Reads one crash into { headline, cause, lines, sentence, lesson }: what hit, how hard, and why. */
export function readCrash(input) {
  const e = input.event ?? {};
  const flight = input.flight ?? null;
  const spec = flight && flight.spec ? flight.spec : {};
  const gear = spec.gearStrengthFpm ?? 0;
  const known = CAUSES[e.cause] ?? CAUSES['hard-impact'];
  const fuelL = input.fuelL ?? (flight ? flight.fuelL : null);
  const dry = fuelL !== null && fuelL !== undefined && fuelL <= 0.5;
  const engineOff = !!(flight && flight.engineOn === false && !dry);
  const damage = (input.damageNames ?? []).filter(Boolean);
  const near = input.nearestField ?? null;

  const reasons = [];
  if (dry) reasons.push('the tanks had run dry');
  else if (engineOff) reasons.push('the engine was shut down');
  if (input.stalledBefore) reasons.push('the wing had stalled in the seconds before');
  if (input.ashInside) reasons.push('it was flying blind inside the ash');
  if (damage.length) reasons.push(`it was flying with ${listWords(damage.map(withArticle))}`);

  const causeText = known.cause(e, gear);
  const lines = [
    { label: 'IMPACT SPEED', value: `${Math.round(e.kt ?? 0)} kt` },
    { label: 'SINK RATE', value: e.sinkFpm ? `${Math.round(e.sinkFpm)} fpm` : 'rolling' },
    { label: 'BANK', value: `${Math.round(Math.abs(e.rollDeg ?? 0))}\u00b0 ${(e.rollDeg ?? 0) < -1 ? 'L' : (e.rollDeg ?? 0) > 1 ? 'R' : ''}`.trim() },
    { label: 'PITCH', value: `${Math.round(e.pitchDeg ?? 0)}\u00b0` },
  ];
  if (e.cause === 'hillside' || (e.slopeDeg ?? 0) > 10) lines.push({ label: 'SLOPE', value: `${Math.round(e.slopeDeg ?? 0)}\u00b0` });
  lines.push({ label: 'NEAREST STRIP', value: near ? `${near.name}, ${distance(near.distanceM)}` : 'none in reach' });
  if (fuelL !== null && fuelL !== undefined) lines.push({ label: 'FUEL ON BOARD', value: `${Math.round(fuelL)} L` });
  lines.push({ label: 'IN THE ASH', value: input.ashInside ? 'yes' : 'no' });
  if (damage.length) lines.push({ label: 'FAILURES', value: damage.join(', ') });

  const lead = causeText.replace(/\.$/, '');
  const rolling = !e.sinkFpm;
  const where = near && !rolling ? `, ${distance(near.distanceM)} short of ${near.name}` : '';
  const why = reasons.length ? `, because ${listWords(reasons)}` : '';
  const sentence = `${lead}${e.cause === 'wingtip-strike' || e.cause === 'hard-impact' || e.cause === 'nose-first' ? '' : where}${why}.`;
  const lesson = chooseLesson(known, { dry, engineOff, stalled: !!input.stalledBefore, ash: !!input.ashInside, damage, near, cause: e.cause });
  return { headline: known.headline, cause: causeText, lines, sentence, lesson };
}

/** Leaves the airframe lying as it hit and adds a black smoke column and a scorch; returns the wreck. */
export function stageWreck(scene, airframe, event = {}) {
  const extraPitch = { 'nose-first': -0.45, 'hard-impact': -0.12, hillside: 0.18, ditched: -0.08 }[event.cause] ?? 0;
  const extraRoll = event.cause === 'wingtip-strike' ? Math.sign(event.rollDeg || 1) * 0.5 : 0;
  const euler = new THREE.Euler().setFromQuaternion(airframe.quaternion, 'YXZ');
  euler.x = ((event.pitchDeg ?? 0) * Math.PI) / 180 + extraPitch;
  euler.z = -((event.rollDeg ?? 0) * Math.PI) / 180 - extraRoll;
  airframe.quaternion.setFromEuler(euler);
  const groundY = event.groundM ?? airframe.position.y - 1.2;
  airframe.position.y = groundY + (event.cause === 'ditched' ? 0.1 : 0.55);

  const group = new THREE.Group();
  group.position.set(airframe.position.x, groundY, airframe.position.z);
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(event.cause === 'ditched' ? 5 : 9, 9), new THREE.MeshBasicMaterial({ color: event.cause === 'ditched' ? 0x2c3a3c : 0x1a1612, transparent: true, opacity: 0.8, depthWrite: false }));
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.y = 0.08;
  group.add(scorch);

  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const puffs = [];
  const count = 12;
  for (let i = 0; i < count; i++) {
    const shade = 0x161412 + (i % 3) * 0x080808;
    const material = new THREE.MeshLambertMaterial({ color: shade, flatShading: true, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.set(i * 1.3, i * 0.7, i * 2.1);
    group.add(mesh);
    puffs.push({ mesh, phase: i / count, rate: 0.11 + (i % 4) * 0.012, sway: (i % 2 ? 1 : -1) * (0.6 + (i % 5) * 0.25) });
  }
  scene.add(group);
  const wreck = { group, puffs, geometry, airframe, scene, cause: event.cause ?? 'hard-impact' };
  animateWreck(wreck, 0);
  return wreck;
}

/** Moves the smoke of a staged wreck: each puff rises, swells, drifts downwind and thins, then starts again. */
export function animateWreck(wreck, timeSec) {
  const steam = wreck.cause === 'ditched';
  for (const puff of wreck.puffs) {
    const life = (timeSec * puff.rate + puff.phase) % 1;
    const rise = life * (steam ? 14 : 34);
    puff.mesh.position.set(Math.sin(life * 3 + puff.phase * 6) * puff.sway + life * 6, 1.5 + rise, Math.cos(life * 2 + puff.phase * 5) * puff.sway * 0.6);
    const size = (steam ? 0.8 : 1.4) + life * (steam ? 2.5 : 5.5);
    puff.mesh.scale.setScalar(size);
    puff.mesh.rotation.y = puff.phase * 6 + timeSec * 0.15;
    puff.mesh.material.opacity = 0.85 * Math.min(1, life * 6) * (1 - life);
    if (steam) puff.mesh.material.color.setHex(0x9aa2a2);
  }
}

/** Takes a staged wreck's smoke and scorch out of the scene and frees their geometry. */
export function clearWreck(wreck) {
  wreck.scene.remove(wreck.group);
  wreck.geometry.dispose();
  for (const puff of wreck.puffs) puff.mesh.material.dispose();
  for (const child of wreck.group.children) if (child.geometry && child.geometry !== wreck.geometry) child.geometry.dispose();
}

function chooseLesson(known, why) {
  const strip = why.near ? why.near.name : 'the nearest strip';
  if (why.dry) return `Turn for ${strip} at the bingo call; the fuel gauge was the deadline, not the ash.`;
  if (why.stalled) return 'At the first buffet, lower the nose and add power; a stalled wing near the ground leaves no room to recover.';
  if (why.engineOff && why.cause !== 'ditched') return `With no engine, hold best glide speed and aim for ${strip} while it is still inside the glide.`;
  if (why.ash && (why.cause === 'hillside' || why.cause === 'hard-impact')) return 'Inside the ash you cannot see the ground; climb or turn out of the plume before you descend.';
  if (why.damage.length && why.cause !== 'ditched') return `With ${withArticle(why.damage[0])} on board, fly a wider, slower approach and give the aircraft room it no longer has.`;
  return known.lesson;
}

function kt(e) {
  return `${Math.round(e.kt ?? 0)} kt`;
}

function fpm(e) {
  return `${Math.round(e.sinkFpm ?? 0)} fpm`;
}

function distance(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`;
}

function withArticle(name) {
  const word = String(name).toLowerCase();
  return `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
}

function listWords(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
