// The inside of the cockpit: what the pilot sees of their own aircraft from the cockpit view. It is
// built once per airframe, rides on it, and is shown only while the camera sits at the pilot's eye.
// It draws; it never writes to the run.
//
// Everything is placed by where it should fall in the picture: a point is named by its spot on a
// 1280x800 frame and its distance ahead of the eye, in aircraft lengths, so the same cockpit reads the
// same on every airframe from 6.8 m to 12.8 m. All parts stay more than the camera's near distance
// (0.6 m) from the eye on the smallest aircraft. Static parts are baked into one vertex-coloured mesh;
// the stick, the throttle levers and the windscreen film are one mesh each (four draw calls in all).
import * as THREE from '../../../vendor/three.module.min.js';

const EYE_UP = 0.102; // cockpitViewPose: the eye in aircraft lengths
const EYE_AHEAD = 0.3;
const LOOK_DOWN = Math.atan(0.035);
const TAN_HALF = Math.tan((68 / 2) * (Math.PI / 180)); // half the vertical field of view, as a tangent
const HALF_H_PX = 400; // the reference frame is 1280x800
const CENTRE_Y_PX = 400 - 84; // stageView lifts the flight picture's centre 84 px into the HUD's open middle

// Where things sit, in pixels of the reference frame and lengths ahead of the eye.
const LIP = { py: 562, d: 0.13 }; // the padded lip of the glareshield, just over the instrument row
const COAMING_FRONT_D = 0.142;
const POST_LOW = { px: 146, py: 560, d: 0.132 };
const POST_HIGH = { px: 300, py: 138, d: 0.118 };
const STICK_X_PX = 640;
const THROTTLE_X_PX = 486;
const QUADRANT_DROP = -0.121; // the lever pivots, below the eye: the knobs ride just over the glareshield

