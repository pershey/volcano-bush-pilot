// Refit: belly pod. A plywood-and-canvas pannier slung under the fuselage for whatever will not fit inside.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'belly-pod',
  name: 'Belly pod',
  slot: 'cargo',
  costKr: 360,
  unlockSortie: 6,
  summary: 'A lot more cargo, slung in the wind. Heavier, slower and the drag never goes away.',
  modify: { payloadKgAdd: 180, emptyKgAdd: 30, dragMul: 1.06 },
};
