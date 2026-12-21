// The synth that plays soundComesFromTheFlight. It builds nothing until the player first presses a key or
// the pointer (browsers want a gesture before audio, and a page that never gets one stays silent without a
// warning). After that, every frame eases the standing voices toward the targets the flight asks for and
// fires the one-shots this frame's events answer. It only reads the run; it never writes to it or eats its
// events. M mutes (kept in localStorage); pause, the screens between flights and a hidden tab are silent.
import { SOUND_VOICES, soundFromFlight, soundsForEvents, heightCall } from '../../3-feel-and-polish/soundComesFromTheFlight.js';

const MUTE_KEY = 'kalderra-airlift-muted';
const MASTER_GAIN = 0.5;
const EASE_SEC = 0.06;
const MAX_ONE_SHOTS = 24;
const WAVES = { saw: 'sawtooth', square: 'square', sine: 'sine', triangle: 'triangle' };
const prefs = { muted: readMuted() };

/** Whether sound is on (not muted with M). The HUD can show this. */
export function soundIsOn() {
  return !prefs.muted;
}

/** Flip the mute and remember it. Returns whether sound is now on. */
export function toggleSound(synth) {
  prefs.muted = !prefs.muted;
  try {
    globalThis.localStorage?.setItem(MUTE_KEY, prefs.muted ? '1' : '0');
  } catch {
    // Storage can be blocked; the mute still holds for this visit.
  }
  if (synth && synth.ctx && prefs.muted) easeMaster(synth, 0);
  return !prefs.muted;
}

/** A synth that waits for the first key or pointer press on target (the window). Inert without WebAudio. */
export function createFlightSynth(target = globalThis) {
  const synth = { ctx: null, master: null, noise: null, voices: {}, oneShots: 0, live: false, run: null, events: null, radioLines: 0, cargoKg: 0, aglFt: 0 };
  if (!target || typeof target.addEventListener !== 'function') return synth;
  const Context = target.AudioContext ?? target.webkitAudioContext;
  const doc = target.document;
  const hidden = () => Boolean(doc && doc.hidden);
  const wake = (event) => {
    // Only a real key or pointer press may start sound: a key pressed for a gamepad is not a gesture.
    if (event.isTrusted === false) return;
    if (event.type === 'keydown' && event.code === 'KeyM' && !event.repeat) toggleSound(synth);
    if (typeof Context !== 'function') return;
    if (!synth.ctx) {
      try {
        buildGraph(synth, new Context());
      } catch {
        synth.ctx = null;
        return;
      }
    }
    if (synth.ctx.state === 'suspended' && !hidden()) synth.ctx.resume().catch(() => {});
  };
  target.addEventListener('keydown', wake);
  target.addEventListener('pointerdown', wake);
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', () => {
      if (!synth.ctx) return;
      if (hidden()) synth.ctx.suspend().catch(() => {});
      else synth.ctx.resume().catch(() => {});
    });
  }
  return synth;
}

/** One frame of a flown sortie: ease the voices and fire this frame's one-shots. active=false while paused. */
export function playFlightSound(synth, run, active) {
  if (!synth || !run || !run.flight) return;
  const flight = run.flight;
  const aglFt = Number(flight.read?.aglFt) || 0;
  const lines = run.radio?.log?.length ?? 0;
  const cargoKg = Number(run.cargoKg) || 0;
  if (synth.run !== run) {
    // A new sortie: start from where it stands, so nothing from the last one (or its start) is replayed.
    Object.assign(synth, { run, events: run.frameEvents, radioLines: lines, cargoKg, aglFt });
    return;
  }
  const fresh = run.frameEvents && run.frameEvents !== synth.events ? run.frameEvents.slice() : [];
  synth.events = run.frameEvents;
  if (lines > synth.radioLines) fresh.push({ type: 'radio-key' });
  if (cargoKg < synth.cargoKg - 0.5 && !flight.onGround) fresh.push({ type: 'crate-released' });
  const call = active ? heightCall(synth.aglFt, aglFt, !flight.onGround && (run.phase === 'approach' || Boolean(run.flags?.final))) : null;
  Object.assign(synth, { radioLines: lines, cargoKg, aglFt });
  if (!synth.ctx) return;
  const on = active && !prefs.muted;
  synth.live = on;
  easeMaster(synth, on ? MASTER_GAIN : 0);
  if (!on) return;
  const targets = soundFromFlight(flight, { buffet: run.stick?.buffet ?? 0, ashDensity: run.ash?.density ?? 0, vneKt: run.spec?.vneKt });
  const now = synth.ctx.currentTime;
  for (const [name, voice] of Object.entries(synth.voices)) easeVoice(voice, targets[name], now, synth.ctx.sampleRate);
  const shots = soundsForEvents(fresh);
  if (call) shots.push(...call.sounds);
  for (const shot of shots) playOneShot(synth, shot);
}

