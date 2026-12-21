// Builds the island once: flattens a pad under every airstrip, raises the terrain, lays the river, the
// lake and the sea, paints each runway, and stands the scenery on top. The same ground sampler the flight
// model lands on is exported here, so what is drawn and what is flown are one thing. The sky, the light
// and the ash plume are re-styled for each sortie's hour and plume stage.
import * as THREE from '../../../vendor/three.module.min.js';
import { KALDERRA, registerFlatPad, sampleGround, terrainHeightAt, buildTerrainMesh, buildRiverRibbon, buildWaterSheets } from '../../1-complete-flight-game/recognisableTerrain.js';
import { buildRunway, runwayRelative, lightApproachSlope } from '../../1-complete-flight-game/runwayAndTargetRings.js';
import { glidePathDegFor } from './targetMarkers.js';
import { KALDERRA_PALETTE, styleForSortie, buildSkyDome, lightSceneInStyle, buildAshPlume, shapeAshPlume } from '../../4-look-and-originality/terrainAndSkyInOneStyle.js';
import { buildScenery, animateScenery } from './buildScenery.js';
import { prepareSunShadows, aimSunShadows, followSunShadows } from './sunShadows.js';
import { dressSkyForFront, animateWeatherSky } from './weatherSky.js';

const STRIP_LIFT_M = 0.35;

/** The world every sortie flies in: scene, ground sampler, airfields with elevations, places, crater. */
export function buildWorld(content) {
  const scene = new THREE.Scene();
  const fields = content.AIRFIELDS.map((field) => ({ ...field, elevationM: registerFlatPad(field) }));
  const groundAt = (x, z) => {
    const ground = sampleGround(x, z);
    for (const field of fields) {
      if (Math.abs(x - field.x) > field.lengthM || Math.abs(z - field.z) > field.lengthM) continue;
      if (runwayRelative(field, x, z).onRunway) {
        ground.heightM = field.elevationM + STRIP_LIFT_M;
        ground.surface = field.surface;
        ground.runwayId = field.id;
        ground.water = false;
        break;
      }
    }
    return ground;
  };
  const volcano = KALDERRA.volcano;
  const crater = { x: volcano.x, z: volcano.z, rimM: terrainHeightAt(volcano.x + volcano.craterRadiusM, volcano.z) };
  const fieldById = (id) => fields.find((field) => field.id === id) ?? null;
  const placeById = (id) => content.PLACES.find((place) => place.id === id) ?? null;
  const pointOf = (id) => {
    const field = fieldById(id);
    if (field) return { id, name: field.name, x: field.x, z: field.z, groundM: field.elevationM, isField: true };
    const place = placeById(id);
    if (!place) return null;
    return { id, name: place.name, x: place.x, z: place.z, groundM: Math.max(0, terrainHeightAt(place.x, place.z)), isField: false };
  };
  const world = { scene, fields, places: content.PLACES, fieldById, placeById, pointOf, crater, groundAt, palette: KALDERRA_PALETTE, island: KALDERRA, styled: null };

  scene.add(buildTerrainMesh(KALDERRA_PALETTE), buildRiverRibbon(KALDERRA_PALETTE), buildWaterSheets(KALDERRA_PALETTE));
  world.runways = fields.map((field) => {
    const runway = buildRunway(field, KALDERRA_PALETTE);
    scene.add(runway);
    return runway;
  });
  world.scenery = buildScenery(content.PLACES, world);
  scene.add(world.scenery);
  prepareSunShadows(world);
  return world;
}

/** Dress the world for one sortie: the hour's sky and light pulled toward the plume stage's ash. */
export function styleWorldForSortie(world, timeOfDay, plumeStage) {
  const { scene } = world;
  if (world.styled) {
    scene.remove(world.styled.sky, world.styled.sun, world.styled.fill, world.styled.plume);
    world.styled.sky.geometry.dispose();
    world.styled.sky.material.dispose();
  }
  const style = styleForSortie(timeOfDay, plumeStage);
  const sky = buildSkyDome(style);
  const { sun, fill } = lightSceneInStyle(scene, style);
  const plume = buildAshPlume(world.crater, style);
  scene.add(sky, plume);
  world.styled = { style, sky, sun, fill, plume };
  aimSunShadows(world);
  dressSkyForFront(world, null);
  return style;
}

/** Per-frame world motion: the plume follows the ash clock, the sky follows the camera, scenery animates. */
export function animateWorld(world, clock, camera, timeSec) {
  if (world.styled) {
    if (clock) shapeAshPlume(world.styled.plume, clock.footprint, clock.ceilingM, timeSec);
    world.styled.sky.position.set(camera.position.x, 0, camera.position.z);
  }
  animateScenery(world.scenery, timeSec);
  animateWeatherSky(world, camera, timeSec);
  followSunShadows(world, camera);
  for (let i = 0; i < world.runways.length; i++) {
    const sock = world.runways[i].userData.windSock;
    if (sock && world.windDeg !== undefined) sock.rotation.y = ((world.fields[i].headingDeg - world.windDeg + 180) * Math.PI) / 180;
  }
  lightApproachSlopes(world, camera.position);
}

/**
 * Light every strip's slope lights for one eye point. The world lights them from the camera; in flight
 * the HUD lights them again from the aircraft's wheels, so the lamps and the HUD's glide path line agree.
 */
export function lightApproachSlopes(world, eye) {
  for (let i = 0; i < world.runways.length; i++) {
    const field = world.fields[i];
    lightApproachSlope(world.runways[i], field, eye.x, eye.y, eye.z, glidePathDegFor(world, field));
  }
}

/** Shade the ash that has reached the ground: fog closes in as the aircraft goes deeper into the plume. */
export function fogForAsh(world, ashDensity, glassVisibility) {
  if (!world.styled || !world.scene.fog) return;
  const { style } = world.styled;
  const fog = world.scene.fog;
  const thick = 1 - Math.min(0.85, ashDensity * 0.9);
  const want = style.fogFarM * thick * (0.55 + 0.45 * glassVisibility);
  fog.far += (want - fog.far) * 0.06;
  fog.near = Math.min(2600, fog.far * 0.2);
  // Clear air keeps the sky's haze; inside the plume the fog turns to the ash's own umber.
  FOG_TINT.copy(style.haze).lerp(style.ash, Math.min(0.85, ashDensity * 1.2));
  fog.color.lerp(FOG_TINT, 0.06);
}

const FOG_TINT = new THREE.Color();
