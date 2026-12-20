// The island map: a small chart of Kalderra in the corner of the HUD. The land, water, lava, forest and
// fields are painted once from the same ground sampler the flight model lands on, with the named places
// and the strips lettered on top. Each frame adds what changes: the ash footprint, which strips are still
// open (green) or closed (red), the aircraft's arrow, the line to the next target, north and a scale bar.
// Everything comes in through world and run, so this file imports nothing.

const FONT = "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif";
const INK = '#f4ead2';
const DIM = '#b9ad92';
const AMBER = '#ffc247';
const GREEN = '#8fe3a0';
const RED = '#ff5a48';
const TEAL = '#6fd6d0';
const CSS_W = 284;
const CSS_H = 214;

/** Paint the static chart once (call when the world is built); world.places lists the named places. */
export function createIslandMap(canvas, world, places = world.places ?? []) {
  const cssW = canvas.clientWidth || CSS_W;
  const cssH = canvas.clientHeight || CSS_H;
  const dpr = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const view = fitIsland(world, cssW, cssH);
  const base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const g = base.getContext('2d');
  paintGround(g, world, view, dpr, cssW, cssH);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const crater = world.crater;
  if (crater) {
    const [cx, cy] = toMap(view, crater.x, crater.z);
    g.fillStyle = '#ff7a2e';
    g.shadowColor = '#ff7a2e';
    g.shadowBlur = 6;
    g.beginPath();
    g.arc(cx, cy, 2.5, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  }
  const map = { canvas, ctx: canvas.getContext('2d'), base, view, dpr, cssW, cssH, world };
  letterPlaces(g, map, places);
  return map;
}

/** Redraw the chart for one frame: ash, strip status, aircraft, the next target (optional) and scale. */
export function drawIslandMap(map, run, target = run.nextTarget ?? null) {
  const { ctx: g, view, dpr, cssW, cssH } = map;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, map.canvas.width, map.canvas.height);
  g.drawImage(map.base, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const foot = run.clock?.footprint;
  if (foot && foot.radiusM > 0) {
    const [fx, fy] = toMap(view, foot.x, foot.z);
    const fr = foot.radiusM * view.scale;
    g.fillStyle = 'rgba(58, 44, 36, 0.5)';
    g.beginPath();
    g.arc(fx, fy, fr, 0, Math.PI * 2);
    g.fill();
    g.setLineDash([4, 3]);
    g.strokeStyle = 'rgba(255, 122, 46, 0.85)';
    g.lineWidth = 1.5;
    g.stroke();
    g.setLineDash([]);
  }
  for (const field of map.world.fields ?? []) drawStrip(g, view, field, stripClosed(run, field));
  const pos = run.flight?.pos;
  if (target && pos) {
    const [ax, ay] = toMap(view, pos.x, pos.z);
    const [tx, ty] = toMap(view, target.x, target.z);
    g.strokeStyle = TEAL;
    g.lineWidth = 1.5;
    g.setLineDash([5, 4]);
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(tx, ty);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(tx, ty, 5, 0, Math.PI * 2);
    g.lineWidth = 2;
    g.stroke();
  }
  // With the fuel range plotter fitted, a ring shows how far the fuel on board will carry in still air.
  const rangeKm = run.traits?.rangeRing ? run.fuel?.rangeKm ?? 0 : 0;
  if (pos && rangeKm > 0) {
    const [ax, ay] = toMap(view, pos.x, pos.z);
    g.strokeStyle = AMBER;
    g.lineWidth = 1;
    g.setLineDash([2, 3]);
    g.beginPath();
    g.arc(ax, ay, rangeKm * 1000 * view.scale, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }
  if (pos) drawAircraft(g, view, pos, run.flight.read?.headingDeg ?? 0);
  drawNorth(g, cssW);
  drawScale(g, view, cssH);
}

// Fit the island's land into the canvas with a small margin, keeping metres square.
function fitIsland(world, w, h) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let x = -11000; x <= 11000; x += 250) {
    for (let z = -11000; z <= 11000; z += 250) {
      if (world.groundAt(x, z).biome === 'sea') continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  if (minX > maxX) [minX, maxX, minZ, maxZ] = [-9000, 9000, -9000, 9000];
  const pad = 500;
  const scale = Math.min(w / (maxX - minX + pad * 2), h / (maxZ - minZ + pad * 2));
  return { scale, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w, h };
}

function toMap(view, x, z) {
  return [view.w / 2 + (x - view.cx) * view.scale, view.h / 2 + (z - view.cz) * view.scale];
}

// One ground sample per raster cell, lit from the north-west so the cone and the ridge stand up.
function paintGround(g, world, view, dpr, cssW, cssH) {
  const k = Math.min(dpr, 1.5);
  const cols = Math.round(cssW * k);
  const rows = Math.round(cssH * k);
  const palette = world.palette?.ground ?? {};
  const rgbCache = {};
  const rgbOf = (biome) => (rgbCache[biome] ??= hexToRgb(palette[biome] ?? palette.meadow ?? '#a9a35a'));
  const heights = new Float32Array(cols * rows);
  const biomes = new Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = view.cx + ((i + 0.5) / k - view.w / 2) / view.scale;
      const z = view.cz + ((j + 0.5) / k - view.h / 2) / view.scale;
      const s = world.groundAt(x, z);
      heights[j * cols + i] = s.heightM;
      biomes[j * cols + i] = s.biome;
    }
  }
  const raster = document.createElement('canvas');
  raster.width = cols;
  raster.height = rows;
  const rg = raster.getContext('2d');
  const img = rg.createImageData(cols, rows);
  const metresPerCell = 1 / (view.scale * k);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const n = j * cols + i;
      const biome = biomes[n];
      const [r, gr, b] = rgbOf(biome);
      let light = 0.78;
      if (biome !== 'sea' && biome !== 'lake' && biome !== 'river') {
        const west = heights[j * cols + Math.max(0, i - 1)];
        const north = heights[Math.max(0, j - 1) * cols + i];
        const slope = (heights[n] - west + heights[n] - north) / metresPerCell;
        light = Math.max(0.5, Math.min(1.08, 0.82 + slope * 0.9));
      } else if (biome === 'sea') {
        light = 0.62;
      }
      img.data[n * 4] = r * light;
      img.data[n * 4 + 1] = gr * light;
      img.data[n * 4 + 2] = b * light;
      img.data[n * 4 + 3] = 255;
    }
  }
  rg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(raster, 0, 0, cssW * dpr, cssH * dpr);
}