/** Silence everything (pause, hangar, briefing, debrief, title). Safe to call every frame. */
export function hushFlightSound(synth) {
  if (!synth || !synth.ctx || !synth.live) return;
  synth.live = false;
  easeMaster(synth, 0);
}

function readMuted() {
  try {
    return globalThis.localStorage?.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function buildGraph(synth, ctx) {
  synth.ctx = ctx;
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -16;
  squeeze.knee.value = 12;
  squeeze.ratio.value = 6;
  squeeze.attack.value = 0.004;
  squeeze.release.value = 0.2;
  squeeze.connect(ctx.destination);
  synth.master = ctx.createGain();
  synth.master.gain.value = 0;
  synth.master.connect(squeeze);
  const length = Math.floor(ctx.sampleRate * 2);
  synth.noise = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = synth.noise.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  for (const [name, [source, filterType, q]] of Object.entries(SOUND_VOICES)) {
    synth.voices[name] = buildVoice(synth, source, filterType, q);
  }
}

function buildVoice(synth, source, filterType, q) {
  const ctx = synth.ctx;
  const noisy = source === 'noise';
  const src = noisy ? ctx.createBufferSource() : ctx.createOscillator();
  if (noisy) {
    src.buffer = synth.noise;
    src.loop = true;
  } else {
    src.type = WAVES[source] ?? 'sawtooth';
    src.frequency.value = 60;
  }
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  // Amplitude pulse: the amp's gain sits at 1 - depth/2 and an LFO swings it by depth/2.
  const amp = ctx.createGain();
  const lfo = ctx.createOscillator();
  const swing = ctx.createGain();
  swing.gain.value = 0;
  lfo.frequency.value = 1;
  lfo.connect(swing).connect(amp.gain);
  const level = ctx.createGain();
  level.gain.value = 0;
  src.connect(filter).connect(amp).connect(level).connect(synth.master);
  if (noisy) src.start(0, Math.random() * 1.9);
  else src.start();
  lfo.start();
  return { noisy, src, filter, amp, lfo, swing, level };
}

function easeVoice(voice, target, now, sampleRate) {
  if (!target) return;
  const top = sampleRate / 2 - 200;
  const hz = clampHz(target.hz, top);
  if (voice.noisy) ease(voice.filter.frequency, hz, now);
  else {
    ease(voice.src.frequency, hz, now);
    ease(voice.filter.frequency, clampHz(target.cut || hz * 8, top), now);
  }
  const depth = Math.min(1, Math.max(0, Number(target.depth) || 0));
  ease(voice.amp.gain, 1 - depth / 2, now);
  ease(voice.swing.gain, depth / 2, now);
  ease(voice.lfo.frequency, Math.min(60, Math.max(0.01, Number(target.pulseHz) || 0.01)), now);
  ease(voice.level.gain, Math.min(0.6, Math.max(0, Number(target.gain) || 0)), now);
}

function playOneShot(synth, shot) {
  if (synth.oneShots >= MAX_ONE_SHOTS) return;
  const ctx = synth.ctx;
  const top = ctx.sampleRate / 2 - 200;
  const start = ctx.currentTime + Math.max(0, Number(shot.at) || 0);
  const sec = Math.min(2, Math.max(0.02, Number(shot.sec) || 0.1));
  const peak = Math.min(0.6, Math.max(0.0002, Number(shot.gain) || 0));
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, start + sec);
  env.connect(synth.master);
  let src;
  if (shot.shape === 'noise') {
    src = ctx.createBufferSource();
    src.buffer = synth.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = clampHz(shot.hz, top);
    filter.Q.value = Math.max(0.1, Number(shot.q) || 1);
    src.connect(filter).connect(env);
    src.start(start, Math.random() * 1.5);
  } else {
    src = ctx.createOscillator();
    src.type = WAVES[shot.wave] ?? 'sine';
    src.frequency.setValueAtTime(clampHz(shot.hz, top), start);
    src.frequency.exponentialRampToValueAtTime(clampHz(shot.toHz || shot.hz, top), start + sec);
    src.connect(env);
    src.start(start);
  }
  src.stop(start + sec + 0.05);
  synth.oneShots += 1;
  src.onended = () => {
    synth.oneShots = Math.max(0, synth.oneShots - 1);
    env.disconnect();
  };
}

function easeMaster(synth, value) {
  ease(synth.master.gain, value, synth.ctx.currentTime);
}

function ease(param, value, now) {
  if (Number.isFinite(value)) param.setTargetAtTime(value, now, EASE_SEC);
}

function clampHz(hz, top) {
  const value = Number(hz);
  return Number.isFinite(value) ? Math.min(top, Math.max(10, value)) : 440;
}
