// Lanternfall — screenshot staging (?shot=battle|map|reward|boss). Each scene
// plays the real rules forward with a greedy autopilot from a seeded run, so
// every frame is a moment a real climb passes through: a mid-battle hand with
// intents showing, the branching map, a victory card-choice, the boss fight.

import { makeRandom } from './random.js';
import { cardNumbers, cardDef } from './cards.js';
import { newRun, enterRoom, clearCurrentRoom, makeBattleReward, claimReward, gainRelic, restAndHeal, upgradeDeckCard, buyShopCard, nextRooms } from './run.js';
import { playCard, endTurn, incomingDamage } from './combat.js';
import { rollRelic } from './relics.js';
import { roomById } from './map.js';

/** The living enemy an attack should hit: finish the weakest first. */
function bestTarget(combat) {
  let best = null;
  combat.enemies.forEach((enemy, i) => {
    if (enemy.hp > 0 && (best === null || enemy.hp < combat.enemies[best].hp)) best = i;
  });
  return best;
}

/** Score one possible play; the autopilot takes the best until none helps. */
function playScore(combat, run, card) {
  const n = cardNumbers(card);
  const def = cardDef(card.id);
  const target = bestTarget(combat);
  const enemy = target === null ? null : combat.enemies[target];
  let score = 0;
  if (n.draw) score += n.draw * 3;
  if (n.energy) score += n.energy * 4;
  if (def.kind === 'power') score += 7;
  if (n.block || n.blockPerHand) {
    const incoming = incomingDamage(combat);
    const block = (n.block || 0) + (n.blockPerHand ? n.blockPerHand * combat.hand.length : 0);
    score += incoming > combat.player.block ? Math.min(block, incoming - combat.player.block) * 1.4 : block * 0.3;
  }
  if (n.heal) score += run.hp < run.maxHp * 0.6 ? n.heal * 1.6 : n.heal * 0.4;
  if (enemy) {
    if (n.burn) score += n.burn * 1.8;
    if (n.fanBurn && enemy.burn >= 3) score += enemy.burn * 1.8;
    if (n.vulnerable) score += n.vulnerable * 3;
    if (n.weak) score += n.weak * 2.2;
    if (n.burnScale) score += enemy.burn * n.burnScale * 1.2;
    if (n.dmg) {
      const total = (n.dmg + combat.player.strength) * (n.hits || 1) * (enemy.vulnerable ? 1.5 : 1);
      score += total * (n.target === 'all' ? 1.6 : 1.1);
      if (total >= enemy.hp) score += 12; // lethal: take it
    }
  }
  if (n.selfHarm && run.hp <= 6) score -= 20;
  return score;
}

/** Play one full player turn greedily, then end it. */
export function autopilotTurn(combat, run) {
  for (let guard = 0; guard < 24 && !combat.over; guard += 1) {
    let bestIndex = -1;
    let bestScore = 0.5;
    combat.hand.forEach((card, i) => {
      if (cardNumbers(card).cost > combat.energy) return;
      const score = playScore(combat, run, card);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    });
    if (bestIndex === -1) break;
    const card = combat.hand[bestIndex];
    const target = cardNumbers(card).target === 'enemy' ? bestTarget(combat) : null;
    if (!playCard(combat, run, bestIndex, target).ok) break;
  }
  if (!combat.over) endTurn(combat, run);
}

/** Fight the current battle to its end. Returns 'won' or 'lost'. */
function fightToEnd(run) {
  for (let guard = 0; guard < 80 && run.combat && !run.combat.over; guard += 1) {
    autopilotTurn(run.combat, run);
  }
  return run.combat ? run.combat.over : 'lost';
}

/** Pick the reward card a deckbuilder would: rarity first, then attacks. */
function pickReward(run) {
  const rank = { rare: 3, uncommon: 2, common: 1, starter: 0 };
  let best = 0;
  run.reward.cards.forEach((card, i) => {
    const def = cardDef(card.id);
    const score = rank[def.rarity] * 10 + (def.kind === 'attack' ? 3 : def.kind === 'power' ? 2 : 1);
    const bestDef = cardDef(run.reward.cards[best].id);
    const bestScore = rank[bestDef.rarity] * 10 + (bestDef.kind === 'attack' ? 3 : bestDef.kind === 'power' ? 2 : 1);
    if (score > bestScore) best = i;
  });
  return best;
}

/** Choose the next room like a careful climber. */
function chooseRoom(run) {
  const options = nextRooms(run);
  const byType = (type) => options.find((room) => room.type === type);
  if (run.hp < run.maxHp * 0.42 && byType('rest')) return byType('rest');
  if (byType('treasure')) return byType('treasure');
  if (run.hp > run.maxHp * 0.55 && byType('elite')) return byType('elite');
  if (run.gold >= 95 && byType('shop')) return byType('shop');
  return byType('battle') || byType('mystery') || options[0];
}

