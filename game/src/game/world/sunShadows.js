// Sun shadows. The world calls these four at fixed moments: once when the island is built, each time
// the sky and the sun are re-styled for a sortie, each time an airframe is built, and once a frame.
//
// Only what flies casts: the aircraft (and its wreck). The island, the strips, the water and the
// scenery receive. One small shadow box follows the aircraft along the sun's ray, so the aircraft and
// its shadow on the ground are always inside it however high it flies, and the 2048 map stays sharp
// (about 2.5 cm a texel). Nothing on the ground casts, so no shadow is ever cut off at the box's edge,
// and only the airframe can shade itself, which keeps acne off everything else.
import * as THREE from '../../../vendor/three.module.min.js';
import { sunShadowReachM } from '../../4-look-and-originality/weatherAndDamageYouCanSee.js';

const MAP_SIZE = 2048;
const HALF_BOX_M = 26; // half the box's width across the sun's ray: the largest span with room for a wreck
const ABOVE_M = 40; // how far up-sun of the focus the box starts
const MAX_RAY_M = 7000; // past this the shadow is a speck on the ground: the box stops growing
const BIAS_M = 0.03; // depth bias in metres, turned into the box's depth units each frame
const NORMAL_BIAS_M = 0.035; // about 1.4 texels along the surface normal: no acne on the airframe's flat faces

const TEXEL_M = (2 * HALF_BOX_M) / MAP_SIZE;
const ORIGIN = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const basis = new THREE.Matrix4();
const across = new THREE.Vector3();
const upward = new THREE.Vector3();
const focus = new THREE.Vector3();
const ahead = new THREE.Vector3();

/** Once, after the island is built: mark what receives and what casts a shadow. */
export function prepareSunShadows(world) {
  world.scene.traverse((object) => {
    if (!object.isMesh) return;
    // The ground, the strips, the water and the scenery take the aircraft's shadow; none of them casts.
    object.castShadow = false;
    object.receiveShadow = receives(object);
  });
}

/** After the sun is re-made for a sortie's hour: make that sun the shadow caster. */
export function aimSunShadows(world) {
  const sun = world.styled?.sun;
  if (!sun) return;
  sun.castShadow = true;
  const shadow = sun.shadow;
  shadow.mapSize.set(MAP_SIZE, MAP_SIZE);
  shadow.radius = 1;
  shadow.normalBias = NORMAL_BIAS_M;
  const cam = shadow.camera;
  cam.left = -HALF_BOX_M;
  cam.right = HALF_BOX_M;
  cam.top = HALF_BOX_M;
  cam.bottom = -HALF_BOX_M;
  cam.near = 0.5;
  cam.far = ABOVE_M + 400;
  cam.updateProjectionMatrix();
  shadow.bias = -BIAS_M / (cam.far - cam.near);
  // The light keeps its own direction; position and target move together with the focus each frame.
  world.sunShadowRay = world.styled.style.sunDirection.clone().normalize();
  basis.lookAt(world.sunShadowRay, ORIGIN, WORLD_UP);
  world.sunShadowAcross = new THREE.Vector3().setFromMatrixColumn(basis, 0);
  world.sunShadowUp = new THREE.Vector3().setFromMatrixColumn(basis, 1);
  world.sunShadowFarM = -1;
}

/** Each time an airframe (or anything else that flies) is built: let it cast and receive shadows. */
export function castShadowsFrom(object) {
  if (!object) return;
  object.traverse((part) => {
    if (!part.isMesh) return;
    const glow = part.material?.isMeshBasicMaterial || part.material?.transparent;
    // The propeller's blur disc and the lamps are light, not solid: they neither cast nor take a shadow.
    part.castShadow = !glow;
    part.receiveShadow = !glow;
  });
}

/** Once a frame: keep the shadowed part of the world around world.shadowFocus (or the camera). */
export function followSunShadows(world, camera) {
  const sun = world.styled?.sun;
  const ray = world.sunShadowRay;
  if (!sun || !sun.castShadow || !ray) return;
  if (world.shadowFocus) focus.copy(world.shadowFocus);
  else focus.copy(camera.position).add(camera.getWorldDirection(ahead).multiplyScalar(30));

  // Snap the box to whole texels across the sun's ray, so the shadow's edge does not crawl as it moves.
  const a = focus.dot(world.sunShadowAcross);
  const b = focus.dot(world.sunShadowUp);
  focus.addScaledVector(world.sunShadowAcross, Math.round(a / TEXEL_M) * TEXEL_M - a);
  focus.addScaledVector(world.sunShadowUp, Math.round(b / TEXEL_M) * TEXEL_M - b);

  sun.target.position.copy(focus);
  sun.target.updateMatrixWorld();
  sun.position.copy(focus).addScaledVector(ray, ABOVE_M);

  // Deep enough to reach the ground under the sun's ray from this height, and no deeper, so the
  // depth bias stays a few centimetres whether the aircraft is parked or high over the island.
  const heightM = Math.max(0, focus.y - world.groundAt(focus.x, focus.z).heightM);
  const rayM = sunShadowReachM(heightM, ray.y, MAX_RAY_M);
  const farM = Math.ceil((ABOVE_M + HALF_BOX_M + rayM) / 20) * 20;
  if (farM !== world.sunShadowFarM) {
    world.sunShadowFarM = farM;
    const cam = sun.shadow.camera;
    cam.far = farM;
    cam.updateProjectionMatrix();
    sun.shadow.bias = -BIAS_M / (cam.far - cam.near);
  }
}

/** Solid, lit surfaces take shadows; glowing lamps, lines and see-through veils do not. */
function receives(object) {
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  return materials.every((material) => material && !material.isMeshBasicMaterial && !material.isShaderMaterial && !material.isPointsMaterial && !material.transparent);
}
