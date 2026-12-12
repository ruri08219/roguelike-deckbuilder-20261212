// Lanternfall — combat rules: turns, energy, the hand, card effects, enemy
// intents acting, and damage maths (Block absorbs, Vulnerable multiplies,
// Weak softens, Burn ticks). The renderer only reads this state; every rule
// that decides a fight lives here.

import { RUN } from './config.js';
import { cardNumbers, cardDef } from './cards.js';
import { spawnEnemy, encounterFor, currentIntent, advanceIntent } from './enemies.js';

const HAND_CAP = 10;

/** Start a battle: shuffle the run's deck, spawn the room's enemies, draw. */
export function startCombat(run, roomType, floor, rng) {
  const combat = {
    floor,
    roomType,
    turn: 0,
    energy: 0,
    maxEnergy: RUN.energyPerTurn,
    drawPile: rng.shuffle(run.deck),
    hand: [],
    discard: [],
    exhausted: [],
    powers: [],
    enemies: encounterFor(roomType, floor, rng).map((id) => spawnEnemy(id, floor, rng)),
    player: { block: 0, strength: 0, thorns: 0, vulnerable: 0, weak: 0, burnBonus: 0, turnBlock: 0, drawBonus: 0 },
    log: [],
    events: [],
    over: null,
    rng,
  };
  if (run.relics.includes('iron-bell')) combat.player.block += 6;
  if (run.relics.includes('sharpened-flint')) combat.player.strength += 1;
  if (run.relics.includes('ember-vial')) for (const enemy of combat.enemies) enemy.burn += 2;
  logLine(combat, roomType === 'boss' ? 'The Hollow Bell tolls. End this run.' : 'The lantern flares. Fight!');
  beginPlayerTurn(combat, run, true);
  return combat;
}

/** Append a line to the combat log the battle screen shows. */
export function logLine(combat, text) {
  combat.log.push(text);
  if (combat.log.length > 7) combat.log.shift();
}

/** Draw cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(combat, count) {
  for (let i = 0; i < count; i += 1) {
    if (combat.hand.length >= HAND_CAP) return;
    if (combat.drawPile.length === 0) {
      if (combat.discard.length === 0) return;
      combat.drawPile = combat.rng.shuffle(combat.discard);
      combat.discard = [];
      logLine(combat, 'The discard pile is shuffled back into the deck.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

/** Open the player's turn: Block expires, Energy refills, a new hand is drawn. */
export function beginPlayerTurn(combat, run, first = false) {
  combat.turn += 1;
  combat.player.block = combat.player.turnBlock;
  combat.energy = combat.maxEnergy + (first && run.relics.includes('brass-wick') ? 1 : 0);
  const draw = RUN.drawPerTurn + combat.player.drawBonus + (first && run.relics.includes('cracked-lens') ? 1 : 0);
  drawCards(combat, draw);
  logLine(combat, `Turn ${combat.turn} — your move.`);
}

/** Damage an enemy through its Block; Vulnerable multiplies, Weak softens. */
export function damageEnemy(combat, run, enemy, base, { ignoreBlock = false } = {}) {
  if (enemy.hp <= 0) return 0;
  let amount = base;
  if (combat.player.weak > 0 && !ignoreBlock) amount = Math.floor(amount * 0.75);
  if (enemy.vulnerable > 0) amount = Math.floor(amount * 1.5);
  let dealt = amount;
  if (!ignoreBlock && enemy.block > 0) {
    const absorbed = Math.min(enemy.block, amount);
    enemy.block -= absorbed;
    dealt = amount - absorbed;
  }
  enemy.hp -= dealt;
  enemy.flash = 1;
  run.stats.damageDealt += dealt;
  combat.events.push({ kind: 'hit', enemy: combat.enemies.indexOf(enemy), amount: dealt, blocked: amount - dealt });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    logLine(combat, `${enemy.name} is snuffed out.`);
    combat.events.push({ kind: 'death', enemy: combat.enemies.indexOf(enemy) });
  } else if (enemy.boss && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
    enemy.enraged = true;
    enemy.strength += 2;
    logLine(combat, 'The Hollow Bell cracks — it tolls harder now (+2 Strength).');
  }
  return dealt;
}

