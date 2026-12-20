// Recognisable terrain: the island of Kalderra. One height function gives the volcano Mount Varn with
// its crater, Hask Ridge, the Greywater river valley, Tarn Lake, the Cinder Flats lava plain and a
// ragged coast, so a pilot can name where they are from the shape of the ground alone.
// Everything is in metres; x runs east, z runs south, y is up. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

export const KALDERRA = {
  name: 'Kalderra',
  sizeM: 21000,
  cells: 210,
  volcano: { name: 'Mount Varn', x: -1500, z: -2500, coneRadiusM: 4300, coneHeightM: 1280, craterRadiusM: 480, craterDepthM: 250 },
  ridge: { name: 'Hask Ridge', ax: 2300, az: -5200, bx: 5600, bz: -700, heightM: 360, widthM: 760 },
  river: { name: 'Greywater', widthM: 64, points: [[-300, -700], [500, 300], [900, 1500], [1900, 2300], [2500, 3300], [3500, 4600], [4500, 5400], [5300, 6100]] },
  lake: { name: 'Tarn Lake', x: -3900, z: 1700, radiusM: 720, levelM: 96 },
  flats: { name: 'Cinder Flats', x: -5300, z: -900, radiusM: 1500, levelM: 42 },
};

const flatPads = [];

/** Height of the ground (metres above the sea) at a point, flattened where an airfield registered a pad. */
export function terrainHeightAt(x, z) {
  let h = naturalHeightAt(x, z);
  for (const pad of flatPads) {
    const w = padWeight(pad, x, z);
    if (w > 0) h = h + (pad.elevationM - h) * w;
  }
  return h;
}

/** An airfield asks for level ground under its runway; returns the elevation it was given. */
export function registerFlatPad(field) {
  const elevationM = Math.max(7, naturalHeightAt(field.x, field.z));
  const rad = (field.headingDeg * Math.PI) / 180;
  flatPads.push({ x: field.x, z: field.z, dirX: Math.sin(rad), dirZ: -Math.cos(rad), halfLength: field.lengthM / 2 + 140, halfWidth: field.widthM / 2 + 70, elevationM });
  return elevationM;
}

/** What the ground is made of at a point: the terrain's colour and how a wheel rolls on it both come from here. */
export function biomeAt(x, z, h) {
  if (h < 0.5) return 'sea';
  const v = KALDERRA.volcano;
  const dv = Math.hypot(x - v.x, z - v.z);
  if (dv < v.craterRadiusM * 0.55) return 'lava';
  if (distanceToRiver(x, z) < KALDERRA.river.widthM * 0.5 && h < 260) return 'river';
  const lake = KALDERRA.lake;
  if (Math.hypot(x - lake.x, z - lake.z) < lake.radiusM * 0.93) return 'lake';
  if (h < 7) return 'beach';
  if (h > 760 || dv < 1500) return 'ashcap';
  if (h > 470 || dv < 2300) return 'scree';
  const flats = KALDERRA.flats;
  if (Math.hypot(x - flats.x, z - flats.z) < flats.radiusM) return 'basalt';
  const n = valueNoise(x / 520, z / 520);
  if (inFarmland(x, z)) return ['fieldA', 'fieldB', 'fieldC'][Math.floor(hash2(Math.floor(x / 170), Math.floor(z / 170)) * 3)];
  if (n > 0.56 && h > 30) return 'forest';
  return n < 0.3 ? 'heath' : 'meadow';
}

/** Ground height and surface under a wheel or a wreck: the flight model lands on exactly what is drawn. */
export function sampleGround(x, z) {
  const heightM = terrainHeightAt(x, z);
  const biome = biomeAt(x, z, heightM);
  const water = biome === 'sea' || biome === 'lake' || biome === 'river';
  return { heightM: water ? Math.max(heightM, biome === 'lake' ? KALDERRA.lake.levelM : 0) : heightM, biome, water };
}

/** The terrain as one flat-shaded mesh, coloured per facet from the shared palette. */
export function buildTerrainMesh(palette) {
  const { sizeM, cells } = KALDERRA;
  const geometry = new THREE.PlaneGeometry(sizeM, sizeM, cells, cells);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const h = terrainHeightAt(x, z);
    position.setY(i, h);
    const biome = biomeAt(x, z, h);
    tint.set(palette.ground[biome] ?? palette.ground.meadow);
    const shade = 0.9 + 0.2 * hash2(Math.round(x / 100), Math.round(z / 100));
    colors[i * 3] = tint.r * shade;
    colors[i * 3 + 1] = tint.g * shade;
    colors[i * 3 + 2] = tint.b * shade;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.name = 'kalderra-terrain';
  return mesh;
}

