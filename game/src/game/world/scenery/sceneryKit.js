// Scenery kit: the small tools every scenery builder shares. Hashes instead of Math.random so the island
// is the same on every load, the height of the drawn terrain facet under a point (so nothing floats over
// or sinks into a flat-shaded slope), runway clearances, a unit gable roof, and merging of many coloured
// parts into one mesh so a whole lighthouse or bridge costs one draw call. Imports the vendored library.
import * as THREE from '../../../../vendor/three.module.min.js';

const materials = new Map();
const scratch = { matrix: new THREE.Matrix4(), quat: new THREE.Quaternion(), euler: new THREE.Euler(), color: new THREE.Color() };

/** A number in [0, 1) from up to three integers or coordinates: the same inputs always give the same value. */
export function hash3(a, b = 0, c = 0) {
  let n = (Math.imul(Math.round(a) | 0, 374761393) + Math.imul(Math.round(b) | 0, 668265263) + Math.imul(Math.round(c) | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

/** Height of the drawn terrain mesh at a point: the triangle the renderer shows, not the smooth function. */
export function surfaceY(world, x, z) {
  const grid = world.terrainGrid ?? { sizeM: 21000, cells: 210 };
  const step = grid.sizeM / grid.cells;
  const half = grid.sizeM / 2;
  const fx = (x + half) / step;
  const fz = (z + half) / step;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const u = fx - ix;
  const v = fz - iz;
  const node = (i, j) => world.groundAt(i * step - half, j * step - half).heightM;
  const a = node(ix, iz);
  const c = node(ix + 1, iz + 1);
  if (u + v <= 1) return a + (node(ix + 1, iz) - a) * u + (node(ix, iz + 1) - a) * v;
  return c + (node(ix, iz + 1) - c) * (1 - u) + (node(ix + 1, iz) - c) * (1 - v);
}

/** Lowest and highest terrain under a square footprint of half-size r turned by yaw: for sinking a base. */
export function footprintSpan(world, x, z, r, yaw = 0) {
  let lo = Infinity;
  let hi = -Infinity;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (const [a, b] of [[-r, -r], [r, -r], [r, r], [-r, r], [0, 0]]) {
    const y = surfaceY(world, x + a * c + b * s, z - a * s + b * c);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return { lo, hi, rise: hi - lo };
}

/** False when a point is on a runway or within marginM of any strip's rectangle. */
export function clearOfRunways(world, x, z, marginM) {
  if (world.groundAt(x, z).runwayId) return false;
  for (const f of world.fields ?? []) {
    const rad = (f.headingDeg * Math.PI) / 180;
    const dx = x - f.x;
    const dz = z - f.z;
    const along = Math.abs(dx * Math.sin(rad) - dz * Math.cos(rad));
    const across = Math.abs(dx * Math.cos(rad) + dz * Math.sin(rad));
    if (along < f.lengthM / 2 + marginM && across < f.widthM / 2 + marginM) return false;
  }
  return true;
}

/** False when a point lies inside any { x, z, r } circle of the list. */
export function clearOfZones(zones, x, z) {
  for (const zone of zones ?? []) if (Math.hypot(x - zone.x, z - zone.z) < zone.r) return false;
  return true;
}

/** The nearest point (searched in rings) whose ground passes test, or null within maxM. */
export function findNearest(world, x, z, test, maxM = 2000, stepM = 20) {
  if (test(world.groundAt(x, z), x, z)) return { x, z };
  for (let r = stepM; r <= maxM; r += stepM) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / stepM));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (test(world.groundAt(px, pz), px, pz)) return { x: px, z: pz };
    }
  }
  return null;
}

/** A palette colour, optionally darkened or lightened by a factor and pulled toward a second colour. */
export function tone(hex, factor = 1, towardHex = null, amount = 0) {
  const c = new THREE.Color(hex);
  if (towardHex) c.lerp(new THREE.Color(towardHex), amount);
  return c.multiplyScalar(factor);
}

/** One shared material per kind: 'solid' (vertex colours, flat shaded), 'drape' (laid on the ground). */
export function sharedMaterial(kind) {
  if (!materials.has(kind)) {
    if (kind === 'drape') materials.set(kind, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    else materials.set(kind, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  }
  return materials.get(kind);
}

/** One coloured part to merge: a geometry, a colour and where it goes (optionally inside a parent matrix). */
export function part(geometry, color, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], parent = null) {
  scratch.euler.set(rot[0], rot[1], rot[2], 'YXZ');
  scratch.quat.setFromEuler(scratch.euler);
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), scratch.quat, new THREE.Vector3(...scale));
  if (parent) matrix.premultiply(parent);
  return { geometry, color: color instanceof THREE.Color ? color : new THREE.Color(color), matrix };
}

