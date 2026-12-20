// Build the island's scenery from the places list: each place's kind says what stands there (a harbour
// town gets a quay and streets of houses, a lighthouse its tower, the volcano its lava) and its scenery
// keys say how big. Builders run in an order that lets later ones keep clear of earlier ones (houses keep
// off the quay, farms off the towns, trees off both). Anything that moves registers itself in
// group.userData.animated, and animateScenery(group, timeSec) moves it every frame.
import * as THREE from '../../../vendor/three.module.min.js';
import { buildCraterGlow } from './scenery/craterGlow.js';
import { buildFarmsteads } from './scenery/farmsteads.js';
import { buildForestTrees } from './scenery/forestTrees.js';
import { buildHarbourQuay } from './scenery/harbourQuay.js';
import { buildLighthouse } from './scenery/lighthouse.js';
import { buildRelayMast } from './scenery/relayMast.js';
import { buildShoreWreck } from './scenery/shoreWreck.js';
import { buildStoneBridge } from './scenery/stoneBridge.js';
import { buildTownHouses } from './scenery/townHouses.js';

const TOWN_KINDS = new Set(['harbour-town', 'town', 'village', 'hamlet']);

/** Landmarks first (they claim ground), then towns and farms, which keep off what was claimed. */
const FIRST_PASS = {
  'harbour-town': (place, world) => buildHarbourQuay(place, world),
  lighthouse: (place, world) => buildLighthouse(place, world),
  bridge: (place, world) => buildStoneBridge(place, world),
  mast: (place, world) => buildRelayMast(place, world),
  beach: (place, world) => buildShoreWreck(place, world),
  volcano: (place, world) => (place.scenery?.lavaGlow === false ? null : buildCraterGlow(place, world)),
};

/** Every place's scenery and the island's forests as one group; group.userData.animated lists what moves. */
export function buildScenery(places, world) {
  const group = new THREE.Group();
  group.name = 'kalderra-scenery';
  const claimed = [];
  const add = (object) => {
    if (!object) return;
    group.add(object);
    claimed.push(...(object.userData.footprints ?? []));
  };
  for (const place of places) add(FIRST_PASS[place.kind]?.(place, world));
  for (const place of places) {
    if (TOWN_KINDS.has(place.kind) && place.scenery?.houses) add(buildTownHouses(place, world, claimed.slice()));
  }
  for (const place of places) {
    if (place.kind === 'farms') add(buildFarmsteads(place, world, claimed.slice()));
  }
  add(buildForestTrees(world, claimed.slice()));

  const animated = [];
  group.traverse((object) => {
    for (const entry of object.userData.animated ?? []) animated.push(entry);
  });
  group.userData.animated = animated;
  group.userData.stats = sceneryStats(group);
  return group;
}

/** Turn the lighthouse beams, blink the mast lamps, flicker the lava and rock the moored boats. */
export function animateScenery(group, timeSec) {
  for (const a of group.userData.animated ?? []) {
    if (a.kind === 'spin') {
      a.object.rotation.y = a.phase + timeSec * a.radPerSec;
    } else if (a.kind === 'blink') {
      a.material.color.copy(timeSec % a.periodSec < a.periodSec * a.duty ? a.on : a.off);
    } else if (a.kind === 'glow') {
      const f = 1 + a.amp * (0.6 * Math.sin(timeSec * 2.1 * a.rate) + 0.4 * Math.sin(timeSec * 5.3 * a.rate + 1.7));
      a.material.color.copy(a.base).multiplyScalar(f);
    } else if (a.kind === 'bob') {
      const w = timeSec * 0.9 + a.phase;
      a.object.position.y = a.baseY + Math.sin(w) * a.amp;
      if (a.rollAmp) a.object.rotation.z = Math.sin(w * 0.8 + 0.6) * a.rollAmp;
      if (a.pitchAmp) a.object.rotation.x = Math.sin(w * 0.55) * a.pitchAmp;
    }
  }
}

/** Draw calls and triangles the scenery adds (instanced meshes count every instance). */
export function sceneryStats(group) {
  let drawCalls = 0;
  let triangles = 0;
  let lines = 0;
  group.traverse((object) => {
    if (!object.geometry) return;
    const g = object.geometry;
    const verts = g.index ? g.index.count : g.attributes.position?.count ?? 0;
    if (object.isLineSegments) {
      drawCalls += 1;
      lines += verts / 2;
      return;
    }
    if (!object.isMesh || verts === 0) return;
    drawCalls += 1;
    triangles += (verts / 3) * (object.isInstancedMesh ? object.count : 1);
  });
  return { drawCalls, triangles: Math.round(triangles), lines };
}