/** Build the interior for an aircraft spec and hang it on the airframe. Returns the handle to show it with. */
export function buildCockpitInterior(spec, airframe) {
  const group = new THREE.Group();
  group.name = 'cockpit-interior';
  group.visible = false;
  airframe.add(group);
  const aircraft = spec ?? {};
  const length = aircraft.specs?.lengthM ?? aircraft.lengthM ?? 8;
  const build = aircraft.build ?? {};
  const colors = build.colors ?? { body: '#d8d2c2', trim: '#2b4c6f', wing: '#d8d2c2', cowl: '#3a3f44' };
  const twin = build.engines === 2;
  const at = seatFor(length);
  const L = length;
  const paint = palette(colors);

  // ---- Static: frame, glareshield, panel face, nose, quadrant, compass and mirror, baked as one mesh.
  const kit = [];
  buildFrame(kit, at, L, paint);
  buildGlareshield(kit, at, L, paint);
  buildNose(kit, at, L, paint, twin);
  buildQuadrantStatic(kit, at, L, paint, twin);
  buildCompassAndMirror(kit, at, L, paint);
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: new THREE.Color('#141414') });
  const shell = finish(new THREE.Mesh(bake(kit), lit), 'cockpit-shell');
  group.add(shell);

  // ---- The stick: pivots at the floor, the grip shows over the glareshield.
  const stickPivot = at(STICK_X_PX, 0, 0.118, -0.205);
  const stickTop = at(STICK_X_PX, 466, 0.112);
  const stickKit = [];
  buildStick(stickKit, stickTop.clone().sub(stickPivot), L, paint);
  const stick = finish(new THREE.Mesh(bake(stickKit), lit), 'cockpit-stick');
  stick.position.copy(stickPivot);
  group.add(stick);

  // ---- The throttle (two on a twin): levers on the centre quadrant, knobs over the glareshield.
  const throttleKit = [];
  const throttlePivot = at(THROTTLE_X_PX, 0, 0.125, QUADRANT_DROP);
  const leverLen = L * 0.086;
  const leverXs = twin ? [-L * 0.0045, L * 0.0045] : [0];
  for (const x of leverXs) buildLever(throttleKit, x, leverLen, L, paint.knobBlack, paint);
  const throttle = finish(new THREE.Mesh(bake(throttleKit), lit), 'cockpit-throttle');
  throttle.position.copy(throttlePivot);
  group.add(throttle);

  // ---- The windscreen film: ash frost or oil streaks once the glass is damaged.
  const film = new THREE.Mesh(buildFilm(at, L), new THREE.MeshBasicMaterial({ color: '#77706a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  finish(film, 'cockpit-film');
  film.visible = false;
  film.renderOrder = 2;
  group.add(film);

  // The parts of the outside airframe that sit around the eye (the nose engine's cowl, a twin's nose
  // cone) are hidden while the interior shows; the interior draws its own nose in their place.
  const hideable = [];
  const parts = airframe.userData?.parts;
  for (const engine of parts?.props ?? []) {
    if (engine.group.position.x !== 0) continue;
    for (const child of engine.group.children) if (child.isMesh && child.geometry?.type === 'CylinderGeometry') hideable.push(child);
  }
  for (const child of airframe.children) {
    if (child.isMesh && child.geometry?.type === 'ConeGeometry' && child.position.x === 0) hideable.push(child);
  }

  for (const child of airframe.children) {
    // The outside windscreen pane sits just ahead of the eye; from the seat it would cut across the coaming.
    if (child.isMesh && child.position.x === 0 && Math.abs(child.rotation.x + 0.5) < 1e-6 && child.position.z < -L * 0.25) hideable.push(child);
  }

  const interior = { group, spec, length: L, stick, throttle, film, hideable, saved: null, gluedFrame: -1, eyeLocal: new THREE.Vector3(0, L * EYE_UP, -L * EYE_AHEAD) };
  // The camera rig eases after the eye (a metre or so behind it at speed) and holds it 3.5 m over the
  // ground on the runway. Just before the interior is drawn, it is moved so its own eye point sits on
  // the camera, so the cockpit frames the picture the same way at any speed. Behind the debrief and the
  // hangar nothing calls showCockpitInterior: if the camera is far from the seat, the interior takes
  // itself down (from the next frame) and gives the outside nose back.
  const glue = (renderer, scene, camera) => {
    if (!group.visible) return;
    const frame = renderer.info?.render?.frame ?? -2;
    if (frame === interior.gluedFrame) return;
    interior.gluedFrame = frame;
    const offset = WORK.setFromMatrixPosition(camera.matrixWorld);
    airframe.worldToLocal(offset).sub(interior.eyeLocal);
    if (offset.length() > L * 0.7) {
      setShown(interior, false);
      return;
    }
    group.position.copy(offset);
    group.updateMatrixWorld(true);
  };
  for (const mesh of [shell, stick, throttle, film]) {
    mesh.onBeforeRender = glue;
    mesh.frustumCulled = false;
  }
  return interior;
}

/** Each frame: show the interior from the cockpit view only, and move what the controls move. */
export function showCockpitInterior(interior, run, fromCockpit, timeSec) {
  if (!interior) return;
  const shown = Boolean(fromCockpit);
  setShown(interior, shown);
  if (!shown || !run) return;
  const stickIn = run.stick ?? {};
  const pitch = clamp(stickIn.pitch ?? 0, -1, 1);
  const roll = clamp(stickIn.roll ?? 0, -1, 1);
  // Pull (nose up) brings the grip back toward the pilot; right roll leans it right.
  interior.stick.rotation.set(pitch * 0.11, 0, -roll * 0.16, 'ZXY');
  const throttle = clamp(run.flight?.throttle ?? stickIn.throttle ?? 0, 0, 1);
  // Idle sits back toward the pilot, full power forward.
  interior.throttle.rotation.x = 0.24 - throttle * 0.5;
  const visibility = run.flight?.mods?.visibility ?? 1;
  const dirt = clamp(1 - visibility, 0, 1);
  interior.film.visible = dirt > 0.01;
  if (interior.film.visible) {
    // Oil (the lower visibility) streaks brown; ash frosts grey.
    interior.film.material.opacity = Math.min(0.42, dirt * 0.72);
    interior.film.material.color.set(visibility < 0.5 ? '#4a3a26' : '#8a857c');
  }
}

// ------------------------------------------------------------------------------------------------
// Placement

/**
 * A point in airframe coordinates that the cockpit camera sees at pixel (px, py) of the reference
 * frame, d lengths ahead of the eye along the line of sight. Pass a number for absY (in lengths, from
 * the eye) to override the screen height with a fixed drop below the eye instead.
 */
function seatFor(L) {
  const cosA = Math.cos(LOOK_DOWN);
  const sinA = Math.sin(LOOK_DOWN);
  return (px, py, d, dropFromEye) => {
    const dist = d * L;
    const xc = ((px - 640) / HALF_H_PX) * TAN_HALF * dist;
    const yc = (-(py - CENTRE_Y_PX) / HALF_H_PX) * TAN_HALF * dist;
    // camera forward (0, -sinA, -cosA), up (0, cosA, -sinA)
    const out = new THREE.Vector3(xc, L * EYE_UP + yc * cosA - dist * sinA, -L * EYE_AHEAD - yc * sinA - dist * cosA);
    if (dropFromEye !== undefined) out.y = L * (EYE_UP + dropFromEye);
    return out;
  };
}

function palette(colors) {
  const body = new THREE.Color(colors.body);
  const trim = new THREE.Color(colors.trim);
  const cowl = new THREE.Color(colors.cowl);
  const interior = new THREE.Color('#41443f').lerp(body, 0.12);
  return {
    body,
    bodyShade: body.clone().multiplyScalar(0.82),
    seam: body.clone().multiplyScalar(0.42),
    trim,
    cowl: cowl.clone().lerp(body, 0.12),
    frame: body.clone().multiplyScalar(0.72).lerp(new THREE.Color('#3a3d3a'), 0.35),
    interior,
    lining: interior.clone().lerp(new THREE.Color('#8b8a80'), 0.25),
    coaming: new THREE.Color('#23262a'),
    leather: new THREE.Color('#3d3128'),
    panel: new THREE.Color('#2b302f'),
    metal: new THREE.Color('#a9afb0'),
    rivet: body.clone().lerp(new THREE.Color('#cfd4d4'), 0.55).multiplyScalar(0.92),
    darkMetal: new THREE.Color('#4a4f52'),
    knobBlack: new THREE.Color('#151617'),
    knobBlue: new THREE.Color('#2d5fa8'),
    knobRed: new THREE.Color('#b8262a'),
    rubber: new THREE.Color('#1b1c1d'),
    button: new THREE.Color('#c8322b'),
    card: new THREE.Color('#e9e1c9'),
    glass: new THREE.Color('#9fb6c2'),
  };
}

// ------------------------------------------------------------------------------------------------
// Parts

function buildFrame(kit, at, L, paint) {
  const width = L * 0.0036;
  const depth = L * 0.006;
  for (const side of [-1, 1]) {
    const low = at(POST_LOW.px, POST_LOW.py, POST_LOW.d);
    low.x = side * Math.abs(low.x);
    const high = at(POST_HIGH.px, POST_HIGH.py, POST_HIGH.d);
    high.x = side * Math.abs(high.x);
    beam(kit, low, high, width, depth, paint.frame, X_AXIS);
    // The side wall and the canopy sill outside the post (mostly under the HUD's side panels).
    const farLow = at(-500, 900, POST_LOW.d);
    const farHigh = at(-500, -200, POST_HIGH.d);
    const roofEdge = at(POST_HIGH.px, -200, POST_HIGH.d);
    const sill = at(-500, POST_LOW.py + 40, POST_LOW.d);
    const lowEdge = at(POST_LOW.px, 900, POST_LOW.d);
    for (const p of [farLow, farHigh, roofEdge, sill, lowEdge]) p.x = side * Math.abs(p.x);
    const behind = (p) => p.clone().add(new THREE.Vector3(0, 0, L * 0.004));
    polygon(kit, side < 0 ? [behind(lowEdge), behind(low), behind(high), behind(roofEdge), behind(farHigh), behind(farLow)] : [behind(farLow), behind(farHigh), behind(roofEdge), behind(high), behind(low), behind(lowEdge)], paint.interior);
    // A grab handle on the post, and the sill's edge in the trim colour.
    const handleA = low.clone().lerp(high, 0.55).add(new THREE.Vector3(-side * L * 0.004, 0, L * 0.003));
    const handleB = low.clone().lerp(high, 0.75).add(new THREE.Vector3(-side * L * 0.004, 0, L * 0.003));
    beam(kit, handleA, handleB, L * 0.0016, L * 0.0016, paint.darkMetal, Z_AXIS);
    const sillA = at(-200, POST_LOW.py + 8, POST_LOW.d - 0.004);
    sillA.x = side * Math.abs(sillA.x);
    beam(kit, sillA, low.clone().add(new THREE.Vector3(0, -L * 0.002, L * 0.002)), L * 0.004, L * 0.004, paint.trim, Y_AXIS);
  }
  // The top bow, and the roof lining above it.
  const left = at(POST_HIGH.px, POST_HIGH.py, POST_HIGH.d);
  const right = left.clone();
  right.x = -left.x;
  beam(kit, left.clone().add(new THREE.Vector3(-L * 0.003, 0, 0)), right.clone().add(new THREE.Vector3(L * 0.003, 0, 0)), L * 0.0032, L * 0.006, paint.frame, Z_AXIS);
  const roofA = at(-500, -200, POST_HIGH.d);
  const roofB = roofA.clone();
  roofB.x = -roofA.x;
  const bowL = left.clone();
  bowL.x = roofA.x;
  const bowR = bowL.clone();
  bowR.x = -bowL.x;
  const back = new THREE.Vector3(0, 0, L * 0.004);
  polygon(kit, [bowL.clone().add(back), bowR.clone().add(back), roofB.clone().add(back), roofA.clone().add(back)], paint.lining);
  // A seam strip across the lining, so it reads as a panel and not as a wall.
  const seamA = at(POST_HIGH.px, POST_HIGH.py - 52, POST_HIGH.d - 0.002);
  const seamB = seamA.clone();
  seamB.x = -seamA.x;
  beam(kit, seamA.add(back), seamB.add(back), L * 0.0012, L * 0.001, paint.interior, Z_AXIS);
}

function buildGlareshield(kit, at, L, paint) {
  const lip = at(640, LIP.py, LIP.d);
  const halfW = Math.abs(at(POST_LOW.px - 10, LIP.py, LIP.d).x);
  const frontZ = -L * (EYE_AHEAD + COAMING_FRONT_D);
  // The coaming top: matte, from the lip forward to the cowl.
  const depth = lip.z - frontZ;
  block(kit, halfW * 2, L * 0.006, depth, paint.coaming, new THREE.Vector3(0, lip.y - L * 0.003, (lip.z + frontZ) / 2));
  // A trim-coloured strip where the coaming meets the cowl.
  block(kit, halfW * 1.6, L * 0.0016, L * 0.0026, paint.trim, new THREE.Vector3(0, lip.y + L * 0.0004, frontZ + L * 0.0013));
  // The padded lip the instrument row hangs from.
  cylinderAlongX(kit, L * 0.0033, halfW * 2, paint.leather, new THREE.Vector3(0, lip.y - L * 0.0015, lip.z + L * 0.001), 7);
  // The panel face: the instruments sit in it, and it shows between them.
  block(kit, halfW * 2.4, L * 0.12, L * 0.004, paint.panel, new THREE.Vector3(0, lip.y - L * 0.063, lip.z + L * 0.004));
}

function buildNose(kit, at, L, paint, twin) {
  const rearD = COAMING_FRONT_D - 0.002;
  const frontD = twin ? 0.205 : 0.166;
  const rear = at(640, LIP.py - 13, rearD);
  const front = at(640, twin ? 478 : 470, frontD);
  const width = L * (twin ? 0.112 : 0.13);
  const thick = L * 0.012;
  // The top panel: its upper face runs from rear to front.
  const basis = panelBasis(rear, front);
  const lower = (p) => p.clone().addScaledVector(basis.up, -thick / 2);
  beam(kit, lower(rear), lower(front), width, thick, paint.body, X_AXIS);
  const on = (s, x, w, len, h, color, rise = 0) => {
    const centre = rear.clone().lerp(front, s).addScaledVector(basis.across, x).addScaledVector(basis.up, h / 2 + rise);
    orientedBlock(kit, w, len, h, color, centre, basis);
  };
  const len = rear.distanceTo(front);
  // The cheeks fall away from the top panel's edges, so the nose reads round rather than flat.
  for (const side of [-1, 1]) {
    const edgeRear = rear.clone().addScaledVector(basis.across, side * width * 0.5);
    const edgeFront = front.clone().addScaledVector(basis.across, side * width * (twin ? 0.36 : 0.5));
    const outRear = edgeRear.clone().add(new THREE.Vector3(side * L * 0.028, -L * 0.03, 0));
    const outFront = edgeFront.clone().add(new THREE.Vector3(side * L * (twin ? 0.018 : 0.028), -L * 0.03, 0));
    polygon(kit, side < 0 ? [edgeRear, edgeFront, outFront, outRear] : [edgeRear, outRear, outFront, edgeFront], paint.bodyShade);
  }
  // A stripe in the trim colour down the middle.
  on(0.5, 0, L * 0.017, len, L * 0.0008, paint.trim);
  // Panel joints across the cowl and along each shoulder, with rivet rows on them.
  for (const s of [0.3, 0.68]) {
    on(s, 0, width * 0.98, L * 0.0014, L * 0.0009, paint.seam, L * 0.0002);
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      on(s + 0.035, i * width * 0.088, L * 0.0021, L * 0.0021, L * 0.0013, paint.rivet);
    }
  }
  for (const side of [-1, 1]) {
    on(0.5, side * width * 0.42, L * 0.0012, len, L * 0.0009, paint.seam, L * 0.0002);
    for (let i = 0; i < 7; i++) on(0.08 + i * 0.14, side * width * 0.455, L * 0.0019, L * 0.0019, L * 0.0012, paint.rivet);
  }
  // An inspection hatch with two latches on the left of the stripe.
  const hx = -width * 0.22;
  on(0.42, hx - L * 0.014, L * 0.0012, len * 0.18, L * 0.0009, paint.seam, L * 0.0002);
  on(0.42, hx + L * 0.014, L * 0.0012, len * 0.18, L * 0.0009, paint.seam, L * 0.0002);
  on(0.33, hx, L * 0.029, L * 0.0012, L * 0.0009, paint.seam, L * 0.0002);
  on(0.51, hx, L * 0.029, L * 0.0012, L * 0.0009, paint.seam, L * 0.0002);
  on(0.36, hx, L * 0.006, L * 0.0026, L * 0.0016, paint.metal);
  on(0.48, hx, L * 0.006, L * 0.0026, L * 0.0016, paint.metal);
  // The fuel filler cap on the right, with its dark gasket ring and a wing-nut bar.
  const capAt = rear.clone().lerp(front, twin ? 0.62 : 0.55).addScaledVector(basis.across, width * 0.26).addScaledVector(basis.up, L * 0.0008);
  orientedCylinder(kit, L * 0.0088, L * 0.0012, paint.darkMetal, capAt, basis, 10);
  orientedCylinder(kit, L * 0.0066, L * 0.0026, paint.metal, capAt.clone().addScaledVector(basis.up, L * 0.0016), basis, 10);
  orientedBlock(kit, L * 0.0105, L * 0.0016, L * 0.002, paint.darkMetal, capAt.clone().addScaledVector(basis.up, L * 0.0035), basis);
  if (twin) {
    // A twin's nose ends in a rounded tip with a landing light; there is no engine in front of the pilot.
    const tip = front.clone().add(new THREE.Vector3(0, -L * 0.012, -L * 0.012));
    beam(kit, lower(front), tip, width * 0.62, thick * 1.3, paint.bodyShade, X_AXIS);
    block(kit, L * 0.012, L * 0.006, L * 0.002, paint.glass, tip.clone().add(new THREE.Vector3(0, L * 0.002, -L * 0.006)));
  } else {
    // The cowl's front ring in the cowl colour, with the exhaust stacks showing at each side.
    const ringAt = front.clone().add(new THREE.Vector3(0, -L * 0.006, -L * 0.004));
    block(kit, width * 1.06, L * 0.016, L * 0.008, paint.cowl, ringAt);
    block(kit, width * 0.5, L * 0.0024, L * 0.0084, paint.seam, ringAt.clone().add(new THREE.Vector3(0, L * 0.0081, 0)));
    for (const side of [-1, 1]) {
      const root = rear.clone().lerp(front, 0.62).add(new THREE.Vector3(side * width * 0.54, -L * 0.006, 0));
      const tipEnd = root.clone().add(new THREE.Vector3(side * L * 0.012, -L * 0.004, L * 0.012));
      beam(kit, root, tipEnd, L * 0.005, L * 0.005, paint.darkMetal, Y_AXIS);
    }
  }
}

function buildQuadrantStatic(kit, at, L, paint, twin) {
  const pivot = at(THROTTLE_X_PX, 0, 0.125, QUADRANT_DROP);
  const len = L * 0.086;
  // The other levers on the quadrant stay where the pilot set them: propeller (blue) and mixture (red).
  const fixed = twin ? [[L * 0.0135, paint.knobBlue]] : [[L * 0.009, paint.knobBlue], [L * 0.018, paint.knobRed]];
  for (const [x, color] of fixed) {
    const lever = [];
    buildLever(lever, x, len, L, color, paint);
    const m = new THREE.Matrix4().makeRotationX(-0.06).setPosition(pivot);
    for (const piece of lever) piece.matrix.premultiply(m);
    kit.push(...lever);
  }
}

function buildCompassAndMirror(kit, at, L, paint) {
  // The magnetic compass hangs from the middle of the top bow on a short bracket.
  const bow = at(640, POST_HIGH.py, POST_HIGH.d);
  const body = at(640, 170, POST_HIGH.d - 0.004);
  beam(kit, bow, body.clone().add(new THREE.Vector3(0, L * 0.004, 0)), L * 0.0022, L * 0.0022, paint.darkMetal, Z_AXIS);
  block(kit, L * 0.013, L * 0.0085, L * 0.009, paint.rubber, body);
  // The card behind its window, with the lubber line.
  block(kit, L * 0.0092, L * 0.0048, L * 0.0008, paint.card, body.clone().add(new THREE.Vector3(0, -L * 0.0002, L * 0.0047)));
  block(kit, L * 0.0006, L * 0.0058, L * 0.0009, paint.knobRed, body.clone().add(new THREE.Vector3(0, -L * 0.0002, L * 0.0053)));
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    block(kit, L * 0.00035, L * (i % 3 === 0 ? 0.002 : 0.0012), L * 0.0004, paint.rubber, body.clone().add(new THREE.Vector3(i * L * 0.0013, L * 0.0008, L * 0.0053)));
  }
  // A small mirror on the bow, left of the compass.
  const mirrorAt = at(468, 162, POST_HIGH.d - 0.004);
  const mirrorRoot = at(468, POST_HIGH.py, POST_HIGH.d);
  beam(kit, mirrorRoot, mirrorAt.clone().add(new THREE.Vector3(0, L * 0.003, 0)), L * 0.0015, L * 0.0015, paint.darkMetal, Z_AXIS);
  block(kit, L * 0.021, L * 0.0075, L * 0.0016, paint.rubber, mirrorAt);
  block(kit, L * 0.0192, L * 0.0058, L * 0.0006, paint.glass, mirrorAt.clone().add(new THREE.Vector3(0, 0, L * 0.0011)));
}

