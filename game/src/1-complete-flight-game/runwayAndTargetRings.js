// A runway or a target ring ahead. Every airfield is drawn as a real strip: painted numbers at both
// ends, a dashed centre line, threshold bars, edge lights where the field has them, a wind sock and a
// hut. Every mission target is a ring standing in the air, and the tag that names what is ahead gives
// its distance and how far off the nose it sits. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

/** One airfield's runway, placed and turned to its heading, with markings painted for its surface. */
export function buildRunway(field, palette) {
  const group = new THREE.Group();
  group.name = `runway-${field.id}`;
  group.position.set(field.x, field.elevationM + 0.35, field.z);
  group.rotation.y = (-field.headingDeg * Math.PI) / 180;
  const texture = new THREE.CanvasTexture(paintRunway(field, palette));
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(field.widthM, field.lengthM), new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  strip.rotation.x = -Math.PI / 2;
  group.add(strip);
  const half = field.lengthM / 2;
  if (field.lights) {
    const white = [];
    const green = [];
    const red = [];
    for (let z = -half; z <= half + 0.1; z += 45) {
      for (const side of [-1, 1]) white.push(side * (field.widthM / 2 + 2), 0.9, z);
    }
    for (let x = -field.widthM / 2; x <= field.widthM / 2 + 0.1; x += field.widthM / 8) {
      green.push(x, 0.9, half + 3);
      red.push(x, 0.9, -half - 3);
    }
    // The approach line: a lamp every 30 m out to 300 m before the numbers, with two cross bars, the
    // far one wider, so the way in reads from a long way out.
    for (let k = 1; k <= 10; k++) white.push(0, 1.2, half + 3 + k * 30);
    for (const [outM, halfBarM] of [[150, field.widthM * 0.45], [300, field.widthM * 0.7]]) {
      for (let x = -halfBarM; x <= halfBarM + 0.1; x += halfBarM / 3) white.push(x, 1.2, half + 3 + outM);
    }
    group.add(lampPoints(white, '#fff2c4', 5), lampPoints(green, '#5cff8a', 6), lampPoints(red, '#ff4a3a', 6));
  }
  // Approach slope lights beside the touchdown zone: four boxes, red below the glide path, white above.
  const slope = new THREE.Group();
  slope.name = 'approach-slope-lights';
  for (let i = 0; i < 4; i++) slope.add(at(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1), new THREE.MeshBasicMaterial({ color: i < 2 ? '#ff4a3a' : '#fff2c4', fog: false })), -field.widthM / 2 - 9 - i * 4, 1, half - 150));
  group.add(slope);
  const pole = at(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 5), new THREE.MeshLambertMaterial({ color: '#d8d2c2' })), field.widthM / 2 + 18, 4.5, half - 60);
  const sock = at(new THREE.Mesh(new THREE.ConeGeometry(1.3, 6, 6), new THREE.MeshLambertMaterial({ color: '#ff8a2a', flatShading: true })), field.widthM / 2 + 18, 8.6, half - 57);
  sock.rotation.x = Math.PI / 2;
  sock.name = 'wind-sock';
  const hut = at(new THREE.Mesh(new THREE.BoxGeometry(14, 6, 10), new THREE.MeshLambertMaterial({ color: palette.walls, flatShading: true })), -field.widthM / 2 - 34, 3, 0);
  const roof = at(new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.2, 11.5), new THREE.MeshLambertMaterial({ color: palette.roofs.coral, flatShading: true })), -field.widthM / 2 - 34, 6.6, 0);
  group.add(pole, sock, hut, roof);
  if (field.services.includes('repair')) {
    const hangar = at(new THREE.Mesh(new THREE.BoxGeometry(34, 11, 26), new THREE.MeshLambertMaterial({ color: '#8e979c', flatShading: true })), -field.widthM / 2 - 70, 5.5, -90);
    const door = at(new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 20), new THREE.MeshLambertMaterial({ color: '#39434a', flatShading: true })), -field.widthM / 2 - 52.8, 4.5, -90);
    group.add(hangar, door);
  }
  group.userData.windSock = sock;
  return group;
}

/** A target ring: a bright hoop with four ticks, standing square across the line of flight. */
export function buildTargetRing(radiusM, color) {
  const group = new THREE.Group();
  group.name = 'target-ring';
  const material = new THREE.MeshBasicMaterial({ color, fog: false });
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(radiusM, radiusM * 0.055, 8, 40), material);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(radiusM * 1.06, radiusM * 0.018, 6, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, fog: false }));
  group.add(hoop, halo);
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(radiusM * 0.05, radiusM * 0.3, radiusM * 0.05), material);
    tick.position.set(Math.cos((i * Math.PI) / 2) * radiusM * 0.84, Math.sin((i * Math.PI) / 2) * radiusM * 0.84, 0);
    tick.rotation.z = (i * Math.PI) / 2 + Math.PI / 2;
    group.add(tick);
  }
  group.userData.material = material;
  group.userData.halo = halo.material;
  return group;
}

