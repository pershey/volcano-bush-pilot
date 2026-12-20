// Farmsteads: the farms in the field country (Kelder Farms and the strips around Ostrel and Sallow). The
// fields are the terrain's 170 m 'fieldA/B/C' squares; low dark stone walls run along many of their edges
// so the patchwork reads from the air, and on chosen squares stand a farmhouse, a big red-brown barn, a
// silo and a few hay stacks. Everything is one merged mesh: one draw call for the whole farmland.
// Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { clearOfRunways, clearOfZones, footprintSpan, hash3, part, solidMesh, strut, surfaceY, tone, unitBox, unitGable } from './sceneryKit.js';

const CELL_M = 170;
const REACH_M = 9000;
const WALL_SHARE = 0.6;
const FARM_SPACING_M = 420;

/** The farmland's walls and farmsteads; farm count from place.scenery.houses (doubled for the island). */
export function buildFarmsteads(place, world, avoid = []) {
  const p = world.palette;
  const isField = (x, z) => world.groundAt(x, z).biome.startsWith('field');
  const cells = [];
  for (let i = Math.floor(-REACH_M / CELL_M); i <= REACH_M / CELL_M; i++) {
    for (let j = Math.floor(-REACH_M / CELL_M); j <= REACH_M / CELL_M; j++) {
      const cx = (i + 0.5) * CELL_M;
      const cz = (j + 0.5) * CELL_M;
      if (isField(cx, cz)) cells.push({ i, j, cx, cz });
    }
  }
  const parts = [];
  const stone = tone(p.ground.scree, 0.74, p.ground.basalt, 0.15);
  addWalls(parts, world, cells, stone, isField, avoid);

  const want = (place.scenery?.houses ?? 10) * 2;
  const farms = [];
  const ranked = cells.map((c) => ({ ...c, rank: hash3(c.i, c.j, 41) + Math.hypot(c.cx - place.x, c.cz - place.z) / 20000 })).sort((a, b) => a.rank - b.rank);
  for (const c of ranked) {
    if (farms.length >= want) break;
    const x = c.cx + (hash3(c.i, c.j, 42) - 0.5) * 70;
    const z = c.cz + (hash3(c.j, c.i, 43) - 0.5) * 70;
    if (farms.some((f) => Math.hypot(f.x - x, f.z - z) < FARM_SPACING_M)) continue;
    if (!clearOfRunways(world, x, z, 140) || !clearOfZones(avoid, x, z) || world.groundAt(x, z).water) continue;
    if (footprintSpan(world, x, z, 22).rise > 7) continue;
    farms.push({ x, z, yaw: (hash3(c.i, c.j, 44) > 0.5 ? Math.PI / 2 : 0) + (hash3(c.i, c.j, 45) - 0.5) * 0.2 });
  }
  const roofHex = p.roofs[place.scenery?.roof] ?? p.roofs.ochre;
  for (const f of farms) addFarmstead(parts, world, f, p, roofHex);

  const mesh = solidMesh(parts, 'farmsteads');
  mesh.userData.farms = farms.length;
  return mesh;
}

/** Stone walls on the edges between field squares, broken into short pieces that follow the ground. */
function addWalls(parts, world, cells, stone, isField, avoid) {
  const seen = new Set();
  for (const c of cells) {
    const x0 = c.i * CELL_M;
    const z0 = c.j * CELL_M;
    const edges = [[x0, z0, x0 + CELL_M, z0, 'h', c.i, c.j], [x0, z0, x0, z0 + CELL_M, 'v', c.i, c.j], [x0, z0 + CELL_M, x0 + CELL_M, z0 + CELL_M, 'h', c.i, c.j + 1], [x0 + CELL_M, z0, x0 + CELL_M, z0 + CELL_M, 'v', c.i + 1, c.j]];
    for (const [ax, az, bx, bz, kind, ei, ej] of edges) {
      const key = `${kind}${ei},${ej}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (hash3(ei, ej, kind === 'h' ? 51 : 52) > WALL_SHARE) continue;
      const pieces = 3;
      for (let k = 0; k < pieces; k++) {
        const t0 = k / pieces + 0.02;
        const t1 = (k + 1) / pieces - 0.02;
        const px = ax + (bx - ax) * t0;
        const pz = az + (bz - az) * t0;
        const qx = ax + (bx - ax) * t1;
        const qz = az + (bz - az) * t1;
        const mx = (px + qx) / 2;
        const mz = (pz + qz) / 2;
        if (!isField(mx, mz) || !clearOfRunways(world, mx, mz, 60) || !clearOfZones(avoid, mx, mz)) continue;
        parts.push(strut(stone, [px, surfaceY(world, px, pz) + 0.45, pz], [qx, surfaceY(world, qx, qz) + 0.3, qz], 1.4));
      }
    }
  }
}

/** One farmstead: farmhouse, barn, silo and hay, laid out around a yard and turned with the field grid. */
function addFarmstead(parts, world, farm, p, roofHex) {
  const c = Math.cos(farm.yaw);
  const s = Math.sin(farm.yaw);
  const local = (u, v) => [farm.x + u * c + v * s, farm.z - u * s + v * c];
  const building = (u, v, w, len, wallH, wallColor, roofColor, roofH) => {
    const [x, z] = local(u, v);
    const span = footprintSpan(world, x, z, Math.max(w, len) / 2, farm.yaw);
    const eaves = span.hi + wallH;
    parts.push(part(unitBox(), wallColor, [x, (span.lo - 0.6 + eaves) / 2, z], [0, farm.yaw, 0], [w, eaves - span.lo + 0.6, len]));
    parts.push(part(unitGable(), roofColor, [x, eaves, z], [0, farm.yaw, 0], [w + 1, roofH, len + 1]));
  };
  building(0, 0, 7, 10, 5, tone(p.walls, 0.95), tone(roofHex, 0.95), 3.2);
  const barnRed = tone(p.ground.fieldC, 0.72, p.roofs.coral, 0.35);
  building(20, 6, 13, 24, 7, barnRed, tone(p.roofs.slate, 0.95), 5.5);
  const [sx, sz] = local(31, -10);
  const sy = footprintSpan(world, sx, sz, 3.4).lo - 0.5;
  parts.push(part(new THREE.CylinderGeometry(3.3, 3.3, 15, 10), tone(p.walls, 0.88, p.ground.ashcap, 0.4), [sx, sy + 7.5, sz]));
  parts.push(part(new THREE.ConeGeometry(3.6, 2.6, 10), tone(p.ground.ashcap, 0.9), [sx, sy + 16.3, sz]));
  const hay = tone(p.ground.fieldA, 1.08);
  for (let k = 0; k < 4; k++) {
    const [hx, hz] = local(-14 - (k % 2) * 6, 10 + Math.floor(k / 2) * 6);
    const hy = surfaceY(world, hx, hz);
    parts.push(part(new THREE.CylinderGeometry(2.1, 2.3, 2.6, 8), hay, [hx, hy + 1.7, hz], [Math.PI / 2, farm.yaw, 0]));
  }
  const [yx, yz] = local(10, -4);
  parts.push(part(unitBox(), tone(p.runway.gravel, 0.9), [yx, surfaceY(world, yx, yz) + 0.1, yz], [0, farm.yaw, 0], [16, 0.5, 12]));
}
