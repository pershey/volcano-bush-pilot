// The pieces around the lit instrument row. Above it: the radio as a one-line caption (who is speaking and
// what they said) and the warning lamps in one row (stall, over-speed, ash, low fuel, engine, strip
// closing). In the bottom right corner: how the aircraft is answering right now: how much of the cruise
// control response the pilot has at this speed, the throttle, flaps and brake, and what the camera is doing.
import { controlResponsePct } from '../../3-feel-and-polish/controlsAnswerAtEverySpeed.js';
import { CAMERA_RULES } from '../../3-feel-and-polish/cameraNeverFightsThePilot.js';
import { latestRadio } from '../flight/radioOperator.js';
import { el, setText, setClass, panel, bar } from './dom.js';

const LAMPS = [
  { id: 'stall', text: 'STALL', bad: true },
  { id: 'overspeed', text: 'OVERSPEED', bad: true },
  { id: 'ash', text: 'IN ASH', bad: false },
  { id: 'lowFuel', text: 'LOW FUEL', bad: true },
  { id: 'engine', text: 'ENGINE', bad: false },
  { id: 'closing', text: 'CLOSING', bad: true },
];

/** Build the radio caption and the row of warning lamps; returns update(run, readings). */
export function buildRadioBoard(parent) {
  const caption = el('div', 'hud-radio', null, parent);
  el('span', 'hud-radio-tag', 'RADIO', caption);
  const who = el('span', 'hud-radio-who', '', caption);
  const text = el('span', 'hud-radio-text', '', caption);
  const grid = el('div', 'hud-lamps', null, parent);
  const lamps = LAMPS.map((lamp) => ({ ...lamp, node: el('div', 'hud-lamp', lamp.text, grid) }));

  return (run, readings) => {
    const line = latestRadio(run.radio, run.timeSec, 9) ?? run.radio.log[run.radio.log.length - 1];
    setText(who, line ? String(line.speaker).toUpperCase() : 'DISPATCH');
    setText(text, line ? line.text : 'Channel open.');
    const lit = {
      stall: readings.warn.stall || run.flight.stalled,
      overspeed: readings.warn.overspeed,
      ash: run.ash.inside,
      lowFuel: run.fuel.state !== 'OK',
      engine: run.flight.mods.powerMul < 0.99 || !run.flight.engineOn,
      closing: run.stripClosesInSec < 120,
    };
    for (const lamp of lamps) setClass(lamp.node, lit[lamp.id] ? `hud-lamp on${lamp.bad ? ' bad' : ''}` : 'hud-lamp');
  };
}

/** Build the control feel board; returns update(run, viewName). */
export function buildFeelBoard(parent) {
  const { board } = panel(parent, 'hud-corner right hud-feel', 'CONTROLS ANSWER');
  const answer = row(board, 'RESPONSE');
  const answerBar = bar(board);
  const throttle = row(board, 'THROTTLE');
  const throttleBar = bar(board);
  const flaps = row(board, 'FLAP \u00b7 BRK');
  const view = row(board, 'CAMERA');

  return (run, viewName) => {
    const pct = controlResponsePct(run.flight);
    setText(answer, `${pct}%`);
    setClass(answer, pct >= 80 ? 'good' : pct >= 55 ? 'warn' : 'bad');
    answerBar(pct / 100, pct >= 80 ? 'good' : pct >= 55 ? '' : 'bad');
    setText(throttle, `${Math.round(run.stick.throttle * 100)}%`);
    throttleBar(run.stick.throttle, run.throttle.grade === 'bad' ? 'bad' : '');
    const flapWord = run.flight.mods.flapsJam ? 'JAM' : run.flight.flaps < 0.05 ? 'UP' : run.flight.flaps < 0.75 ? 'HALF' : 'FULL';
    setText(flaps, `${flapWord} \u00b7 ${run.stick.brake > 0 ? 'ON' : 'OFF'}`);
    // The camera's name; how far behind the aircraft it follows rides on the row's tooltip.
    setText(view, viewName.replace(' VIEW', ''));
    const lag = `Follows ${CAMERA_RULES.chaseLagSec} s behind`;
    if (view.title !== lag) view.title = lag;
  };
}

function row(parent, label) {
  const line = el('div', 'hud-feel-row', null, parent);
  el('span', 'label', label, line);
  return el('b', '', '', line);
}