/** The Greywater as a ribbon laid on its valley floor, from the foot of Mount Varn to the harbour. */
export function buildRiverRibbon(palette) {
  const pts = riverSamples(26);
  const half = KALDERRA.river.widthM / 2;
  const vertices = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const nz = (b[0] - a[0]) / len;
    const y = Math.max(1.2, terrainHeightAt(pts[i][0], pts[i][1]) + 2.2);
    vertices.push(pts[i][0] + nx * half, y, pts[i][1] + nz * half, pts[i][0] - nx * half, y, pts[i][1] - nz * half);
  }
  const index = [];
  for (let i = 0; i < pts.length - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: palette.water.river, side: THREE.DoubleSide }));
  mesh.name = 'greywater-river';
  return mesh;
}

/** Tarn Lake and the open sea as two flat sheets in the palette's water colours. */
export function buildWaterSheets(palette) {
  const group = new THREE.Group();
  const sea = new THREE.Mesh(new THREE.CircleGeometry(60000, 48), new THREE.MeshLambertMaterial({ color: palette.water.sea }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0.4;
  const lake = new THREE.Mesh(new THREE.CircleGeometry(KALDERRA.lake.radiusM, 28), new THREE.MeshLambertMaterial({ color: palette.water.lake }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(KALDERRA.lake.x, KALDERRA.lake.levelM + 0.6, KALDERRA.lake.z);
  group.add(sea, lake);
  group.name = 'kalderra-water';
  return group;
}

/** Distance in metres from a point to the Greywater's centre line. */
export function distanceToRiver(x, z) {
  const pts = KALDERRA.river.points;
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, distanceToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  return best;
}

function naturalHeightAt(x, z) {
  const d = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const coast = 7600 + 900 * Math.sin(ang * 3 + 0.7) + 520 * Math.sin(ang * 5 + 2.1) + 340 * Math.sin(ang * 9 + 4.0);
  const t = 1 - d / coast;
  if (t <= 0) return -60 * Math.min(1, -t * 5);
  const land = smoothstep(0, 0.12, t);
  let h = 3 + 190 * smoothstep(0.015, 0.62, t);
  h += (valueNoise(x / 1500, z / 1500) - 0.5) * 150 * land;
  h += (valueNoise(x / 430, z / 430) - 0.5) * 46 * land;
  const v = KALDERRA.volcano;
  const dv = Math.hypot(x - v.x, z - v.z);
  h += v.coneHeightM * Math.pow(Math.max(0, 1 - dv / v.coneRadiusM), 1.85) * land;
  if (dv < v.craterRadiusM * 1.25) h -= v.craterDepthM * (1 - smoothstep(v.craterRadiusM * 0.3, v.craterRadiusM * 1.25, dv));
  const r = KALDERRA.ridge;
  const along = segmentParam(x, z, r.ax, r.az, r.bx, r.bz);
  const dr = distanceToSegment(x, z, r.ax, r.az, r.bx, r.bz);
  h += r.heightM * Math.exp(-((dr / r.widthM) ** 2)) * Math.sin(Math.PI * clamp01(along)) ** 0.6 * land;
  const dRiver = distanceToRiver(x, z);
  h -= Math.min(h - 2, 58) * Math.exp(-((dRiver / 300) ** 2)) * (dv > 1800 ? 1 : 0.2);
  const lake = KALDERRA.lake;
  const dl = Math.hypot(x - lake.x, z - lake.z);
  if (dl < lake.radiusM * 1.7) h += (lake.levelM - 4 - h) * (1 - smoothstep(lake.radiusM * 0.8, lake.radiusM * 1.7, dl));
  const flats = KALDERRA.flats;
  const df = Math.hypot(x - flats.x, z - flats.z);
  if (df < flats.radiusM * 1.6) h += (flats.levelM - h) * 0.88 * (1 - smoothstep(flats.radiusM * 0.7, flats.radiusM * 1.6, df));
  return Math.max(h, 1.5 * land);
}

function padWeight(pad, x, z) {
  const dx = x - pad.x;
  const dz = z - pad.z;
  const along = Math.abs(dx * pad.dirX + dz * pad.dirZ);
  const across = Math.abs(dx * -pad.dirZ + dz * pad.dirX);
  const over = Math.max(along - pad.halfLength, across - pad.halfWidth);
  return 1 - smoothstep(0, 260, over);
}

function inFarmland(x, z) {
  return Math.hypot(x + 1500, z - 4300) < 1500 || Math.hypot(x - 2600, z - 3900) < 1700;
}

function riverSamples(perSegment) {
  const pts = KALDERRA.river.points;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < perSegment; k++) {
      const u = k / perSegment;
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function distanceToSegment(x, z, ax, az, bx, bz) {
  const u = clamp01(segmentParam(x, z, ax, az, bx, bz));
  return Math.hypot(x - (ax + (bx - ax) * u), z - (az + (bz - az) * u));
}

function segmentParam(x, z, ax, az, bx, bz) {
  const lx = bx - ax;
  const lz = bz - az;
  return ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz);
}

function valueNoise(x, z) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(x0, z0);
  const b = hash2(x0 + 1, z0);
  const c = hash2(x0, z0 + 1);
  const d = hash2(x0 + 1, z0 + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function hash2(x, z) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(a, b, v) {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
