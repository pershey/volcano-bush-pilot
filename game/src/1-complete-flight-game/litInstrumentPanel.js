// The lit instrument panel: eight round gauges in one row on a dark riveted plate, drawn on a 2D canvas.
// Each dial has a glowing needle, a glowing number for the value it shows and its name underneath, so a
// pilot can read the needle at a glance or the number when it matters. A gauge in trouble rims in red.
// Dark faces with amber and cream light read the same at dawn, noon and dusk. Imports nothing.

const FONT = "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif";
// The same values as KALDERRA_PALETTE.hud, plus the dim cream of palette.css.
const [INK, AMBER, GREEN, RED, TEAL, DIM, PLATE] = ['#f4ead2', '#ffc247', '#8fe3a0', '#ff5a48', '#6fd6d0', '#b9ad92', 'rgba(22, 26, 28, 0.78)'];
// The plate is laid out at 880 x 172 and scaled to the canvas: one 110 px cell per gauge, dial radius 50.
const [DESIGN_W, DESIGN_H, CELL, R, CY] = [880, 172, 110, 50, 64];
const START = (135 * Math.PI) / 180;
const SWEEP = (270 * Math.PI) / 180;
const DEG = Math.PI / 180;

/** Draw the whole panel for one frame from the instrument readings (see instrumentsFlownNotDrawn.js). */
export function drawLitInstrumentPanel(panel, r, timeSec = 0) {
  fitCanvas(panel);
  const g = panel.ctx;
  const { scale, offsetX, offsetY, dpr } = panel;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, panel.cssW, panel.cssH);
  g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
  drawPlate(g);
  const w = r.warn ?? {};
  const blink = 0.55 + 0.45 * Math.sin(timeSec * 7);
  const gauges = [
    ['AIRSPEED', airspeed, w.stall || w.overspeed], ['ATTITUDE', attitude, w.stall],
    ['ALTIMETER', altimeter, false], ['TURN & SLIP', turnSlip, false],
    ['HEADING', heading, false], ['VERT SPEED', vertical, false],
    ['ENGINE RPM', engine, w.ash], ['FUEL', fuel, w.lowFuel],
  ];
  gauges.forEach(([name, draw, warn], i) => {
    const cx = CELL / 2 + i * CELL;
    drawFace(g, cx, warn ? blink : 0);
    g.save();
    draw(g, cx, r);
    g.restore();
    text(g, name, cx, CY + R + 22, `600 14px ${FONT}`, warn ? RED : DIM);
  });
}

/** Set up a canvas for the panel; its CSS size (about 880 x 172) is the caller's to choose. */
export function createLitInstrumentPanel(canvas) {
  const panel = { canvas, ctx: canvas.getContext('2d'), dpr: 0, cssW: 0, cssH: 0, scale: 1, offsetX: 0, offsetY: 0 };
  fitCanvas(panel);
  return panel;
}

function fitCanvas(panel) {
  const { canvas } = panel;
  const cssW = canvas.clientWidth || DESIGN_W;
  const cssH = canvas.clientHeight || DESIGN_H;
  const dpr = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
  if (cssW === panel.cssW && cssH === panel.cssH && dpr === panel.dpr) return;
  Object.assign(panel, { cssW, cssH, dpr });
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  panel.scale = Math.min(cssW / DESIGN_W, cssH / DESIGN_H);
  panel.offsetX = (cssW - DESIGN_W * panel.scale) / 2;
  panel.offsetY = (cssH - DESIGN_H * panel.scale) / 2;
}

function drawPlate(g) {
  roundRect(g, 1, 1, DESIGN_W - 2, DESIGN_H - 2, 14);
  g.fillStyle = PLATE;
  g.fill();
  g.strokeStyle = 'rgba(244, 234, 210, 0.22)';
  g.lineWidth = 1.5;
  g.stroke();
  for (let i = 0; i <= 8; i++) {
    const x = i === 0 ? 9 : i === 8 ? DESIGN_W - 9 : i * CELL;
    for (const y of [10, DESIGN_H - 10]) {
      disc(g, x, y, 2.6, '#3a3f42');
      disc(g, x - 0.7, y - 0.7, 1.1, 'rgba(244, 234, 210, 0.35)');
    }
  }
}