// Place names in small capitals beside a dot, most important first; a label that would collide is moved
// to another side, and a minor one without open chart around it is left off, so the map never crowds.
function letterPlaces(g, map, places) {
  const taken = [];
  const items = [];
  for (const field of map.world.fields ?? []) items.push({ x: field.x, z: field.z, text: field.name.toUpperCase(), rank: 1.5, field: true });
  for (const place of places) {
    if (!place.map?.label) continue;
    items.push({ x: place.x, z: place.z, text: place.name.toUpperCase(), rank: place.map.rank ?? 3, field: false });
  }
  items.sort((a, b) => a.rank - b.rank);
  for (const field of map.world.fields ?? []) {
    const [fx, fy] = toMap(map.view, field.x, field.z);
    taken.push({ x: fx - 5, y: fy - 5, w: 10, h: 10 });
  }
  for (const item of items) {
    const size = item.field ? 9 : item.rank <= 1 ? 11 : item.rank <= 2 ? 10 : 9;
    g.font = `${item.rank <= 1 ? 700 : 600} ${size}px ${FONT}`;
    const w = g.measureText(item.text).width;
    const [px, py] = toMap(map.view, item.x, item.z);
    const options = [
      [px + 9, py - size / 2],
      [px - 9 - w, py - size / 2],
      [px - w / 2, py - 7 - size],
      [px - w / 2, py + 6],
    ];
    // The less a name matters, the more clear chart it must find around itself before it is lettered.
    const gap = item.rank <= 1.5 ? 3 : item.rank <= 2 ? 9 : 16;
    const spot = options.map(([x, y]) => ({ x, y, w, h: size })).find((box) => box.x >= 2 && box.x + box.w <= map.cssW - 2 && box.y >= 2 && box.y + box.h <= map.cssH - 2 && !taken.some((t) => overlaps(t, box, gap)));
    if (!spot) continue;
    taken.push(spot);
    if (!item.field) {
      g.fillStyle = INK;
      g.beginPath();
      g.arc(px, py, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(10, 12, 13, 0.85)';
    g.strokeText(item.text, spot.x, spot.y);
    g.fillStyle = item.field ? AMBER : item.rank <= 2 ? INK : DIM;
    g.fillText(item.text, spot.x, spot.y);
  }
}

function overlaps(a, b, gap = 3) {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap * 0.6 && b.y < a.y + a.h + gap * 0.6;
}

function stripClosed(run, field) {
  if (run.tools?.closesInSec) return run.tools.closesInSec(field.id) <= 0;
  const foot = run.clock?.footprint;
  return Boolean(foot) && Math.hypot(field.x - foot.x, field.z - foot.z) <= foot.radiusM;
}

function drawStrip(g, view, field, closed) {
  const [x, y] = toMap(view, field.x, field.z);
  const rad = (field.headingDeg * Math.PI) / 180;
  const half = Math.max(5, (field.lengthM / 2) * view.scale * 1.6);
  const dx = Math.sin(rad) * half;
  const dy = -Math.cos(rad) * half;
  const color = closed ? RED : GREEN;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(10, 12, 13, 0.9)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x - dx, y - dy);
  g.lineTo(x + dx, y + dy);
  g.stroke();
  g.strokeStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 5;
  g.lineWidth = 3.2;
  g.stroke();
  g.restore();
}

function drawAircraft(g, view, pos, headingDeg) {
  const [x, y] = toMap(view, pos.x, pos.z);
  g.save();
  g.translate(x, y);
  g.rotate((headingDeg * Math.PI) / 180);
  g.fillStyle = AMBER;
  g.shadowColor = AMBER;
  g.shadowBlur = 8;
  g.strokeStyle = 'rgba(10, 12, 13, 0.9)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, -9);
  g.lineTo(6, 7);
  g.lineTo(0, 3.5);
  g.lineTo(-6, 7);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.stroke();
  g.restore();
}

function drawNorth(g, w) {
  const x = w - 16;
  const y = 18;
  g.save();
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(x, y - 10);
  g.lineTo(x + 5, y + 3);
  g.lineTo(x, y);
  g.lineTo(x - 5, y + 3);
  g.closePath();
  g.fill();
  g.font = `700 10px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText('N', x, y + 5);
  g.restore();
}

function drawScale(g, view, h) {
  const metres = view.scale * 2000 > 70 ? 2000 : view.scale * 5000 > 70 ? 5000 : 1000;
  const px = metres * view.scale;
  const x = 8;
  const y = h - 10;
  g.save();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y - 4);
  g.lineTo(x, y);
  g.lineTo(x + px, y);
  g.lineTo(x + px, y - 4);
  g.stroke();
  g.font = `600 10px ${FONT}`;
  g.fillStyle = INK;
  g.textBaseline = 'bottom';
  g.fillText(`${metres / 1000} KM`, x + px + 4, y + 2);
  g.restore();
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
