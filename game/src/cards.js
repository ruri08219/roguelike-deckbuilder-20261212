// Lanternfall — the 27 cards. Each definition carries its cost, kind
// (attack / skill / power), target shape, rarity, rules text, and the numbers
// combat.js applies. `up` holds the upgraded (+) numbers; a card instance is
// { id, upgraded } and cardNumbers() merges the two.

export const CARD_DEFS = [
  // ---- Attacks ------------------------------------------------------------
  { id: 'spark-jab', name: 'Spark Jab', cost: 1, kind: 'attack', target: 'enemy', rarity: 'starter',
    text: 'Deal 6 damage.', upText: 'Deal 9 damage.', dmg: 6, up: { dmg: 9 } },
  { id: 'ember-arc', name: 'Ember Arc', cost: 1, kind: 'attack', target: 'all', rarity: 'common',
    text: 'Deal 4 damage to ALL enemies.', upText: 'Deal 6 damage to ALL enemies.', dmg: 4, up: { dmg: 6 } },
  { id: 'twin-sparks', name: 'Twin Sparks', cost: 1, kind: 'attack', target: 'enemy', rarity: 'common',
    text: 'Deal 3 damage twice.', upText: 'Deal 4 damage twice.', dmg: 3, hits: 2, up: { dmg: 4 } },
  { id: 'flare-lance', name: 'Flare Lance', cost: 2, kind: 'attack', target: 'enemy', rarity: 'common',
    text: 'Deal 12 damage.', upText: 'Deal 16 damage.', dmg: 12, up: { dmg: 16 } },
  { id: 'cinder-step', name: 'Cinder Step', cost: 1, kind: 'attack', target: 'enemy', rarity: 'common',
    text: 'Deal 5 damage. Gain 4 Block.', upText: 'Deal 7 damage. Gain 6 Block.', dmg: 5, block: 4, up: { dmg: 7, block: 6 } },
  { id: 'hammerfall', name: 'Hammerfall', cost: 2, kind: 'attack', target: 'enemy', rarity: 'uncommon',
    text: 'Deal 9 damage. Draw 1 card.', upText: 'Deal 12 damage. Draw 1 card.', dmg: 9, draw: 1, up: { dmg: 12 } },
  { id: 'bell-ringer', name: 'Bell Ringer', cost: 2, kind: 'attack', target: 'enemy', rarity: 'uncommon',
    text: 'Deal 8 damage. Apply 1 Vulnerable.', upText: 'Deal 11 damage. Apply 2 Vulnerable.', dmg: 8, vulnerable: 1, up: { dmg: 11, vulnerable: 2 } },
  { id: 'oil-slick', name: 'Oil Slick', cost: 1, kind: 'attack', target: 'enemy', rarity: 'uncommon',
    text: 'Apply 2 Vulnerable. Deal 3 damage.', upText: 'Apply 3 Vulnerable. Deal 5 damage.', dmg: 3, vulnerable: 2, up: { dmg: 5, vulnerable: 3 } },
  { id: 'backdraft', name: 'Backdraft', cost: 1, kind: 'attack', target: 'enemy', rarity: 'uncommon',
    text: 'Deal damage equal to twice the target\'s Burn.', upText: 'Deal damage equal to 3 times the target\'s Burn.', burnScale: 2, up: { burnScale: 3 } },
  { id: 'falling-star', name: 'Falling Star', cost: 3, kind: 'attack', target: 'enemy', rarity: 'rare',
    text: 'Deal 20 damage.', upText: 'Deal 27 damage.', dmg: 20, up: { dmg: 27 } },
  { id: 'nova-bloom', name: 'Nova Bloom', cost: 3, kind: 'attack', target: 'all', rarity: 'rare',
    text: 'Deal 12 damage to ALL enemies. Apply 2 Burn to ALL.', upText: 'Deal 16 damage to ALL enemies. Apply 3 Burn to ALL.', dmg: 12, burn: 2, up: { dmg: 16, burn: 3 } },
  // ---- Skills -------------------------------------------------------------
  { id: 'hold-the-light', name: 'Hold the Light', cost: 1, kind: 'skill', target: 'self', rarity: 'starter',
    text: 'Gain 5 Block.', upText: 'Gain 8 Block.', block: 5, up: { block: 8 } },
  { id: 'kindle', name: 'Kindle', cost: 1, kind: 'skill', target: 'enemy', rarity: 'starter',
    text: 'Apply 3 Burn.', upText: 'Apply 5 Burn.', burn: 3, up: { burn: 5 } },
  { id: 'iron-shade', name: 'Iron Shade', cost: 2, kind: 'skill', target: 'self', rarity: 'common',
    text: 'Gain 11 Block.', upText: 'Gain 15 Block.', block: 11, up: { block: 15 } },
  { id: 'deep-breath', name: 'Deep Breath', cost: 1, kind: 'skill', target: 'self', rarity: 'common',
    text: 'Draw 2 cards.', upText: 'Draw 3 cards.', draw: 2, up: { draw: 3 } },
  { id: 'clear-sight', name: 'Clear Sight', cost: 0, kind: 'skill', target: 'self', rarity: 'common',
    text: 'Draw 1 card. Gain 2 Block.', upText: 'Draw 1 card. Gain 4 Block.', draw: 1, block: 2, up: { block: 4 } },
  { id: 'brace', name: 'Brace', cost: 1, kind: 'skill', target: 'self', rarity: 'common',
    text: 'Gain 2 Block for each card in your hand.', upText: 'Gain 3 Block for each card in your hand.', blockPerHand: 2, up: { blockPerHand: 3 } },
  { id: 'fan-the-flames', name: 'Fan the Flames', cost: 1, kind: 'skill', target: 'enemy', rarity: 'uncommon',
    text: 'Double the target\'s Burn (at least +2).', upText: 'Double the target\'s Burn (at least +4).', fanBurn: 2, up: { fanBurn: 4 } },
  { id: 'smoke-veil', name: 'Smoke Veil', cost: 1, kind: 'skill', target: 'enemy', rarity: 'uncommon',
    text: 'Apply 2 Weak.', upText: 'Apply 3 Weak.', weak: 2, up: { weak: 3 } },
  { id: 'lantern-oil', name: 'Lantern Oil', cost: 1, kind: 'skill', target: 'self', rarity: 'uncommon',
    text: 'Gain 1 Energy. Draw 1 card.', upText: 'Gain 2 Energy. Draw 1 card.', energy: 1, draw: 1, up: { energy: 2 } },
  { id: 'stoke', name: 'Stoke', cost: 0, kind: 'skill', target: 'self', rarity: 'uncommon',
    text: 'Lose 2 HP. Gain 1 Energy. Draw 1 card.', upText: 'Lose 1 HP. Gain 1 Energy. Draw 1 card.', selfHarm: 2, energy: 1, draw: 1, up: { selfHarm: 1 } },
  { id: 'warmth', name: 'Warmth', cost: 1, kind: 'skill', target: 'self', rarity: 'rare',
    text: 'Heal 3 HP. Gain 3 Block. Exhaust.', upText: 'Heal 5 HP. Gain 5 Block. Exhaust.', heal: 3, block: 3, exhaust: true, up: { heal: 5, block: 5 } },
  // ---- Powers -------------------------------------------------------------
  { id: 'steady-flame', name: 'Steady Flame', cost: 1, kind: 'power', target: 'self', rarity: 'uncommon',
    text: 'Power: gain 1 Strength.', upText: 'Power: gain 2 Strength.', strength: 1, up: { strength: 2 } },
  { id: 'thorn-lantern', name: 'Thorn Lantern', cost: 1, kind: 'power', target: 'self', rarity: 'uncommon',
    text: 'Power: gain 2 Thorns. Attackers take 2 damage.', upText: 'Power: gain 3 Thorns. Attackers take 3 damage.', thorns: 2, up: { thorns: 3 } },
  { id: 'ember-heart', name: 'Ember Heart', cost: 2, kind: 'power', target: 'self', rarity: 'rare',
    text: 'Power: at the start of your turn, gain 3 Block.', upText: 'Power: at the start of your turn, gain 5 Block.', turnBlock: 3, up: { turnBlock: 5 } },
  { id: 'bright-burning', name: 'Bright Burning', cost: 2, kind: 'power', target: 'self', rarity: 'rare',
    text: 'Power: Burn deals 2 more damage each tick.', upText: 'Power: Burn deals 3 more damage each tick.', burnBonus: 2, up: { burnBonus: 3 } },
  { id: 'wide-glow', name: 'Wide Glow', cost: 1, kind: 'power', target: 'self', rarity: 'rare',
    text: 'Power: draw 1 extra card each turn.', upText: 'Power: draw 1 extra card each turn. Gain 1 Energy now.', drawBonus: 1, up: { energy: 1 } },
];

