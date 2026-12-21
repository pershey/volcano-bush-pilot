// The stage: one 1280 x 800 picture, scaled as a whole to whatever window it is in, with the WebGL
// renderer and the camera behind the HUD. In flight the camera's view is shifted upward so the centre
// of the 3D picture sits in the open middle of the HUD, above the instrument row, and the aircraft and
// the runway are never hidden behind a panel. The hangar and the debrief shift it the same way, to
// the part of their layout that no board covers.
import * as THREE from '../../vendor/three.module.min.js';

export const STAGE_SIZE = { width: 1280, height: 800 };
const FLIGHT_LIFT_PX = 84;

/** Create the renderer and camera on a canvas and keep the stage element fitted to the window. */
export function createStageView(canvas, stageElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  renderer.setSize(STAGE_SIZE.width, STAGE_SIZE.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // One sun shadow map (see world/sunShadows.js): plain PCF keeps the edge firm but not jagged.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const camera = new THREE.PerspectiveCamera(56, STAGE_SIZE.width / STAGE_SIZE.height, 0.6, 70000);
  const view = { renderer, camera, scale: 1, framedFor: null };

  const fit = () => {
    const scale = Math.min(globalThis.innerWidth / STAGE_SIZE.width, globalThis.innerHeight / STAGE_SIZE.height);
    view.scale = scale;
    const left = Math.max(0, (globalThis.innerWidth - STAGE_SIZE.width * scale) / 2);
    const top = Math.max(0, (globalThis.innerHeight - STAGE_SIZE.height * scale) / 2);
    stageElement.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) scale(${scale.toFixed(4)})`;
  };
  globalThis.addEventListener('resize', fit);
  fit();
  view.fit = fit;
  return view;
}

// Where the centre of the 3D picture sits on the stage for each screen, in pixels right and down of
// the stage's own centre: up into the HUD's open middle in flight, down and right into the open
// floor of the hangar and the briefing beside their panels, between the two boards in the debrief.
const PICTURE_CENTRE = {
  flight: { right: 0, down: -FLIGHT_LIFT_PX },
  hangar: { right: 250, down: 178 },
  briefing: { right: 0, down: 0 },
  debrief: { right: 310, down: -236 },
};

/** Frame the 3D picture for a screen, so the aircraft stands in the open part of that screen's layout. */
export function frameViewFor(view, mode) {
  if (view.framedFor === mode) return;
  view.framedFor = mode;
  const centre = PICTURE_CENTRE[mode];
  if (centre && (centre.right !== 0 || centre.down !== 0)) view.camera.setViewOffset(STAGE_SIZE.width, STAGE_SIZE.height, -centre.right, -centre.down, STAGE_SIZE.width, STAGE_SIZE.height);
  else view.camera.clearViewOffset();
  view.camera.updateProjectionMatrix();
}

/** Draw one frame of a scene. */
export function renderStage(view, scene) {
  view.renderer.render(scene, view.camera);
}

/** A slow circle around a point, used behind the title, the hangar and the debrief. */
export function orbitCamera(camera, centre, radiusM, heightM, angleRad, lookUpM = 0) {
  camera.position.set(centre.x + Math.sin(angleRad) * radiusM, centre.y + heightM, centre.z + Math.cos(angleRad) * radiusM);
  camera.up.set(0, 1, 0);
  camera.lookAt(centre.x, centre.y + lookUpM, centre.z);
  if (Math.abs(camera.fov - 50) > 0.01) {
    camera.fov = 50;
    camera.updateProjectionMatrix();
  }
}
