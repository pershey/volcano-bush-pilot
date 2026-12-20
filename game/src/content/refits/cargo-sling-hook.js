// Refit: cargo sling hook. A release hook under the belly for a netted load hung on a strop.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'cargo-sling-hook',
  name: 'Cargo sling hook',
  slot: 'cargo',
  costKr: 240,
  unlockSortie: 5,
  summary: 'Hangs more cargo for a light fitting. The swinging load makes the wing quit earlier.',
  modify: { payloadKgAdd: 90, emptyKgAdd: 6, stallKtAdd: 2 },
};