/** Stand a ring at a point, facing along a heading. */
export function placeTargetRing(ring, x, y, z, headingDeg) {
  ring.position.set(x, y, z);
  ring.rotation.y = (-headingDeg * Math.PI) / 180;
}

/** Where a point sits against a runway: metres past the landing threshold, metres right of the centre line. */
export function runwayRelative(field, x, z) {
  const rad = (field.headingDeg * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirZ = -Math.cos(rad);
  const dx = x - field.x;
  const dz = z - field.z;
  const along = dx * dirX + dz * dirZ;
  const across = dx * -dirZ + dz * dirX;
  return { pastThresholdM: along + field.lengthM / 2, rightOfCentreM: across, onRunway: Math.abs(along) <= field.lengthM / 2 + 4 && Math.abs(across) <= field.widthM / 2 + 3, remainingM: field.lengthM / 2 - along };
}

/** The landing threshold of a runway and a point on its extended centre line, both in world metres. */
export function runwayApproachPoint(field, metresBeforeThreshold, glideDeg = 4) {
  const rad = (field.headingDeg * Math.PI) / 180;
  const back = field.lengthM / 2 + metresBeforeThreshold;
  return { x: field.x - Math.sin(rad) * back, z: field.z + Math.cos(rad) * back, y: field.elevationM + Math.tan((glideDeg * Math.PI) / 180) * (metresBeforeThreshold + 120) };
}

/** What is ahead: the name, distance and bearing of the runway or ring the pilot is flying to. */
export function aheadTag(flight, target) {
  const dx = target.x - flight.pos.x;
  const dz = target.z - flight.pos.z;
  const distanceM = Math.hypot(dx, dz);
  const bearingDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  let offNoseDeg = bearingDeg - flight.read.headingDeg;
  if (offNoseDeg > 180) offNoseDeg -= 360;
  if (offNoseDeg < -180) offNoseDeg += 360;
  const turn = Math.abs(offNoseDeg) < 4 ? 'DEAD AHEAD' : `${Math.abs(Math.round(offNoseDeg))}\u00b0 ${offNoseDeg > 0 ? 'RIGHT' : 'LEFT'}`;
  return { label: target.label, distanceM, distanceText: distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${Math.round(distanceM / 10) * 10} m`, bearingDeg, offNoseDeg, turn, aboveM: (target.y ?? flight.pos.y) - flight.pos.y };
}

function paintRunway(field, palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  const perM = canvas.height / field.lengthM;
  ctx.fillStyle = palette.runway[field.surface] ?? palette.runway.gravel;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect((i * 53) % canvas.width, (i * 197) % canvas.height, 5, 9);
  }
  ctx.fillStyle = palette.runway.paint;
  ctx.globalAlpha = field.surface === 'asphalt' ? 0.95 : 0.7;
  ctx.fillRect(3, 0, 3, canvas.height);
  ctx.fillRect(canvas.width - 6, 0, 3, canvas.height);
  for (let m = 110; m < field.lengthM - 110; m += 50) ctx.fillRect(canvas.width / 2 - 2, m * perM, 4, 26 * perM);
  for (const end of [0, 1]) {
    ctx.save();
    if (end === 1) {
      ctx.translate(canvas.width, canvas.height);
      ctx.rotate(Math.PI);
    }
    for (let bar = 0; bar < 8; bar++) ctx.fillRect(12 + bar * 13.5, canvas.height - 34 * perM, 8, 24 * perM);
    ctx.translate(canvas.width / 2, canvas.height - 70 * perM);
    ctx.scale(1, (perM * 30) / 64);
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(end === 0 ? field.runway : field.reciprocal, 0, 0);
    ctx.restore();
  }
  return canvas;
}

/**
 * Runway lamps drawn as points that keep their size on screen: a strip's lights read from a long way
 * out, the way real ones do, and stay small beside the aircraft when it is parked next to one.
 */
function lampPoints(positions, color, sizePx) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const lamps = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size: sizePx, sizeAttenuation: false, map: lampDot(), alphaTest: 0.5, fog: false }));
  lamps.name = 'runway-lamps';
  return lamps;
}

let lampDotTexture = null;

function lampDot() {
  if (lampDotTexture) return lampDotTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(16, 16, 15, 0, Math.PI * 2);
  ctx.fill();
  lampDotTexture = new THREE.CanvasTexture(canvas);
  return lampDotTexture;
}

function at(mesh, x, y, z) {
  mesh.position.set(x, y, z);
  return mesh;
}
