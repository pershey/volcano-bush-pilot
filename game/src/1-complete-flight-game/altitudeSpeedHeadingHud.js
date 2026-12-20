// The altitude, speed and heading readout: three boxes in a row at the top of the screen with the numbers
// a pilot checks every few seconds. Speed carries the margin above the stall, heading carries the compass
// point and a short tape, altitude carries the height above the ground and the climb or sink. Every
// number comes from the instrument readings, so the HUD and the needles always agree. Imports nothing.

const FONT = "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif";
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const TAPE_W = 116;
const SPAN = 50;
const TAPE_H = 18;

/** Build the three readout boxes inside container; update(readings) refreshes them every frame. */
export function buildAltitudeSpeedHeadingHud(container) {
  const element = make('div', 'asr-strip');
  const speed = box(element, 'SPEED', 'KT');
  const heading = box(element, 'HEADING', '\u00b0');
  const altitude = box(element, 'ALTITUDE', 'FT');
  const stall = make('span', 'asr-sub-text', speed.sub);
  const point = make('span', 'asr-point', heading.sub);
  const tape = make('canvas', 'asr-tape', heading.sub);
  const agl = make('span', 'asr-sub-text', altitude.sub);
  const climb = make('span', 'asr-climb', altitude.sub);
  const dpr = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
  tape.width = TAPE_W * dpr;
  tape.height = TAPE_H * dpr;
  tape.style.width = `${TAPE_W}px`;
  tape.style.height = `${TAPE_H}px`;
  const tapeCtx = tape.getContext('2d');
  container?.appendChild(element);
  const last = {};

  function set(key, node, text) {
    if (last[key] !== text) {
      last[key] = text;
      node.textContent = text;
    }
  }

  function update(r) {
    const kt = Math.round(r.airspeedKt);
    set('kt', speed.big, String(kt));
    const margin = Math.round(r.airspeedKt - r.stallKt);
    set('stall', stall, r.warn?.overspeed ? `VNE ${Math.round(r.vneKt)}` : `STALL ${margin >= 0 ? '+' : '\u2212'}${Math.abs(margin)}`);
    speed.root.classList.toggle('asr-warn', Boolean(r.warn?.stall || r.warn?.overspeed));
    stall.classList.toggle('asr-tight', margin < 12);

    const hdg = ((Math.round(r.headingDeg) % 360) + 360) % 360;
    set('hdg', heading.big, String(hdg).padStart(3, '0'));
    set('point', point, POINTS[Math.round(hdg / 22.5) % 16]);
    drawTape(tapeCtx, dpr, r.headingDeg, r.targetBearingDeg);

    const ft = Math.round(Math.max(0, r.altitudeFt) / 10) * 10;
    set('ft', altitude.big, ft.toLocaleString('en-US'));
    // A fitted radar altimeter reads the last 500 ft to the foot; without one the height above ground is to the nearest ten.
    set('agl', agl, r.radarAltimeter && r.aglFt < 500 ? `RADAR ${Math.round(r.aglFt)} FT` : `AGL ${Math.round(r.aglFt / 10) * 10} FT`);
    const fpm = Math.round(r.verticalFpm / 10) * 10;
    const arrow = Math.abs(fpm) < 50 ? '\u25c6' : fpm > 0 ? '\u25b2' : '\u25bc';
    set('fpm', climb, `${arrow} ${Math.abs(fpm)} FPM`);
    climb.classList.toggle('asr-sink', fpm < -800);
    altitude.root.classList.toggle('asr-warn', r.aglFt < 150 && fpm < -800);
  }

  return { element, update };
}

function box(parent, name, unit) {
  const root = make('div', 'asr-box', parent);
  make('div', 'asr-label', root).textContent = name;
  const row = make('div', 'asr-row', root);
  const big = make('span', 'asr-big', row);
  make('span', 'asr-unit', row).textContent = unit;
  const sub = make('div', 'asr-sub', root);
  return { root, big, sub };
}

function make(tag, className, parent) {
  const node = document.createElement(tag);
  node.className = className;
  parent?.appendChild(node);
  return node;
}

// A short heading tape: 60 degrees either side, ticks every 10, cardinal letters, the target as a teal mark.
function drawTape(g, dpr, headingDeg, targetDeg) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, TAPE_W, TAPE_H);
  const ppd = TAPE_W / (SPAN * 2);
  const mid = TAPE_W / 2;
  g.font = `700 11px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  const first = Math.ceil((headingDeg - SPAN) / 10) * 10;
  for (let d = first; d <= headingDeg + SPAN; d += 10) {
    const x = mid + (d - headingDeg) * ppd;
    const norm = ((d % 360) + 360) % 360;
    const letter = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm];
    g.fillStyle = letter ? '#ffc247' : 'rgba(244, 234, 210, 0.75)';
    g.fillRect(x - 0.75, 0, 1.5, norm % 30 === 0 ? 6 : 4);
    if (letter) g.fillText(letter, x, 7);
    else if (norm % 30 === 0) g.fillText(String(norm / 10), x, 7);
  }
  if (targetDeg !== null && targetDeg !== undefined) {
    const off = ((((targetDeg - headingDeg) % 360) + 540) % 360) - 180;
    const x = mid + Math.max(-SPAN, Math.min(SPAN, off)) * ppd;
    g.fillStyle = '#6fd6d0';
    g.beginPath();
    g.moveTo(x, 7);
    g.lineTo(x - 5, 0);
    g.lineTo(x + 5, 0);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#f4ead2';
  g.fillRect(mid - 1, 0, 2, TAPE_H);
}