function buildStick(kit, top, L, paint) {
  // Shaft from the floor, a boot ring, a rubber grip with a trim band and the red button.
  const shaftTop = top.clone().multiplyScalar(0.82);
  beam(kit, new THREE.Vector3(), shaftTop, L * 0.0052, L * 0.0052, paint.darkMetal, X_AXIS);
  const grip = top.clone().multiplyScalar(0.91);
  const dir = top.clone().normalize();
  const gripLen = top.length() * 0.2;
  beam(kit, grip.clone().addScaledVector(dir, -gripLen / 2), grip.clone().addScaledVector(dir, gripLen / 2), L * 0.0105, L * 0.0115, paint.rubber, X_AXIS);
  beam(kit, shaftTop.clone().addScaledVector(dir, -L * 0.001), shaftTop.clone().addScaledVector(dir, L * 0.003), L * 0.0118, L * 0.0128, paint.trim, X_AXIS);
  for (let i = 1; i <= 3; i++) {
    const ridge = grip.clone().addScaledVector(dir, -gripLen / 2 + (gripLen * i) / 4.4);
    beam(kit, ridge, ridge.clone().addScaledVector(dir, L * 0.0012), L * 0.0112, L * 0.0122, paint.knobBlack, X_AXIS);
  }
  const head = top.clone().addScaledVector(dir, L * 0.0005);
  beam(kit, head, head.clone().addScaledVector(dir, L * 0.0026), L * 0.0046, L * 0.0046, paint.button, X_AXIS);
  // A trigger guard on the front of the grip.
  const guard = grip.clone().addScaledVector(dir, gripLen * 0.15).add(new THREE.Vector3(0, 0, -L * 0.0068));
  beam(kit, guard, guard.clone().addScaledVector(dir, L * 0.006), L * 0.0036, L * 0.0018, paint.darkMetal, X_AXIS);
}