/** Damage the keeper through Block; Thorns bite back at the attacker. */
export function damagePlayer(combat, run, base, attacker = null) {
  let amount = base;
  if (combat.player.vulnerable > 0) amount = Math.floor(amount * 1.5);
  let dealt = amount;
  if (combat.player.block > 0) {
    const absorbed = Math.min(combat.player.block, amount);
    combat.player.block -= absorbed;
    dealt = amount - absorbed;
  }
  run.hp -= dealt;
  run.stats.damageTaken += dealt;
  combat.events.push({ kind: 'playerHit', amount: dealt, blocked: amount - dealt });
  if (attacker && combat.player.thorns > 0 && attacker.hp > 0) {
    damageEnemy(combat, run, attacker, combat.player.thorns, { ignoreBlock: true });
  }
  if (run.hp <= 0) {
    run.hp = 0;
    combat.over = 'lost';
  }
  return dealt;
}

/**
 * Total attack damage the living enemies threaten this turn (for the UI).
 * Mirrors damagePlayer exactly: Weak softens each hit first, then the
 * keeper's own Vulnerable swells every hit by half, floored per hit — so
 * the warning number never understates what ending the turn will cost.
 */
export function incomingDamage(combat) {
  let total = 0;
  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;
    const intent = currentIntent(enemy);
    if (intent.kind !== 'attack') continue;
    let per = intent.amount + enemy.strength;
    if (enemy.weak > 0) per = Math.floor(per * 0.75);
    if (combat.player.vulnerable > 0) per = Math.floor(per * 1.5);
    total += per * (intent.hits || 1);
  }
  return total;
}

/** Whether a card can be played right now, and why not when it cannot. */
export function canPlay(combat, handIndex) {
  if (combat.over) return { ok: false, reason: 'The battle is over.' };
  const card = combat.hand[handIndex];
  if (!card) return { ok: false, reason: 'No such card.' };
  const numbers = cardNumbers(card);
  if (numbers.cost > combat.energy) return { ok: false, reason: 'Not enough Energy.' };
  return { ok: true };
}

/**
 * Play the card at handIndex. targetIndex names the enemy for single-target
 * cards. Returns { ok, reason } — a refused play changes nothing.
 */
export function playCard(combat, run, handIndex, targetIndex = null) {
  const check = canPlay(combat, handIndex);
  if (!check.ok) return check;
  const card = combat.hand[handIndex];
  const numbers = cardNumbers(card);
  const def = cardDef(card.id);
  let target = null;
  if (numbers.target === 'enemy') {
    target = combat.enemies[targetIndex];
    if (!target || target.hp <= 0) return { ok: false, reason: 'Choose a living enemy.' };
  }
  const handSizeAtPlay = combat.hand.length;
  combat.hand.splice(handIndex, 1);
  combat.energy -= numbers.cost;
  run.stats.cardsPlayed += 1;
  combat.events.push({ kind: 'card', name: def.name });

  if (numbers.selfHarm) {
    run.hp = Math.max(1, run.hp - numbers.selfHarm);
    combat.events.push({ kind: 'playerHit', amount: numbers.selfHarm, blocked: 0 });
  }
  if (numbers.energy) combat.energy += numbers.energy;
  if (numbers.heal) {
    run.hp = Math.min(run.maxHp, run.hp + numbers.heal);
    combat.events.push({ kind: 'heal', amount: numbers.heal });
  }
  if (numbers.block) combat.player.block += numbers.block;
  if (numbers.blockPerHand) combat.player.block += numbers.blockPerHand * handSizeAtPlay;
  if (numbers.strength) combat.player.strength += numbers.strength;
  if (numbers.thorns) combat.player.thorns += numbers.thorns;
  if (numbers.turnBlock) combat.player.turnBlock += numbers.turnBlock;
  if (numbers.burnBonus) combat.player.burnBonus += numbers.burnBonus;
  if (numbers.drawBonus) combat.player.drawBonus += numbers.drawBonus;

  const targets = numbers.target === 'all' ? combat.enemies.filter((e) => e.hp > 0) : target ? [target] : [];
  for (const enemy of targets) {
    if (numbers.fanBurn) enemy.burn += Math.max(numbers.fanBurn, enemy.burn);
    if (numbers.burn) enemy.burn += numbers.burn;
    if (numbers.vulnerable) enemy.vulnerable += numbers.vulnerable;
    if (numbers.weak) enemy.weak += numbers.weak;
    let perHit = 0;
    if (numbers.dmg) perHit = numbers.dmg + combat.player.strength;
    if (numbers.burnScale) perHit = enemy.burn * numbers.burnScale;
    const hits = numbers.hits || 1;
    for (let h = 0; h < hits && perHit > 0 && enemy.hp > 0; h += 1) {
      damageEnemy(combat, run, enemy, perHit);
    }
  }
  if (numbers.draw) drawCards(combat, numbers.draw);

  if (def.kind === 'power') combat.powers.push({ id: card.id, name: def.name });
  else if (numbers.exhaust) combat.exhausted.push(card);
  else combat.discard.push(card);

  if (combat.enemies.every((e) => e.hp <= 0)) combat.over = 'won';
  return { ok: true };
}

