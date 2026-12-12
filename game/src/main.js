// Lanternfall — glue: the canvas loop, screen flow between battles, pointer
// and keyboard actions, floating damage numbers, and sound cues. Rules live
// in combat.js / run.js; drawing lives in render.js.

import { STAGE, COLOR } from './config.js';
import { makeRandom } from './random.js';
import { cardNumbers, cardDef } from './cards.js';
import { newRun, enterRoom, clearCurrentRoom, makeBattleReward, claimReward, gainRelic, restAndHeal, upgradeDeckCard, buyShopCard, buyShopRelic, removeDeckCard, nextRooms } from './run.js';
import { playCard, endTurn } from './combat.js';
import { rollRelic } from './relics.js';
import { roomById } from './map.js';
import { renderFrame, enemyRect } from './render.js';
import { attachPointer } from './input.js';
import { stageShot } from './shots.js';
import { wakeAudio, toggleMute, playSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = STAGE.width;
canvas.height = STAGE.height;

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const baseSeed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 20261212;

const state = {
  run: null,
  rng: null,
  seed: baseSeed,
  time: 0,
  hitboxes: [],
  ui: {
    selectedCard: null,
    hoverCard: null,
    deckView: false,
    roomMode: null,
    mapFocus: null,
    floaters: [],
    shake: 0,
  },
};
window.LANTERNFALL = state;

/** Start a fresh run on the given seed. */
function startRun(seed) {
  state.seed = seed;
  state.rng = makeRandom(seed);
  state.run = newRun(state.rng);
  state.ui.selectedCard = null;
  state.ui.deckView = false;
  state.ui.roomMode = null;
  state.ui.mapFocus = null;
  state.ui.floaters = [];
  announce('A new climb begins. Choose your first room.');
}

/** Screen-reader status line. */
function announce(text) {
  statusEl.textContent = text;
}

/** Back to the map after a room is resolved. */
function toMap() {
  const run = state.run;
  run.screen = 'map';
  run.combat = null;
  run.reward = null;
  run.shop = null;
  state.ui.selectedCard = null;
  state.ui.roomMode = null;
  state.ui.mapFocus = null;
  announce('Choose your next room.');
}

/** Enter a room, granting treasure its relic on the way in. */
function enterChosenRoom(room) {
  const run = state.run;
  enterRoom(run, room, state.rng);
  if (run.screen === 'treasure') {
    const relicId = rollRelic(run.relics, state.rng);
    if (relicId) gainRelic(run, relicId);
    else run.gold += 30;
    run.treasureRelic = relicId;
  }
  if (run.screen === 'combat') announce(`Battle on floor ${room.floor}. Enemies show their intents.`);
}

/** After any combat action: victory opens the reward, defeat ends the run. */
function checkCombatEnd() {
  const run = state.run;
  const combat = run.combat;
  if (!combat || !combat.over) return;
  if (combat.over === 'lost') {
    run.screen = 'lost';
    playSound('lose');
    announce('The light goes out. The run is over.');
    return;
  }
  const room = roomById(run.floors, run.currentRoomId);
  clearCurrentRoom(run);
  if (room.type === 'boss') {
    run.screen = 'won';
    playSound('win');
    announce('The Hollow Bell rings again. You win the run.');
    return;
  }
  run.reward = makeBattleReward(run, room, state.rng);
  run.screen = 'reward';
  playSound('coin');
  announce('Victory. Choose a card reward.');
}

/** Play (or select, when a target is needed) the hand card at index. */
function useCard(index) {
  const run = state.run;
  const combat = run.combat;
  const card = combat.hand[index];
  if (!card) return;
  const numbers = cardNumbers(card);
  if (numbers.target === 'enemy') {
    const living = combat.enemies.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
    if (living.length === 1) {
      if (playCard(combat, run, index, living[0]).ok) playSound(cardDef(card.id).kind === 'power' ? 'power' : 'card');
    } else {
      state.ui.selectedCard = state.ui.selectedCard === index ? null : index;
      playSound('click');
      return;
    }
  } else if (playCard(combat, run, index, null).ok) {
    playSound(cardDef(card.id).kind === 'power' ? 'power' : 'card');
  }
  state.ui.selectedCard = null;
  checkCombatEnd();
}

/** One action from a tap, click, or key, by hitbox id. */
function onAction(box) {
  wakeAudio();
  const run = state.run;
  const ui = state.ui;
  if (!run) {
    if (box.id === 'startRun') {
      playSound('click');
      startRun(baseSeed);
    }
    return;
  }
  switch (box.id) {
    case 'mute':
      toggleMute();
      break;
    case 'deckView':
      ui.deckView = true;
      playSound('click');
      break;
    case 'closeDeck':
      ui.deckView = false;
      break;
    case 'playAgain':
      startRun(state.seed + 1);
      break;
    case 'card':
      useCard(box.data);
      break;
    case 'enemy':
      if (ui.selectedCard !== null) {
        const card = run.combat.hand[ui.selectedCard];
        if (playCard(run.combat, run, ui.selectedCard, box.data).ok) playSound(cardDef(card.id).kind === 'power' ? 'power' : 'card');
        ui.selectedCard = null;
        checkCombatEnd();
      }
      break;
    case 'endTurn':
      ui.selectedCard = null;
      endTurn(run.combat, run);
      playSound('turn');
      checkCombatEnd();
      break;
    case 'room':
      playSound('click');
      enterChosenRoom(roomById(run.floors, box.data));
      break;
    case 'rewardCard':
      claimReward(run, box.data);
      playSound('coin');
      toMap();
      break;
    case 'skipReward':
      claimReward(run, null);
      toMap();
      break;
    case 'restHeal':
      restAndHeal(run);
      playSound('heal');
      clearCurrentRoom(run);
      toMap();
      break;
    case 'restUpgrade':
      ui.roomMode = 'upgrade';
      break;
    case 'deckCard':
      if (run.screen === 'rest' && ui.roomMode === 'upgrade') {
        upgradeDeckCard(run, box.data);
        playSound('power');
        clearCurrentRoom(run);
        toMap();
      } else if (run.screen === 'shop' && ui.roomMode === 'remove') {
        if (removeDeckCard(run, box.data)) playSound('coin');
        ui.roomMode = null;
      }
      break;
    case 'backToRoom':
      ui.roomMode = null;
      break;
    case 'shopCard':
      if (buyShopCard(run, box.data)) playSound('coin');
      else playSound('click');
      break;
    case 'shopRelic':
      if (buyShopRelic(run)) playSound('power');
      else playSound('click');
      break;
    case 'shopRemove':
      ui.roomMode = 'remove';
      break;
    case 'leaveShop':
      clearCurrentRoom(run);
      toMap();
      break;
    case 'continue':
      clearCurrentRoom(run);
      toMap();
      break;
    default:
      break;
  }
}

/** Pointer hover: lift the card under the finger or cursor. */
function onHover(box) {
  state.ui.hoverCard = box && (box.id === 'card' || box.id === 'rewardCard') ? box.data : null;
}

attachPointer(canvas, STAGE, () => state.hitboxes, onAction, onHover);

/** Keyboard: number keys play cards, E ends the turn, arrows walk the map. */
window.addEventListener('keydown', (event) => {
  wakeAudio();
  const run = state.run;
  const ui = state.ui;
  const key = event.key.toLowerCase();
  if (key === 'm') {
    toggleMute();
    return;
  }
  if (!run) {
    if (key === 'enter' || key === ' ') startRun(baseSeed);
    return;
  }
  if (key === 'escape') {
    ui.deckView = false;
    ui.selectedCard = null;
    ui.roomMode = null;
    return;
  }
  if (run.screen === 'won' || run.screen === 'lost') {
    if (key === 'enter' || key === ' ') startRun(state.seed + 1);
    return;
  }
  if (run.screen === 'combat') {
    if (key === 'e' || key === ' ') {
      event.preventDefault();
      onAction({ id: 'endTurn' });
    } else if (/^[1-9]$/.test(key)) {
      const n = Number(key) - 1;
      if (ui.selectedCard !== null) onAction({ id: 'enemy', data: n });
      else onAction({ id: 'card', data: n });
    }
    return;
  }
  if (run.screen === 'map') {
    const options = nextRooms(run);
    if (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
      event.preventDefault();
      const current = options.findIndex((room) => room.id === ui.mapFocus);
      const step = key === 'arrowleft' || key === 'arrowdown' ? -1 : 1;
      const next = options[(current + step + options.length) % options.length] || options[0];
      ui.mapFocus = next.id;
    } else if (key === 'enter') {
      const room = options.find((r) => r.id === ui.mapFocus) || options[0];
      if (room) onAction({ id: 'room', data: room.id });
    } else if (/^[1-9]$/.test(key)) {
      const room = options[Number(key) - 1];
      if (room) onAction({ id: 'room', data: room.id });
    }
    return;
  }
  if (run.screen === 'reward') {
    if (/^[1-3]$/.test(key)) onAction({ id: 'rewardCard', data: Number(key) - 1 });
    else if (key === '0' || key === 's') onAction({ id: 'skipReward' });
    return;
  }
  if (run.screen === 'rest' && !ui.roomMode) {
    if (key === 'h') onAction({ id: 'restHeal' });
    else if (key === 'u') onAction({ id: 'restUpgrade' });
    return;
  }
  if (run.screen === 'shop' && !ui.roomMode && key === 'l') onAction({ id: 'leaveShop' });
  if ((run.screen === 'treasure' || run.screen === 'mystery') && (key === 'enter' || key === ' ')) onAction({ id: 'continue' });
});

/** Turn combat events into floating numbers and sounds. */
function drainEvents() {
  const run = state.run;
  if (!run || !run.combat) return;
  const combat = run.combat;
  for (const event of combat.events) {
    if (event.kind === 'hit' || event.kind === 'death') {
      const rect = enemyRect(event.enemy, combat.enemies.length);
      state.ui.floaters.push({
        text: event.amount > 0 ? `-${event.amount}` : 'Blocked',
        x: rect.cx + (Math.random() - 0.5) * 40,
        y: rect.cy - 30,
        color: event.amount > 0 ? '#ffd166' : COLOR.blue,
        ttl: 0.9, maxTtl: 0.9, size: event.amount >= 12 ? 36 : 27,
      });
      if (event.kind === 'hit') playSound('hit');
    } else if (event.kind === 'playerHit') {
      state.ui.floaters.push({
        text: event.amount > 0 ? `-${event.amount}` : 'Blocked',
        x: 165, y: 200, color: event.amount > 0 ? COLOR.red : COLOR.blue,
        ttl: 0.9, maxTtl: 0.9, size: 28,
      });
      if (event.amount > 0) {
        state.ui.shake = 7;
        playSound('hit');
      } else playSound('block');
    } else if (event.kind === 'heal') {
      state.ui.floaters.push({ text: `+${event.amount} HP`, x: 165, y: 200, color: COLOR.green, ttl: 0.9, maxTtl: 0.9, size: 26 });
      playSound('heal');
    }
  }
  combat.events = [];
}

/** The frame loop: advance juice, drain events, draw, publish hitboxes. */
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.time += dt;
  drainEvents();
  state.ui.floaters = state.ui.floaters.filter((f) => (f.ttl -= dt) > 0);
  for (const floater of state.ui.floaters) floater.y -= dt * 46;
  state.ui.shake = Math.max(0, state.ui.shake - dt * 26);
  if (state.run && state.run.combat) {
    for (const enemy of state.run.combat.enemies) enemy.flash = Math.max(0, enemy.flash - dt * 4);
  }
  state.hitboxes = renderFrame(ctx, state);
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=battle|map|reward|boss&seed=N renders that scene.
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, baseSeed);
  state.run = staged.run;
  state.rng = staged.rng;
  announce(`Screenshot scene: ${shot}.`);
}
requestAnimationFrame(frame);