/** A thin box from one point to another: lattice members, walls along a line, fallen spars. */
export function strut(color, a, b, thickX, thickZ = thickX) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = dir.length();
  scratch.quat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), scratch.quat, new THREE.Vector3(thickX, length, thickZ));
  return { geometry: unitBox(), color: new THREE.Color(color), matrix };
}

/** Merge parts into one non-indexed geometry with a colour per vertex, dropping zero-area triangles. */
export function mergeParts(parts) {
  const position = [];
  const normal = [];
  const color = [];
  for (const p of parts) {
    const g = (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()).applyMatrix4(p.matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position.array;
    const nor = g.attributes.normal.array;
    for (let t = 0; t + 8 < pos.length; t += 9) {
      const ux = pos[t + 3] - pos[t];
      const uy = pos[t + 4] - pos[t + 1];
      const uz = pos[t + 5] - pos[t + 2];
      const vx = pos[t + 6] - pos[t];
      const vy = pos[t + 7] - pos[t + 1];
      const vz = pos[t + 8] - pos[t + 2];
      const cross = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      if (cross < 1e-6) continue;
      for (let k = 0; k < 9; k++) {
        position.push(pos[t + k]);
        normal.push(nor[t + k]);
      }
      for (let k = 0; k < 3; k++) color.push(p.color.r, p.color.g, p.color.b);
    }
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  merged.computeBoundingSphere();
  return merged;
}

/** Parts merged into one mesh on the shared flat-shaded material. */
export function solidMesh(parts, name, kind = 'solid') {
  const mesh = new THREE.Mesh(mergeParts(parts), sharedMaterial(kind));
  mesh.name = name;
  return mesh;
}

/** A ribbon laid on the drawn terrain along a polyline of [x, z]; width and colour may vary along it. */
export function drapeRibbon(world, points, widthAt, colorAt, liftM = 0.5) {
  const pos = [];
  const col = [];
  const rows = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const nz = (b[0] - a[0]) / len;
    const t = i / Math.max(1, points.length - 1);
    const half = widthAt(t, i) / 2;
    const c = colorAt(t, i);
    const l = [points[i][0] + nx * half, points[i][1] + nz * half];
    const r = [points[i][0] - nx * half, points[i][1] - nz * half];
    rows.push([[l[0], surfaceY(world, l[0], l[1]) + liftM, l[1]], [r[0], surfaceY(world, r[0], r[1]) + liftM, r[1]], c]);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const [l0, r0, c0] = rows[i];
    const [l1, r1, c1] = rows[i + 1];
    for (const [v, c] of [[l0, c0], [l1, c1], [r0, c0], [r0, c0], [l1, c1], [r1, c1]]) {
      pos.push(...v);
      col.push(c.r, c.g, c.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return geometry;
}

let boxCache = null;
let gableCache = null;

/** A 1 m cube centred on the origin, shared by every builder. */
export function unitBox() {
  if (!boxCache) boxCache = new THREE.BoxGeometry(1, 1, 1);
  return boxCache;
}

/** A unit gable roof: a triangular prism 1 m wide (x), 1 m high (y, base at 0) and 1 m long (z, the ridge). */
export function unitGable() {
  if (gableCache) return gableCache;
  const L = [-0.5, 0, -0.5];
  const R = [0.5, 0, -0.5];
  const T = [0, 1, -0.5];
  const L2 = [-0.5, 0, 0.5];
  const R2 = [0.5, 0, 0.5];
  const T2 = [0, 1, 0.5];
  const tris = [L, T, R, L2, R2, T2, L, L2, T2, L, T2, T, R, T, T2, R, T2, R2, L, R, R2, L, R2, L2];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geometry.computeVertexNormals();
  gableCache = geometry;
  return geometry;
}

/** A ship's hull: length along x (bow at +x, pointed), beam across z, keel at y = 0 and deck at y = depth. */
export function shipHull(length, beam, depth) {
  const shape = new THREE.Shape();
  const h = length / 2;
  const b = beam / 2;
  shape.moveTo(-h, -b * 0.85);
  shape.lineTo(-h + beam * 0.25, -b);
  shape.lineTo(h - beam * 1.3, -b);
  shape.quadraticCurveTo(h - beam * 0.3, -b * 0.9, h, 0);
  shape.quadraticCurveTo(h - beam * 0.3, b * 0.9, h - beam * 1.3, b);
  shape.lineTo(-h + beam * 0.25, b);
  shape.lineTo(-h, b * 0.85);
  shape.lineTo(-h, -b * 0.85);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** A house-shaped geometry pair (unit walls with the base at y = 0, unit gable) carrying white vertex colours. */
export function instancedPieces() {
  const white = '#ffffff';
  return {
    walls: mergeParts([part(unitBox(), white, [0, 0.5, 0])]),
    roof: mergeParts([part(unitGable(), white)]),
  };
}