const BY_ID = new Map(CARD_DEFS.map((def) => [def.id, def]));

/** The definition for a card id. */
export function cardDef(id) {
  return BY_ID.get(id);
}

/** A fresh card instance for the deck. */
export function makeCard(id, upgraded = false) {
  return { id, upgraded };
}

/** The numbers a card instance actually plays with (base merged with `up`). */
export function cardNumbers(card) {
  const def = BY_ID.get(card.id);
  return card.upgraded ? { ...def, ...def.up } : def;
}

/** The rules text a card instance shows. */
export function cardText(card) {
  const def = BY_ID.get(card.id);
  return card.upgraded ? def.upText : def.text;
}

/** The 10-card starter deck every run begins with. */
export function starterDeck() {
  return [
    makeCard('spark-jab'), makeCard('spark-jab'), makeCard('spark-jab'), makeCard('spark-jab'),
    makeCard('hold-the-light'), makeCard('hold-the-light'), makeCard('hold-the-light'), makeCard('hold-the-light'),
    makeCard('kindle'), makeCard('clear-sight'),
  ];
}

/** Three reward choices: mostly common, sometimes uncommon, rarely rare. */
export function rollCardRewards(rng) {
  const pool = { common: [], uncommon: [], rare: [] };
  for (const def of CARD_DEFS) if (pool[def.rarity]) pool[def.rarity].push(def.id);
  const picks = [];
  while (picks.length < 3) {
    const roll = rng.next();
    const rarity = roll < 0.62 ? 'common' : roll < 0.9 ? 'uncommon' : 'rare';
    const id = rng.pick(pool[rarity]);
    if (!picks.includes(id)) picks.push(id);
  }
  return picks.map((id) => makeCard(id));
}
