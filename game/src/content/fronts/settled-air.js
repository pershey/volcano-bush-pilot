// Front 1: Settled Air. The default: the sortie flies in exactly the wind its brief gives, no gusts.
// Every number is neutral, so a sortie flown under Settled Air is the sortie as written.
export default {
  id: 'settled-air',
  order: 1,
  name: 'Settled Air',
  summary: 'The wind in the brief and nothing else: steady, honest, and paid at the standard rate.',
  windKtAdd: 0,
  windKtMul: 1,
  veerDeg: 0,
  gustKt: 0,
  gustPeriodSec: 0,
  downdraftMs: 0,
  payMul: 1,
};
