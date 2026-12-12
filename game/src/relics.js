// Lanternfall — the 10 relics: passive keepsakes from elites, treasure rooms
// and the shop. combat.js and run.js read their flags by id.

export const RELIC_DEFS = [
  { id: 'brass-wick', name: 'Brass Wick', text: 'Gain 1 extra Energy on the first turn of each battle.' },
  { id: 'cracked-lens', name: 'Cracked Lens', text: 'Draw 1 extra card on the first turn of each battle.' },
  { id: 'iron-bell', name: 'Iron Bell', text: 'Start each battle with 6 Block.' },
  { id: 'ember-vial', name: 'Ember Vial', text: 'Enemies start each battle with 2 Burn.' },
  { id: 'coin-purse', name: 'Coin Purse', text: 'Gain 25% more gold from battles.' },
  { id: 'thick-gloves', name: 'Thick Gloves', text: 'Heal 2 HP after each battle.' },
  { id: 'sharpened-flint', name: 'Sharpened Flint', text: 'Start each battle with 1 Strength.' },
  { id: 'lucky-candle', name: 'Lucky Candle', text: 'Resting heals 10% more HP.' },
  { id: 'glass-key', name: 'Glass Key', text: 'Shop prices are 20% lower.' },
  { id: 'heartwood', name: 'Heartwood Charm', text: 'Gain 10 max HP (and heal 10).' },
];

const BY_ID = new Map(RELIC_DEFS.map((def) => [def.id, def]));

/** The definition for a relic id. */
export function relicDef(id) {
  return BY_ID.get(id);
}

/** A relic the keeper does not own yet, or null when all 10 are owned. */
export function rollRelic(ownedIds, rng) {
  const left = RELIC_DEFS.filter((def) => !ownedIds.includes(def.id));
  return left.length ? rng.pick(left).id : null;
}
