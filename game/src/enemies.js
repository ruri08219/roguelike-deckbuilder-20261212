// Lanternfall — the tower's inhabitants. Each enemy has a body (shape + hue
// the renderer draws), base HP, and an intent pattern it cycles through.
// An intent is { kind, amount, hits }: attack / block / buff / weak /
// vulnerable / steal / heal. The pattern is what the player plans around:
// the intent bubble always shows the NEXT move before it lands.

export const ENEMY_DEFS = [
  { id: 'wick-imp', name: 'Wick Imp', hp: 18, shape: 'imp', hue: '#ff8c42', elite: false,
    pattern: [ { kind: 'attack', amount: 5 }, { kind: 'attack', amount: 7 }, { kind: 'block', amount: 6 } ] },
  { id: 'soot-bat', name: 'Soot Bat', hp: 14, shape: 'bat', hue: '#9b7ede', elite: false,
    pattern: [ { kind: 'attack', amount: 4 }, { kind: 'attack', amount: 4, hits: 2 }, { kind: 'attack', amount: 6 } ] },
  { id: 'drowned-acolyte', name: 'Drowned Acolyte', hp: 24, shape: 'acolyte', hue: '#5ec8b4', elite: false,
    pattern: [ { kind: 'attack', amount: 6 }, { kind: 'weak', amount: 1 }, { kind: 'attack', amount: 9 } ] },
  { id: 'glass-moth', name: 'Glass Moth', hp: 16, shape: 'moth', hue: '#a8d8ea', elite: false,
    pattern: [ { kind: 'buff', amount: 1 }, { kind: 'attack', amount: 4, hits: 2 }, { kind: 'attack', amount: 5, hits: 2 } ] },
  { id: 'rust-hound', name: 'Rust Hound', hp: 28, shape: 'hound', hue: '#ef6461', elite: false,
    pattern: [ { kind: 'attack', amount: 8 }, { kind: 'vulnerable', amount: 1 }, { kind: 'attack', amount: 10 } ] },
  { id: 'lantern-thief', name: 'Lantern Thief', hp: 22, shape: 'thief', hue: '#f2c14e', elite: false,
    pattern: [ { kind: 'attack', amount: 6 }, { kind: 'steal', amount: 12 }, { kind: 'attack', amount: 8 } ] },
  { id: 'tide-serpent', name: 'Tide Serpent', hp: 36, shape: 'serpent', hue: '#6ea8fe', elite: false,
    pattern: [ { kind: 'attack', amount: 10 }, { kind: 'heal', amount: 6 }, { kind: 'attack', amount: 12 } ] },
  { id: 'bell-wraith', name: 'Bell Wraith', hp: 34, shape: 'wraith', hue: '#c9bda3', elite: true,
    pattern: [ { kind: 'attack', amount: 11 }, { kind: 'attack', amount: 6, hits: 2 }, { kind: 'weak', amount: 2 }, { kind: 'attack', amount: 13 } ] },
  { id: 'candle-golem', name: 'Candle Golem', hp: 44, shape: 'golem', hue: '#ffd166', elite: true,
    pattern: [ { kind: 'block', amount: 10 }, { kind: 'attack', amount: 14 }, { kind: 'attack', amount: 9 }, { kind: 'buff', amount: 2 } ] },
  { id: 'hollow-bell', name: 'The Hollow Bell', hp: 105, shape: 'bell', hue: '#e8d9b0', elite: true, boss: true,
    pattern: [ { kind: 'attack', amount: 11 }, { kind: 'vulnerable', amount: 1 }, { kind: 'attack', amount: 7, hits: 2 }, { kind: 'block', amount: 12 }, { kind: 'attack', amount: 13 } ] },
];

const BY_ID = new Map(ENEMY_DEFS.map((def) => [def.id, def]));

/** The definition for an enemy id. */
export function enemyDef(id) {
  return BY_ID.get(id);
}

/**
 * A live enemy for a battle on `floor` (1-based): HP scales gently as the
 * keeper climbs, so later rooms ask more of the deck. The boss is tuned flat.
 */
export function spawnEnemy(id, floor, rng) {
  const def = BY_ID.get(id);
  const hpScale = def.boss ? 1 : 1 + (floor - 1) * 0.05;
  const maxHp = Math.round(def.hp * hpScale) + rng.int(0, 3);
  return {
    defId: id,
    name: def.name,
    shape: def.shape,
    hue: def.hue,
    elite: def.elite,
    boss: Boolean(def.boss),
    hp: maxHp,
    maxHp,
    block: 0,
    burn: 0,
    vulnerable: 0,
    weak: 0,
    strength: 0,
    intentIndex: rng.int(0, def.pattern.length - 1),
    flash: 0,
    enraged: false,
  };
}

/** The intent this enemy will act on at the end of the player's turn. */
export function currentIntent(enemy) {
  const def = BY_ID.get(enemy.defId);
  return def.pattern[enemy.intentIndex % def.pattern.length];
}

/** Advance an enemy to its next intent after it acts. */
export function advanceIntent(enemy) {
  const def = BY_ID.get(enemy.defId);
  enemy.intentIndex = (enemy.intentIndex + 1) % def.pattern.length;
}

/** Which enemies guard a room: 1 early, pairs later, elites alone, boss alone. */
export function encounterFor(roomType, floor, rng) {
  if (roomType === 'boss') return ['hollow-bell'];
  if (roomType === 'elite') return [rng.pick(['bell-wraith', 'candle-golem'])];
  const regular = ['wick-imp', 'soot-bat', 'drowned-acolyte', 'glass-moth', 'rust-hound', 'lantern-thief', 'tide-serpent'];
  if (floor <= 2) return [rng.pick(regular.slice(0, 4))];
  if (floor <= 5) return rng.next() < 0.55 ? [rng.pick(regular), rng.pick(regular)] : [rng.pick(regular)];
  return rng.next() < 0.6 ? [rng.pick(regular), rng.pick(regular)] : [rng.pick(regular)];
}
