// An aircraft that looks built. Each airframe is assembled from the parts its build sheet lists:
// fuselage frames, a cowl with exhaust stacks, a wing with rib tapes and separate ailerons and flaps,
// lift struts, a tailplane with a hinged elevator, a fin and rudder, sprung gear legs with tyres, a
// propeller that blurs with the revs, and red, green and white navigation lights. The control surfaces
// move with the stick, so the model shows what the pilot is doing. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

/** Assemble one aircraft from its spec and build sheet. Nose points down -z, right wing is +x. */
export function buildAirframe(aircraft) {
  const { specs, build } = aircraft;
  const length = specs.lengthM;
  const span = specs.spanM;
  const chord = specs.wingAreaM2 / span;
  const paint = {
    body: new THREE.MeshLambertMaterial({ color: build.colors.body, flatShading: true }),
    trim: new THREE.MeshLambertMaterial({ color: build.colors.trim, flatShading: true }),
    wing: new THREE.MeshLambertMaterial({ color: build.colors.wing, flatShading: true }),
    cowl: new THREE.MeshLambertMaterial({ color: build.colors.cowl, flatShading: true }),
    glass: new THREE.MeshLambertMaterial({ color: '#27414d', flatShading: true }),
    tyre: new THREE.MeshLambertMaterial({ color: '#1c1c1e', flatShading: true }),
    metal: new THREE.MeshLambertMaterial({ color: '#9aa2a6', flatShading: true }),
  };
  const group = new THREE.Group();
  group.name = `airframe-${aircraft.id}`;
  const parts = {};
  const bodyWidth = length * 0.15;
  const bodyHeight = length * 0.17;

  // Fuselage: cabin box, tapered tail cone, three visible frames and a trim stripe down each side.
  const cabin = box(bodyWidth, bodyHeight, length * 0.42, paint.body);
  cabin.position.set(0, 0, -length * 0.08);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(bodyWidth * 0.2, bodyWidth * 0.56, length * 0.5, 6), paint.body);
  tail.rotation.x = -Math.PI / 2;
  tail.rotation.y = Math.PI / 6;
  tail.position.set(0, bodyHeight * 0.1, length * 0.37);
  tail.scale.set(1, 1, bodyHeight / bodyWidth);
  group.add(cabin, tail);
  for (const z of [-0.2, -0.02, 0.12]) {
    const frame = box(bodyWidth * 1.03, bodyHeight * 1.03, length * 0.012, paint.metal);
    frame.position.set(0, 0, length * z);
    group.add(frame);
  }
  for (const side of [-1, 1]) {
    const stripe = box(length * 0.006, bodyHeight * 0.16, length * 0.6, paint.trim);
    stripe.position.set(side * bodyWidth * 0.51, -bodyHeight * 0.05, length * 0.02);
    const window = box(length * 0.006, bodyHeight * 0.36, length * 0.2, paint.glass);
    window.position.set(side * bodyWidth * 0.515, bodyHeight * 0.22, -length * 0.12);
    group.add(stripe, window);
  }
  const windscreen = box(bodyWidth * 0.92, bodyHeight * 0.4, length * 0.02, paint.glass);
  windscreen.position.set(0, bodyHeight * 0.24, -length * 0.292);
  windscreen.rotation.x = -0.5;
  group.add(windscreen);

  // Powerplants: one on the nose, or one on each wing.
  const wingY = build.wing === 'low' ? -bodyHeight * 0.38 : build.wing === 'parasol' ? bodyHeight * 0.95 : bodyHeight * 0.52;
  const wingZ = -length * 0.1;
  parts.props = [];
  const enginesAt = build.engines === 2 ? [[-span * 0.2, wingY - chord * 0.04, wingZ - chord * 0.55], [span * 0.2, wingY - chord * 0.04, wingZ - chord * 0.55]] : [[0, 0, -length * 0.36]];
  for (const [x, y, z] of enginesAt) {
    const engine = buildEngine(length, bodyWidth * (build.engines === 2 ? 0.62 : 0.94), build.propBlades, paint);
    engine.group.position.set(x, y, z);
    group.add(engine.group);
    parts.props.push(engine);
  }
  if (build.engines === 2) {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(bodyWidth * 0.62, length * 0.2, 6), paint.body);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, -bodyHeight * 0.05, -length * 0.39);
    group.add(nose);
  }

  // Wing: two panels with a little dihedral, rib tapes, and hinged ailerons and flaps.
  for (const side of [-1, 1]) {
    const panel = new THREE.Group();
    panel.position.set(0, wingY, wingZ);
    panel.rotation.z = side * (build.wing === 'low' ? 0.075 : 0.03);
    const skin = box(span / 2, chord * 0.11, chord * 0.72, paint.wing);
    skin.position.set((side * span) / 4, 0, -chord * 0.08);
    panel.add(skin);
    for (let rib = 1; rib <= 6; rib++) {
      const tape = box(span * 0.006, chord * 0.118, chord * 0.72, paint.metal);
      tape.position.set(side * (span / 2) * (rib / 6.5), 0, -chord * 0.08);
      panel.add(tape);
    }
    const tip = box(span * 0.02, chord * 0.12, chord * 0.74, paint.trim);
    tip.position.set(side * span * 0.495, 0, -chord * 0.08);
    panel.add(tip);
    const aileron = hinged(span * 0.2, chord * 0.07, chord * 0.26, paint.trim);
    aileron.position.set(side * span * 0.36, 0, chord * 0.28);
    const flap = hinged(span * 0.2, chord * 0.07, chord * 0.26, paint.wing);
    flap.position.set(side * span * 0.15, 0, chord * 0.28);
    panel.add(aileron, flap);
    parts[side < 0 ? 'aileronLeft' : 'aileronRight'] = aileron;
    parts[side < 0 ? 'flapLeft' : 'flapRight'] = flap;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(span * 0.012, 8, 6), new THREE.MeshBasicMaterial({ color: side < 0 ? '#ff3b30' : '#35e06a' }));
    lamp.position.set(side * span * 0.5, 0, -chord * 0.1);
    panel.add(lamp);
    if (build.struts) {
      for (const zOff of [-0.18, 0.16]) {
        const strut = strutBetween(new THREE.Vector3(side * span * 0.27, 0, chord * zOff), new THREE.Vector3(side * bodyWidth * 0.5, -bodyHeight * 0.48 - wingY + 0, chord * zOff * 0.4), length * 0.012, paint.metal);
        panel.add(strut);
      }
    }
    group.add(panel);
  }
  if (build.wing === 'parasol') {
    for (const side of [-1, 1]) for (const z of [-0.2, 0.0]) group.add(strutBetween(new THREE.Vector3(side * bodyWidth * 0.4, bodyHeight * 0.5, length * z), new THREE.Vector3(side * bodyWidth * 0.55, wingY, length * z - chord * 0.05), length * 0.01, paint.metal));
  }

  // Tail: fin and rudder, tailplane and elevator; twin fins or a T-tail where the build sheet says so.
  const tailZ = length * 0.56;
  const finHeight = length * 0.19;
  const tailplaneY = build.tail === 't-tail' ? bodyHeight * 0.1 + finHeight : bodyHeight * 0.14;
  const tailSpan = span * 0.34;
  const stabiliser = box(tailSpan, chord * 0.07, chord * 0.42, paint.wing);
  stabiliser.position.set(0, tailplaneY, tailZ - chord * 0.1);
  const elevator = hinged(tailSpan, chord * 0.06, chord * 0.26, paint.trim);
  elevator.position.set(0, tailplaneY, tailZ + chord * 0.11);
  group.add(stabiliser, elevator);
  parts.elevator = elevator;
  parts.rudders = [];
  const finsAt = build.tail === 'twin' ? [-tailSpan * 0.48, tailSpan * 0.48] : [0];
  for (const x of finsAt) {
    const fin = box(length * 0.012, finHeight, chord * 0.42, paint.body);
    fin.position.set(x, bodyHeight * 0.1 + finHeight / 2, tailZ - chord * 0.1);
    const rudder = new THREE.Group();
    const blade = box(length * 0.012, finHeight * 0.92, chord * 0.26, paint.trim);
    blade.position.set(0, 0, chord * 0.13);
    rudder.add(blade);
    rudder.position.set(x, bodyHeight * 0.1 + finHeight / 2, tailZ + chord * 0.11);
    group.add(fin, rudder);
    parts.rudders.push(rudder);
  }
  const tailLamp = new THREE.Mesh(new THREE.SphereGeometry(span * 0.011, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff6d8' }));
  tailLamp.position.set(0, bodyHeight * 0.12, length * 0.63);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(span * 0.014, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
  beacon.position.set(0, bodyHeight * 0.58, length * 0.05);
  group.add(tailLamp, beacon);
  parts.beacon = beacon;

  // Undercarriage: two main legs with tyres, and a tail wheel or a nose wheel.
  const gearDrop = 1.25 + length * 0.03;
  const mainZ = build.gear === 'taildragger' ? -length * 0.16 : length * 0.0;
  for (const side of [-1, 1]) {
    const foot = new THREE.Vector3(side * bodyWidth * 1.25, -gearDrop + length * 0.04, mainZ);
    group.add(strutBetween(new THREE.Vector3(side * bodyWidth * 0.45, -bodyHeight * 0.45, mainZ), foot, length * 0.016, paint.metal));
    group.add(wheel(length * 0.04, length * 0.022, foot, paint.tyre));
  }
  const smallFoot = build.gear === 'taildragger' ? new THREE.Vector3(0, -gearDrop * 0.42, length * 0.58) : new THREE.Vector3(0, -gearDrop + length * 0.032, -length * 0.3);
  group.add(strutBetween(new THREE.Vector3(0, -bodyHeight * 0.3, smallFoot.z), smallFoot, length * 0.012, paint.metal));
  group.add(wheel(length * (build.gear === 'taildragger' ? 0.018 : 0.032), length * 0.016, smallFoot, paint.tyre));

  group.userData.parts = parts;
  group.userData.restPitchDeg = build.gear === 'taildragger' ? 9 : 0;
  return group;
}

/** Move the surfaces, spin the propellers and blink the beacon from the real flight state. */
export function animateAirframe(group, flight, stick, timeSec, fromCockpit = false) {
  const parts = group.userData.parts;
  parts.aileronLeft.rotation.x = stick.roll * 0.38;
  parts.aileronRight.rotation.x = -stick.roll * 0.38;
  parts.elevator.rotation.x = -stick.pitch * 0.42;
  for (const rudder of parts.rudders) rudder.rotation.y = -stick.yaw * 0.45;
  const droop = flight.flaps * 0.3;
  parts.flapLeft.rotation.x = droop;
  parts.flapRight.rotation.x = droop;
  const rpm = flight.rpm ?? 0;
  for (const engine of parts.props) {
    engine.hub.rotation.z = timeSec * (rpm / 60) * Math.PI * 2 * 0.07;
    // A faint disc with a brighter rim where the tips run; from the seat only a shimmer is left.
    engine.disc.material.opacity = Math.min(0.16, rpm / 9000) * (fromCockpit ? 0.35 : 1);
    engine.rim.material.opacity = fromCockpit ? 0 : Math.min(0.5, rpm / 3000);
    // From the pilot's seat a turning propeller is only a shimmer; from outside the blades strobe.
    engine.blades.visible = fromCockpit ? rpm < 250 : rpm < 1500 || Math.floor(timeSec * 30) % 2 === 0;
    // The pilot's eye sits just behind a nose engine, inside the camera's near distance of its cowl:
    // the spinner in front would show through, so it is drawn from outside only.
    engine.spinner.visible = !(fromCockpit && engine.group.position.x === 0);
  }
  parts.beacon.visible = (timeSec % 1.2) < 0.18;
  group.position.copy(flight.pos);
  group.quaternion.copy(flight.quat);
}

function buildEngine(length, width, bladeCount, paint) {
  const group = new THREE.Group();
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.5, width * 0.56, length * 0.16, 8), paint.cowl);
  cowl.rotation.x = -Math.PI / 2;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(width * 0.2, length * 0.07, 8), paint.trim);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -length * 0.115;
  for (const side of [-1, 1]) {
    const stack = box(length * 0.012, length * 0.012, length * 0.09, paint.metal);
    stack.position.set(side * width * 0.5, -width * 0.25, length * 0.02);
    group.add(stack);
  }
  const hub = new THREE.Group();
  hub.position.z = -length * 0.1;
  const blades = new THREE.Group();
  const bladeLength = length * 0.13;
  for (let i = 0; i < bladeCount; i++) {
    const blade = box(length * 0.022, bladeLength, length * 0.006, paint.tyre);
    blade.position.y = bladeLength / 2;
    const arm = new THREE.Group();
    arm.rotation.z = (i / bladeCount) * Math.PI * 2;
    arm.add(blade);
    blades.add(arm);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(bladeLength, 24), new THREE.MeshBasicMaterial({ color: '#d8d2c2', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  const rim = new THREE.Mesh(new THREE.RingGeometry(bladeLength * 0.9, bladeLength, 32), new THREE.MeshBasicMaterial({ color: '#f3ecd8', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  hub.add(blades, disc, rim);
  group.add(cowl, spinner, hub);
  return { group, hub, blades, disc, rim, spinner };
}

function box(x, y, z, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(x, y, z), material);
}

function hinged(width, thickness, depth, material) {
  const pivot = new THREE.Group();
  const slab = box(width, thickness, depth, material);
  slab.position.z = depth / 2;
  pivot.add(slab);
  return pivot;
}

function strutBetween(from, to, radius, material) {
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 5), material);
  strut.position.copy(from).add(to).multiplyScalar(0.5);
  strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return strut;
}

function wheel(radius, width, at, material) {
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 10), material);
  tyre.rotation.z = Math.PI / 2;
  tyre.position.copy(at);
  return tyre;
}