function buildLever(kit, x, len, L, knob, paint) {
  // Built standing straight up from the pivot; the mesh or the matrix leans it.
  const base = new THREE.Vector3(x, 0, 0);
  const tip = new THREE.Vector3(x, len, 0);
  beam(kit, base, tip.clone().add(new THREE.Vector3(0, -L * 0.005, 0)), L * 0.0022, L * 0.0034, paint.metal, X_AXIS);
  block(kit, L * 0.0062, L * 0.0085, L * 0.0085, knob, tip.clone().add(new THREE.Vector3(0, -L * 0.001, 0)));
  block(kit, L * 0.0066, L * 0.0012, L * 0.009, knob.clone().multiplyScalar(1.6).addScalar(0.04), tip.clone().add(new THREE.Vector3(0, L * 0.0032, 0)));
}

function buildFilm(at, L) {
  // A base veil over the whole windscreen and streaks that run back and up with the airflow; the
  // streaks overlap the veil, so they read darker. Fixed positions: the same glass every time.
  const d = 0.124;
  const quads = [];
  const veil = [at(POST_LOW.px, POST_LOW.py - 4, d), at(1280 - POST_LOW.px, POST_LOW.py - 4, d), at(1280 - POST_HIGH.px, POST_HIGH.py + 6, d), at(POST_HIGH.px, POST_HIGH.py + 6, d)];
  quads.push(veil);
  // Denser along the bottom of the glass, where ash and oil gather.
  quads.push([at(200, 556, d), at(1080, 556, d), at(1060, 470, d), at(220, 470, d)]);
  const streaks = [[300, 520, 360, 300, 16], [430, 540, 470, 250, 10], [520, 548, 560, 380, 22], [700, 548, 730, 330, 14], [820, 540, 880, 270, 18], [960, 520, 990, 360, 12], [610, 550, 620, 460, 26]];
  for (const [x0, y0, x1, y1, w] of streaks) quads.push([at(x0 - w, y0, d), at(x0 + w, y0, d), at(x1 + w * 0.3, y1, d), at(x1 - w * 0.3, y1, d)]);
  const positions = [];
  for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) positions.push(q[i].x, q[i].y, q[i].z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// ------------------------------------------------------------------------------------------------
// Showing and hiding

function setShown(interior, shown) {
  if (interior.group.visible === shown && (shown ? interior.saved !== null : interior.saved === null)) return;
  interior.group.visible = shown;
  if (shown && interior.saved === null) {
    interior.saved = interior.hideable.map((part) => part.visible);
    for (const part of interior.hideable) part.visible = false;
  } else if (!shown && interior.saved !== null) {
    interior.hideable.forEach((part, i) => {
      part.visible = interior.saved[i];
    });
    interior.saved = null;
  }
}

// ------------------------------------------------------------------------------------------------
// Geometry kit: pieces are collected as (geometry, matrix, colour) and baked into one geometry.

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const WORK = new THREE.Vector3();

function block(kit, w, h, d, color, at) {
  kit.push({ geometry: new THREE.BoxGeometry(w, h, d), matrix: new THREE.Matrix4().setPosition(at), color });
}

/** A box from a to b (its length), w wide along the hint direction and t thick across both. */
function beam(kit, a, b, w, t, color, hint) {
  const dir = b.clone().sub(a);
  const length = dir.length();
  if (length < 1e-6) return;
  dir.divideScalar(length);
  const across = hint.clone().addScaledVector(dir, -hint.dot(dir));
  if (across.lengthSq() < 1e-8) across.set(1, 0, 0).addScaledVector(dir, -dir.x);
  across.normalize();
  const third = new THREE.Vector3().crossVectors(across, dir).normalize();
  const m = new THREE.Matrix4().makeBasis(across, dir, third).setPosition(a.clone().add(b).multiplyScalar(0.5));
  kit.push({ geometry: new THREE.BoxGeometry(w, length, t), matrix: m, color });
}

/** The basis of a panel running from rear to front: along (its length), across (x) and up (its normal). */
function panelBasis(rear, front) {
  const along = front.clone().sub(rear).normalize();
  const across = X_AXIS.clone().addScaledVector(along, -along.x).normalize();
  const up = new THREE.Vector3().crossVectors(along, across).normalize();
  if (up.y < 0) up.negate();
  return { along, across, up };
}

function orientedBlock(kit, w, len, h, color, centre, basis) {
  const m = new THREE.Matrix4().makeBasis(basis.across, basis.up, basis.along.clone().negate()).setPosition(centre);
  kit.push({ geometry: new THREE.BoxGeometry(w, h, len), matrix: m, color });
}

function orientedCylinder(kit, r, h, color, centre, basis, segments) {
  const m = new THREE.Matrix4().makeBasis(basis.across, basis.up, basis.along.clone().negate()).setPosition(centre);
  kit.push({ geometry: new THREE.CylinderGeometry(r, r, h, segments), matrix: m, color });
}

function cylinderAlongX(kit, r, len, color, at, segments) {
  const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(at);
  kit.push({ geometry: new THREE.CylinderGeometry(r, r, len, segments), matrix: m, color });
}

/** A flat convex polygon (points in order), facing whichever way its winding says. */
function polygon(kit, points, color) {
  const positions = [];
  for (let i = 1; i < points.length - 1; i++) for (const p of [points[0], points[i], points[i + 1]]) positions.push(p.x, p.y, p.z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  kit.push({ geometry, matrix: new THREE.Matrix4(), color, doubleSided: true });
}

function bake(kit) {
  const positions = [];
  const normals = [];
  const colors = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  for (const piece of kit) {
    const g = piece.geometry.index ? piece.geometry.toNonIndexed() : piece.geometry;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    normalMatrix.getNormalMatrix(piece.matrix);
    const emit = (i) => {
      v.fromBufferAttribute(pos, i).applyMatrix4(piece.matrix);
      n.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
      positions.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
      colors.push(piece.color.r, piece.color.g, piece.color.b);
    };
    for (let i = 0; i < pos.count; i++) emit(i);
    if (piece.doubleSided) {
      // The back of a flat panel, wound the other way, so it shows from either side.
      for (let i = 0; i < pos.count; i += 3) {
        for (const k of [0, 2, 1]) {
          v.fromBufferAttribute(pos, i + k).applyMatrix4(piece.matrix);
          n.fromBufferAttribute(nor, i + k).applyMatrix3(normalMatrix).normalize().negate();
          positions.push(v.x, v.y, v.z);
          normals.push(n.x, n.y, n.z);
          colors.push(piece.color.r, piece.color.g, piece.color.b);
        }
      }
    }
    g.dispose();
    if (g !== piece.geometry) piece.geometry.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

function finish(mesh, name) {
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