function drawFace(g, cx, warnGlow) {
  disc(g, cx, CY, R + 4, '#23282b');
  g.save();
  g.lineWidth = warnGlow ? 3.5 : 2;
  glow(g, warnGlow ? RED : 'rgba(244, 234, 210, 0.3)', warnGlow ? 14 * warnGlow : 0);
  g.stroke();
  g.restore();
  const face = g.createRadialGradient(cx, CY - 14, 6, cx, CY, R);
  face.addColorStop(0, '#1a1f22');
  face.addColorStop(1, '#0d1012');
  disc(g, cx, CY, R, face);
}

// Value to canvas angle on a 270 degree dial that opens at the bottom.
function dialAngle(value, min, max) {
  return START + SWEEP * Math.min(1, Math.max(0, (value - min) / (max - min)));
}

function band(g, cx, a0, a1, color, radius = R - 5, width = 6) {
  g.beginPath();
  g.arc(cx, CY, radius, a0, a1);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

function ticks(g, cx, min, max, major, minor, labelEvery, toAngle, fmt = (v) => String(v)) {
  const isStep = (v, s) => Math.abs(v / s - Math.round(v / s)) < 1e-6;
  g.strokeStyle = INK;
  for (let v = min; v <= max + 1e-6; v += minor) {
    const a = toAngle(v);
    const isMajor = isStep(v, major);
    g.lineWidth = isMajor ? 2.2 : 1.2;
    ray(g, cx, a, R - (isMajor ? 12 : 7), R - 2);
    // Numerals stay out of the lower middle of the dial, where the number window sits.
    if (labelEvery && isStep(v, labelEvery) && Math.sin(a) < 0.55) text(g, fmt(v), ...polar(cx, a, R - 21), `600 11px ${FONT}`, INK);
  }
}

function needle(g, cx, angle, length, color = AMBER, width = 3.6, tail = 10) {
  g.save();
  glow(g, color, 9);
  g.lineCap = 'round';
  g.lineWidth = width;
  poly(g, [polar(cx, angle, -tail), polar(cx, angle, length)]).stroke();
  g.restore();
  disc(g, cx, CY, 4.5, '#3a3f42');
}

// The glowing number window: the value as a numeral and its unit, sitting in the lower part of the dial.
function readout(g, cx, value, unit, color = AMBER, y = CY + 24) {
  g.font = `700 20px ${FONT}`;
  const w = Math.max(38, g.measureText(value).width + 10);
  roundRect(g, cx - w / 2, y - 12, w, 22, 4);
  g.fillStyle = 'rgba(5, 7, 8, 0.88)';
  g.fill();
  g.strokeStyle = 'rgba(244, 234, 210, 0.18)';
  g.lineWidth = 1;
  g.stroke();
  g.save();
  glow(g, color, 8);
  text(g, value, cx, y + 0.5, `700 20px ${FONT}`, color);
  g.restore();
  if (unit) text(g, unit, cx, y + 18, `600 10px ${FONT}`, DIM);
}

function airspeed(g, cx, r) {
  const max = Math.ceil((r.vneKt * 1.15) / 20) * 20;
  const at = (v) => dialAngle(v, 0, max);
  band(g, cx, at(r.stallKt * 0.85), at(r.stallKt * 1.3), INK, R - 11, 4);
  band(g, cx, at(r.stallKt), at(r.cruiseKt), GREEN);
  band(g, cx, at(r.cruiseKt), at(r.vneKt), AMBER);
  band(g, cx, at(r.vneKt) - 0.02, at(r.vneKt) + 0.02, RED, R - 7, 10);
  ticks(g, cx, 0, max, 20, 10, 40, at, (v) => (v === 0 ? '' : String(v)));
  needle(g, cx, at(r.airspeedKt), R - 8, INK);
  readout(g, cx, String(Math.round(r.airspeedKt)), 'KT', r.warn?.stall || r.warn?.overspeed ? RED : AMBER);
}

function attitude(g, cx, r) {
  const ppd = 1.7;
  const roll = r.rollDeg * DEG;
  g.save();
  g.beginPath();
  g.arc(cx, CY, R - 1, 0, Math.PI * 2);
  g.clip();
  g.translate(cx, CY);
  g.rotate(-roll);
  g.translate(0, r.pitchDeg * ppd);
  g.fillStyle = '#25586a';
  g.fillRect(-R * 2, -R * 3, R * 4, R * 3);
  g.fillStyle = '#5c4124';
  g.fillRect(-R * 2, 0, R * 4, R * 3);
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-R * 2, 0);
  g.lineTo(R * 2, 0);
  for (const p of [-20, -10, 10, 20]) {
    const half = Math.abs(p) === 10 ? 16 : 11;
    g.moveTo(-half, -p * ppd);
    g.lineTo(half, -p * ppd);
    text(g, String(Math.abs(p)), half + 8, -p * ppd, `600 9px ${FONT}`, INK);
  }
  g.stroke();
  g.restore();
  // Bank scale on the fixed bezel, the bank pointer that turns with the horizon, the aircraft on the case.
  g.strokeStyle = INK;
  for (const b of [-60, -30, -20, -10, 0, 10, 20, 30, 60]) {
    g.lineWidth = b % 30 === 0 ? 2.4 : 1.4;
    ray(g, cx, (b - 90) * DEG, R - (b % 30 === 0 ? 10 : 6), R - 1);
  }
  const pa = -Math.PI / 2 - roll;
  glow(g, AMBER, 8);
  tri(g, polar(cx, pa, R - 11), polar(cx, pa + 0.12, R - 21), polar(cx, pa - 0.12, R - 21));
  g.lineWidth = 4;
  g.lineCap = 'round';
  poly(g, [[cx - 26, CY], [cx - 9, CY], [cx, CY + 6], [cx + 9, CY], [cx + 26, CY]]).stroke();
  g.shadowBlur = 0;
  const p = Math.round(r.pitchDeg);
  readout(g, cx, `${p > 0 ? '+' : ''}${p}\u00b0`, null, r.warn?.stall ? RED : AMBER, CY + 33);
}