/** One enemy acts on its intent, then moves to the next. */
function enemyActs(combat, run, enemy) {
  const intent = currentIntent(enemy);
  if (intent.kind === 'attack') {
    const hits = intent.hits || 1;
    for (let h = 0; h < hits && run.hp > 0 && enemy.hp > 0; h += 1) {
      let per = intent.amount + enemy.strength;
      if (enemy.weak > 0) per = Math.floor(per * 0.75);
      damagePlayer(combat, run, per, enemy);
    }
    logLine(combat, `${enemy.name} strikes for ${intent.amount}${hits > 1 ? ` x${hits}` : ''}.`);
  } else if (intent.kind === 'block') {
    enemy.block += intent.amount;
    logLine(combat, `${enemy.name} raises ${intent.amount} Block.`);
  } else if (intent.kind === 'buff') {
    enemy.strength += intent.amount;
    logLine(combat, `${enemy.name} grows stronger (+${intent.amount} Strength).`);
  } else if (intent.kind === 'weak') {
    combat.player.weak += intent.amount;
    logLine(combat, `${enemy.name} dims your flame: ${intent.amount} Weak.`);
  } else if (intent.kind === 'vulnerable') {
    combat.player.vulnerable += intent.amount;
    logLine(combat, `${enemy.name} cracks your guard: ${intent.amount} Vulnerable.`);
  } else if (intent.kind === 'steal') {
    const taken = Math.min(run.gold, intent.amount);
    run.gold -= taken;
    logLine(combat, `${enemy.name} snatches ${taken} gold and grins.`);
  } else if (intent.kind === 'heal') {
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + intent.amount);
    logLine(combat, `${enemy.name} mends itself for ${intent.amount}.`);
  }
  advanceIntent(enemy);
}

/**
 * End the player's turn: the hand is discarded, Burn ticks, each living
 * enemy acts on the intent it showed, statuses count down, and a fresh
 * player turn begins — unless the battle (or the run) is over.
 */
export function endTurn(combat, run) {
  if (combat.over) return;
  run.stats.turns += 1;
  combat.discard.push(...combat.hand);
  combat.hand = [];
  for (const enemy of combat.enemies) {
    if (enemy.hp > 0 && enemy.burn > 0) {
      const tick = enemy.burn + combat.player.burnBonus;
      logLine(combat, `${enemy.name} burns for ${tick}.`);
      damageEnemy(combat, run, enemy, tick, { ignoreBlock: true });
      enemy.burn = Math.max(0, enemy.burn - 1);
    }
  }
  if (combat.enemies.every((e) => e.hp <= 0)) {
    combat.over = 'won';
    return;
  }
  for (const enemy of combat.enemies) {
    if (enemy.hp > 0 && run.hp > 0) enemyActs(combat, run, enemy);
  }
  if (combat.over === 'lost') return;
  if (combat.enemies.every((e) => e.hp <= 0)) {
    combat.over = 'won';
    return;
  }
  for (const enemy of combat.enemies) {
    enemy.vulnerable = Math.max(0, enemy.vulnerable - 1);
    enemy.weak = Math.max(0, enemy.weak - 1);
  }
  combat.player.vulnerable = Math.max(0, combat.player.vulnerable - 1);
  combat.player.weak = Math.max(0, combat.player.weak - 1);
  beginPlayerTurn(combat, run);
}
