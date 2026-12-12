// Lanternfall — one run up the tower: the keeper's HP, gold, deck and relics,
// the map position, and everything that happens between battles (rewards,
// rest, shop, treasure, mystery). Combat itself lives in combat.js.

import { RUN } from './config.js';
import { starterDeck, rollCardRewards, cardDef, makeCard } from './cards.js';
import { rollRelic, relicDef } from './relics.js';
import { generateMap, roomById, reachableRooms } from './map.js';
import { startCombat } from './combat.js';

/** A fresh run: full HP, the starter deck, a new tower map. */
export function newRun(rng) {
  return {
    hp: RUN.playerHp,
    maxHp: RUN.playerHp,
    gold: RUN.startGold,
    deck: starterDeck(),
    relics: [],
    floors: generateMap(rng),
    currentRoomId: null,
    screen: 'map', // map | combat | reward | rest | shop | treasure | mystery | won | lost
    combat: null,
    reward: null,
    shop: null,
    mysteryText: '',
    stats: { damageDealt: 0, damageTaken: 0, cardsPlayed: 0, turns: 0, roomsCleared: 0, goldEarned: 0 },
  };
}

/** Rooms the keeper can step into from where they stand. */
export function nextRooms(run) {
  return reachableRooms(run.floors, run.currentRoomId);
}

/** Step into a room and open whatever it holds. */
export function enterRoom(run, room, rng) {
  room.visited = true;
  run.currentRoomId = room.id;
  if (room.type === 'battle' || room.type === 'elite' || room.type === 'boss') {
    run.combat = startCombat(run, room.type, room.floor, rng);
    run.screen = 'combat';
  } else if (room.type === 'rest') {
    run.screen = 'rest';
  } else if (room.type === 'shop') {
    run.shop = makeShop(run, rng);
    run.screen = 'shop';
  } else if (room.type === 'treasure') {
    run.screen = 'treasure';
  } else if (room.type === 'mystery') {
    run.mysteryText = resolveMystery(run, rng);
    run.screen = 'mystery';
  }
}

/** Mark the current room cleared and count it; the map opens again. */
export function clearCurrentRoom(run) {
  const room = roomById(run.floors, run.currentRoomId);
  if (room && !room.cleared) {
    room.cleared = true;
    run.stats.roomsCleared += 1;
  }
}

/** After a won battle: gold, a choice of 3 cards, and a relic from elites. */
export function makeBattleReward(run, room, rng) {
  let gold = room.type === 'elite' ? rng.int(28, 40) : rng.int(12, 22);
  if (run.relics.includes('coin-purse')) gold = Math.round(gold * 1.25);
  const relicId = room.type === 'elite' ? rollRelic(run.relics, rng) : null;
  return { gold, cards: rollCardRewards(rng), relicId, picked: false };
}

/** Take the reward's gold (and relic) and optionally one of its cards. */
export function claimReward(run, cardIndex) {
  const reward = run.reward;
  if (!reward || reward.picked) return;
  reward.picked = true;
  run.gold += reward.gold;
  run.stats.goldEarned += reward.gold;
  if (reward.relicId) gainRelic(run, reward.relicId);
  if (cardIndex !== null && reward.cards[cardIndex]) run.deck.push(reward.cards[cardIndex]);
  if (run.relics.includes('thick-gloves')) run.hp = Math.min(run.maxHp, run.hp + 2);
}

/** Add a relic to the keeper's satchel, applying Heartwood at once. */
export function gainRelic(run, relicId) {
  if (!relicId || run.relics.includes(relicId)) return;
  run.relics.push(relicId);
  if (relicId === 'heartwood') {
    run.maxHp += 10;
    run.hp = Math.min(run.maxHp, run.hp + 10);
  }
}

/** How much resting heals right now (30% of max HP, more with Lucky Candle). */
export function restHealAmount(run) {
  const base = Math.round(run.maxHp * 0.3);
  return run.relics.includes('lucky-candle') ? Math.round(base * 1.1) : base;
}

/** Rest: heal, then the room is done. */
export function restAndHeal(run) {
  run.hp = Math.min(run.maxHp, run.hp + restHealAmount(run));
}

/** Rest instead: upgrade one card in the deck to its + version. */
export function upgradeDeckCard(run, deckIndex) {
  const card = run.deck[deckIndex];
  if (card && !card.upgraded) card.upgraded = true;
}

/** Shop stock: 3 cards, 1 relic, and a card-removal service. */
export function makeShop(run, rng) {
  const cards = rollCardRewards(rng).map((card) => ({
    card,
    price: priceFor(run, cardDef(card.id).rarity === 'rare' ? 95 : cardDef(card.id).rarity === 'uncommon' ? 70 : 50),
    sold: false,
  }));
  const relicId = rollRelic(run.relics, rng);
  return {
    cards,
    relic: relicId ? { id: relicId, name: relicDef(relicId).name, price: priceFor(run, 130), sold: false } : null,
    removalPrice: priceFor(run, 75),
    removalUsed: false,
  };
}

/** A price after the Glass Key's discount. */
export function priceFor(run, base) {
  return run.relics.includes('glass-key') ? Math.round(base * 0.8) : base;
}

/** Buy a shop card into the deck. Returns false when the gold is short. */
export function buyShopCard(run, index) {
  const item = run.shop.cards[index];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  run.deck.push(item.card);
  return true;
}

/** Buy the shop relic. Returns false when the gold is short. */
export function buyShopRelic(run) {
  const item = run.shop.relic;
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  gainRelic(run, item.id);
  return true;
}

/** Pay the shop to strike one card out of the deck for good. */
export function removeDeckCard(run, deckIndex) {
  if (run.shop.removalUsed || run.gold < run.shop.removalPrice) return false;
  if (!run.deck[deckIndex]) return false;
  run.gold -= run.shop.removalPrice;
  run.shop.removalUsed = true;
  run.deck.splice(deckIndex, 1);
  return true;
}

/** A mystery room's gamble: a small fortune, a shrine, or a trap. */
export function resolveMystery(run, rng) {
  const roll = rng.next();
  if (roll < 0.4) {
    const gold = rng.int(20, 45);
    run.gold += gold;
    run.stats.goldEarned += gold;
    return `Behind a loose stone: a smuggler's cache. You gain ${gold} gold.`;
  }
  if (roll < 0.7) {
    const heal = Math.min(run.maxHp - run.hp, rng.int(8, 14));
    run.hp += heal;
    return `A shrine of warm wax. You rest a moment and heal ${heal} HP.`;
  }
  if (roll < 0.85) {
    const card = rng.pick(rollCardRewards(rng));
    run.deck.push(makeCard(card.id, true));
    return `A drowned scribe presses a page into your hand: ${cardDef(card.id).name}+ joins your deck.`;
  }
  const harm = Math.min(run.hp - 1, rng.int(4, 8));
  run.hp -= harm;
  const gold = rng.int(15, 30);
  run.gold += gold;
  return `A trap of rusted bells! You lose ${harm} HP escaping — but grab ${gold} gold on the way out.`;
}