/** Resolve whatever screen the run sits on, the way the autopilot plays it. */
function resolveScreen(run, rng) {
  if (run.screen === 'combat') {
    const result = fightToEnd(run);
    if (result === 'lost') {
      run.screen = 'lost';
      return;
    }
    const room = roomById(run.floors, run.currentRoomId);
    clearCurrentRoom(run);
    if (room.type === 'boss') {
      run.screen = 'won';
      return;
    }
    run.reward = makeBattleReward(run, room, rng);
    run.screen = 'reward';
    return;
  }
  if (run.screen === 'reward') {
    claimReward(run, pickReward(run));
    run.reward = null;
    run.combat = null;
    run.screen = 'map';
    return;
  }
  if (run.screen === 'rest') {
    if (run.hp < run.maxHp * 0.6) restAndHeal(run);
    else {
      const idx = run.deck.findIndex((card) => !card.upgraded && cardDef(card.id).kind === 'attack');
      if (idx >= 0) upgradeDeckCard(run, idx);
      else restAndHeal(run);
    }
    clearCurrentRoom(run);
    run.screen = 'map';
    return;
  }
  if (run.screen === 'shop') {
    let best = -1;
    run.shop.cards.forEach((item, i) => {
      if (!item.sold && run.gold >= item.price && (best === -1 || item.price > run.shop.cards[best].price)) best = i;
    });
    if (best >= 0) buyShopCard(run, best);
    clearCurrentRoom(run);
    run.screen = 'map';
    return;
  }
  if (run.screen === 'treasure') {
    const relicId = rollRelic(run.relics, rng);
    if (relicId) gainRelic(run, relicId);
    else run.gold += 30;
    run.treasureRelic = relicId;
    clearCurrentRoom(run);
    run.screen = 'map';
  }
  if (run.screen === 'mystery') {
    clearCurrentRoom(run);
    run.screen = 'map';
  }
}

/** Climb until `stop(run)` says the scene is staged, or the run ends. */
function climb(seed, stop) {
  const rng = makeRandom(seed);
  const run = newRun(rng);
  for (let guard = 0; guard < 200; guard += 1) {
    if (stop(run)) return { run, rng };
    if (run.screen === 'won' || run.screen === 'lost') return { run, rng };
    if (run.screen === 'map') {
      const room = chooseRoom(run);
      if (!room) return { run, rng };
      enterRoom(run, room, rng);
      if (run.screen === 'treasure') {
        const relicId = rollRelic(run.relics, rng);
        if (relicId) gainRelic(run, relicId);
        else run.gold += 30;
        run.treasureRelic = relicId;
      }
    } else {
      resolveScreen(run, rng);
    }
  }
  return { run, rng };
}

/** Play a few cards of the current turn so the frame shows a plan mid-flight. */
function playPartialTurn(run, plays) {
  const combat = run.combat;
  for (let p = 0; p < plays && !combat.over; p += 1) {
    let bestIndex = -1;
    let bestScore = 0.5;
    combat.hand.forEach((card, i) => {
      if (cardNumbers(card).cost > combat.energy) return;
      const score = playScore(combat, run, card);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    });
    if (bestIndex === -1) break;
    const target = cardNumbers(combat.hand[bestIndex]).target === 'enemy' ? bestTarget(combat) : null;
    if (!playCard(combat, run, bestIndex, target).ok) break;
  }
}

/**
 * Stage a screenshot scene and return { run, rng } ready to render.
 * Tries the seed, then deterministic offsets, until the scene is reachable.
 */
export function stageShot(name, seed) {
  let fallback = null;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const trySeed = seed + attempt * 7919;
    if (name === 'map') {
      const staged = climb(trySeed, (run) => run.screen === 'map' && run.stats.roomsCleared >= 3);
      if (staged.run.screen === 'map' && staged.run.stats.roomsCleared >= 3) {
        if (staged.run.relics.length >= 1) return staged;
        if (!fallback) fallback = staged;
      }
    } else if (name === 'reward') {
      const staged = climb(trySeed, (run) => run.screen === 'reward' && run.stats.roomsCleared >= 2);
      if (staged.run.screen === 'reward') return staged;
    } else if (name === 'boss') {
      const staged = climb(trySeed, (run) => run.screen === 'combat' && run.combat.enemies.some((e) => e.boss));
      const { run } = staged;
      if (run.screen === 'combat' && run.combat.enemies.some((e) => e.boss)) {
        for (let guard = 0; guard < 40 && !run.combat.over; guard += 1) {
          const boss = run.combat.enemies[0];
          if (boss.hp <= boss.maxHp * 0.62 && run.combat.hand.length >= 4) break;
          autopilotTurn(run.combat, run);
        }
        if (!run.combat.over) {
          playPartialTurn(run, 1);
          return staged;
        }
      }
    } else {
      // battle (the cover): a two-enemy fight on floor 4+, mid-plan.
      const staged = climb(trySeed, (run) => {
        if (run.screen !== 'combat') return false;
        const room = roomById(run.floors, run.currentRoomId);
        return room.floor >= 4 && run.combat.enemies.filter((e) => e.hp > 0).length >= 2;
      });
      const { run } = staged;
      if (run.screen === 'combat') {
        autopilotTurn(run.combat, run);
        if (!run.combat.over) {
          playPartialTurn(run, 1);
          const living = run.combat.enemies.filter((e) => e.hp > 0).length;
          const distinct = new Set(run.combat.hand.map((card) => card.id)).size;
          if (!run.combat.over && run.combat.hand.length >= 4 && living >= 2) {
            // The cover wants variety in hand and a relic on the bar; keep
            // a plainer frame as fallback and keep looking for the richer one.
            if (distinct >= 3 && run.relics.length >= 1) return staged;
            if (!fallback) fallback = staged;
          }
        }
      }
    }
  }
  if (fallback) return fallback;
  // Fallback: the opening battle, always reachable.
  const rng = makeRandom(seed);
  const run = newRun(rng);
  enterRoom(run, chooseRoom(run), rng);
  return { run, rng };
}