function altimeter(g, cx, r) {
  const at = (v) => -Math.PI / 2 + (v / 1000) * Math.PI * 2;
  ticks(g, cx, 0, 980, 100, 20, 100, at, (v) => String(v / 100));
  const ft = Math.max(0, r.altitudeFt);
  needle(g, cx, -Math.PI / 2 + ((ft % 10000) / 10000) * Math.PI * 2, R - 26, AMBER, 6, 6);
  needle(g, cx, at(ft % 1000), R - 7, INK, 3.2);
  readout(g, cx, String(Math.round(ft / 10) * 10), 'FT');
}

function turnSlip(g, cx, r) {
  g.strokeStyle = INK;
  for (const side of [-1, 1]) {
    for (const rate of [0, 3]) {
      g.lineWidth = rate ? 3 : 2;
      ray(g, cx, -Math.PI / 2 + side * rate * ((20 * DEG) / 3), R - 13, R - 3);
    }
    text(g, side < 0 ? 'L' : 'R', cx + side * 34, CY - 30, `700 12px ${FONT}`, INK);
  }
  // The ball rides a curved tube under the needle.
  const tubeY = CY + 12;
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(244, 234, 210, 0.14)';
  g.beginPath();
  g.moveTo(cx - 30, tubeY - 4);
  g.quadraticCurveTo(cx, tubeY + 6, cx + 30, tubeY - 4);
  g.stroke();
  g.lineWidth = 1.5;
  g.strokeStyle = DIM;
  for (const s of [-1, 1]) poly(g, [[cx + s * 7, tubeY - 6], [cx + s * 7, tubeY + 8]]).stroke();
  const bx = Math.max(-1, Math.min(1, r.slipBall)) * 24;
  g.save();
  glow(g, Math.abs(r.slipBall) > 0.25 ? AMBER : INK, 8);
  disc(g, cx + bx, tubeY + 1 - (bx * bx) / 120, 5.5);
  g.restore();
  const tilt = Math.max(-0.75, Math.min(0.75, (r.turnRateDps / 3) * 20 * DEG));
  needle(g, cx, -Math.PI / 2 + tilt, R - 8, AMBER, 4, 0);
  const rate = Math.abs(r.turnRateDps);
  const side = rate < 0.1 ? '' : r.turnRateDps > 0 ? 'R' : 'L';
  readout(g, cx, `${side}${rate.toFixed(1)}\u00b0`, null, AMBER, CY + 34);
}

function heading(g, cx, r) {
  const at = (deg) => -Math.PI / 2 + (deg - r.headingDeg) * DEG;
  g.strokeStyle = INK;
  for (let d = 0; d < 360; d += 10) {
    const a = at(d);
    const major = d % 30 === 0;
    g.lineWidth = major ? 2.2 : 1.2;
    ray(g, cx, a, R - (major ? 10 : 6), R - 2);
    if (!major) continue;
    const letter = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d];
    g.save();
    g.translate(...polar(cx, a, R - 19));
    g.rotate(a + Math.PI / 2);
    text(g, letter ?? String(d / 10), 0, 0, letter ? `700 14px ${FONT}` : `600 10px ${FONT}`, letter === 'N' ? AMBER : INK);
    g.restore();
  }
  g.save();
  if (r.targetBearingDeg !== null && r.targetBearingDeg !== undefined) {
    const a = at(r.targetBearingDeg);
    glow(g, TEAL, 8);
    tri(g, polar(cx, a, R - 3), polar(cx, a + 0.13, R + 4), polar(cx, a - 0.13, R + 4));
  }
  // Fixed lubber line and a small aircraft at the centre.
  glow(g, AMBER, 8);
  tri(g, [cx, CY - R + 14], [cx - 5, CY - R + 2], [cx + 5, CY - R + 2]);
  g.lineWidth = 3;
  g.lineCap = 'round';
  poly(g, [[cx, CY - 14], [cx, CY + 8]]).stroke();
  poly(g, [[cx - 10, CY - 4], [cx + 10, CY - 4]]).stroke();
  g.restore();
  readout(g, cx, String(Math.round(r.headingDeg) % 360).padStart(3, '0'), null, AMBER, CY + 26);
}

function vertical(g, cx, r) {
  const at = (v) => Math.PI + (Math.max(-2000, Math.min(2000, v)) / 2000) * 170 * DEG;
  ticks(g, cx, -2000, 2000, 500, 100, 500, at, (v) => (v === -2000 ? '' : String(Math.abs(v) / 100)));
  text(g, 'UP', cx + 16, CY - 12, `600 10px ${FONT}`, DIM);
  text(g, 'DN', cx + 16, CY + 6, `600 10px ${FONT}`, DIM);
  needle(g, cx, at(r.verticalFpm), R - 8, INK);
  const v = Math.round(r.verticalFpm / 10) * 10;
  readout(g, cx + 4, `${v > 0 ? '+' : ''}${v}`, 'FPM', v < -1000 ? RED : AMBER, CY + 25);
}

function engine(g, cx, r) {
  const at = (v) => dialAngle(v, 0, 3000);
  band(g, cx, at(1800), at(2550), GREEN);
  band(g, cx, at(2700) - 0.02, at(2700) + 0.02, RED, R - 7, 10);
  ticks(g, cx, 0, 3000, 500, 100, 1000, at, (v) => String(v / 100));
  needle(g, cx, at(r.rpm), R - 8, INK);
  readout(g, cx, String(Math.round(r.rpm / 10) * 10), 'RPM', r.warn?.ash ? RED : AMBER);
}

function fuel(g, cx, r) {
  const max = Math.max(1, r.maxFuelL);
  const at = (v) => dialAngle(v, 0, max);
  band(g, cx, at(0), at(r.reserveL), RED, R - 5, 8);
  band(g, cx, at(r.reserveL), at(max), 'rgba(143, 227, 160, 0.45)');
  ticks(g, cx, 0, max, max / 4, max / 8, max / 4, at, (v) => (v === 0 ? 'E' : v >= max - 1e-6 ? 'F' : v === max / 2 ? '\u00bd' : ''));
  needle(g, cx, at(r.fuelL), R - 8, INK);
  readout(g, cx, String(Math.round(r.fuelL)), 'L', r.warn?.lowFuel ? RED : AMBER);
}

function text(g, str, x, y, font, color, align = 'center') {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

function glow(g, color, blur) {
  g.fillStyle = color;
  g.strokeStyle = color;
  g.shadowColor = color;
  g.shadowBlur = blur;
}

function polar(cx, a, radius) {
  return [cx + Math.cos(a) * radius, CY + Math.sin(a) * radius];
}

function ray(g, cx, a, r0, r1) {
  poly(g, [polar(cx, a, r0), polar(cx, a, r1)]).stroke();
}

function tri(g, a, b, c) {
  poly(g, [a, b, c]).closePath();
  g.fill();
}

// Starts a fresh path through the points and returns the context, so a stroke() can follow.
function poly(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  return g;
}

function disc(g, x, y, radius, fill) {
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  if (fill) g.fillStyle = fill;
  g.fill();
}

function roundRect(g, x, y, w, h, rad) {
  g.beginPath();
  g.roundRect(x, y, w, h, rad);
}
