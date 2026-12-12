// Lanternfall — every pixel: the drowned tower, the keeper, the enemies with
// their intent bubbles, the hand of cards, the branching map, and all the
// between-battle screens. renderFrame() draws one frame from the game state
// and returns the hitboxes input.js matches taps against.

import { STAGE, COLOR, FONT, RUN } from './config.js';
import { cardDef, cardNumbers, cardText } from './cards.js';
import { currentIntent } from './enemies.js';
import { relicDef } from './relics.js';
import { ROOM, roomById } from './map.js';
import { incomingDamage } from './combat.js';
import { nextRooms, restHealAmount } from './run.js';
import { isMuted } from './audio.js';

const W = STAGE.width;
const H = STAGE.height;

/** Rounded rectangle path. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A filled panel with a soft edge. */
function panel(ctx, x, y, w, h, fill = COLOR.bgPanel, edge = 'rgba(232,217,176,0.25)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Word-wrap text into lines that fit maxWidth. */
export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

/** Centered text at (x, y). */
function text(ctx, value, x, y, font, color = COLOR.ink, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

/** A button; registers its hitbox and returns it. */
function button(ctx, boxes, id, x, y, w, h, label, { fill = '#3d2c5e', font = FONT.body, data = null, disabled = false } = {}) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = disabled ? '#2a2338' : fill;
  ctx.fill();
  ctx.strokeStyle = disabled ? 'rgba(201,189,163,0.3)' : COLOR.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, font, disabled ? COLOR.inkDim : COLOR.ink);
  const box = { id, x, y, w, h, data };
  if (!disabled) boxes.push(box);
  return box;
}

/** The tower interior behind every screen: stone, arches, lantern glow. */
function drawBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b1430');
  grad.addColorStop(0.6, '#241b38');
  grad.addColorStop(1, '#171126');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stone courses.
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let y = 60; y < H; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Arched windows with drowned light.
  for (const wx of [180, 640, 1100]) {
    ctx.beginPath();
    ctx.moveTo(wx - 55, 300);
    ctx.lineTo(wx - 55, 170);
    ctx.arc(wx, 170, 55, Math.PI, 0);
    ctx.lineTo(wx + 55, 300);
    ctx.closePath();
    const win = ctx.createLinearGradient(0, 110, 0, 300);
    win.addColorStop(0, 'rgba(94,200,180,0.20)');
    win.addColorStop(1, 'rgba(94,200,180,0.05)');
    ctx.fillStyle = win;
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,217,176,0.18)';
    ctx.stroke();
  }
  // Hanging lanterns, gently swinging glow.
  for (let i = 0; i < 5; i += 1) {
    const lx = 140 + i * 250;
    const sway = Math.sin(time * 0.7 + i * 1.7) * 6;
    const ly = 66 + Math.cos(time * 0.7 + i * 1.7) * 3;
    const glow = ctx.createRadialGradient(lx + sway, ly, 2, lx + sway, ly, 90);
    glow.addColorStop(0, 'rgba(255,209,102,0.30)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx + sway - 90, ly - 90, 180, 180);
    ctx.strokeStyle = 'rgba(232,217,176,0.4)';
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx + sway, ly - 12);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(lx + sway, ly, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floor.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, H - 26, W, 26);
}

/** A small relic medallion: a gold ring with the relic's initial. */
function drawRelicIcon(ctx, x, y, relicId, r = 15) {
  const def = relicDef(relicId);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#3d2c5e';
  ctx.fill();
  ctx.strokeStyle = COLOR.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, def.name.charAt(0), x, y + 1, '700 15px Georgia, serif', COLOR.gold);
}

/** The top bar: HP, gold, deck, floor, relics, mute state. */
function drawTopBar(ctx, boxes, run) {
  panel(ctx, 0, -14, W, 66, 'rgba(20,16,31,0.92)', 'rgba(232,217,176,0.15)');
  // HP heart + bar.
  text(ctx, 'HP', 34, 20, FONT.small, COLOR.red, 'left');
  rr(ctx, 66, 10, 190, 20, 6);
  ctx.fillStyle = '#3a1620';
  ctx.fill();
  rr(ctx, 66, 10, Math.max(0, 190 * (run.hp / run.maxHp)), 20, 6);
  ctx.fillStyle = COLOR.red;
  ctx.fill();
  text(ctx, `${run.hp} / ${run.maxHp}`, 161, 21, '700 15px Georgia, serif', '#fff');
  text(ctx, `Gold ${run.gold}`, 290, 20, FONT.body, COLOR.gold, 'left');
  const floor = run.currentRoomId === null ? 0 : roomById(run.floors, run.currentRoomId).floor;
  text(ctx, floor ? `Floor ${floor} of ${RUN.floors}` : 'The tower awaits', 470, 20, FONT.body, COLOR.inkDim, 'left');
  // Relics.
  run.relics.forEach((relicId, i) => drawRelicIcon(ctx, 700 + i * 40, 20, relicId));
  if (run.relics.length === 0) text(ctx, 'No relics yet', 700, 20, FONT.small, COLOR.inkDim, 'left');
  button(ctx, boxes, 'deckView', 1060, 6, 130, 34, `Deck (${run.deck.length})`, { font: FONT.small });
  button(ctx, boxes, 'mute', 1200, 6, 66, 34, isMuted() ? 'Muted' : 'Sound', { font: FONT.small });
}

/** One status chip: a labelled pill (Burn 3, Block 5, ...). */
function chip(ctx, x, y, label, color) {
  ctx.font = '700 14px Georgia, serif';
  const w = ctx.measureText(label).width + 18;
  rr(ctx, x, y, w, 24, 12);
  ctx.fillStyle = 'rgba(20,16,31,0.85)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + 13, '700 14px Georgia, serif', color);
  return w + 6;
}

/** The motif drawn in a card's art window, keyed by card id. */
function cardMotif(ctx, cardId, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  const s = size;
  if (cardId.includes('bell') || cardId === 'iron-shade') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.35);
    ctx.quadraticCurveTo(-s * 0.35, -s * 0.25, 0, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.35, -s * 0.25, s * 0.3, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, s * 0.45, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (cardId.includes('star') || cardId.includes('nova')) {
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? s * 0.5 : s * 0.18;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (cardId.includes('sight') || cardId.includes('veil')) {
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.45, s * 0.25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (cardId.includes('hold') || cardId.includes('brace') || cardId.includes('thorn')) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.45);
    ctx.lineTo(s * 0.35, -s * 0.25);
    ctx.lineTo(s * 0.3, s * 0.2);
    ctx.quadraticCurveTo(s * 0.15, s * 0.4, 0, s * 0.48);
    ctx.quadraticCurveTo(-s * 0.15, s * 0.4, -s * 0.3, s * 0.2);
    ctx.lineTo(-s * 0.35, -s * 0.25);
    ctx.closePath();
    ctx.fill();
  } else if (cardId.includes('oil') || cardId.includes('slick')) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.45);
    ctx.quadraticCurveTo(s * 0.3, 0, s * 0.22, s * 0.2);
    ctx.quadraticCurveTo(s * 0.1, s * 0.42, 0, s * 0.42);
    ctx.quadraticCurveTo(-s * 0.1, s * 0.42, -s * 0.22, s * 0.2);
    ctx.quadraticCurveTo(-s * 0.3, 0, 0, -s * 0.45);
    ctx.fill();
  } else {
    // Flame: the default lantern-fire motif.
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5);
    ctx.quadraticCurveTo(s * 0.35, -s * 0.05, s * 0.25, s * 0.25);
    ctx.quadraticCurveTo(s * 0.15, s * 0.45, 0, s * 0.45);
    ctx.quadraticCurveTo(-s * 0.15, s * 0.45, -s * 0.25, s * 0.25);
    ctx.quadraticCurveTo(-s * 0.35, -s * 0.05, 0, -s * 0.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(0, s * 0.18, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw one card at (x, y) sized w x h. Options: lifted (hover/selected),
 * dimmed (unaffordable), price tag for the shop.
 */
export function drawCard(ctx, card, x, y, w, h, { lifted = false, dimmed = false, selected = false } = {}) {
  const def = cardDef(card.id);
  const numbers = cardNumbers(card);
  const face = def.kind === 'attack' ? COLOR.cardAttack : def.kind === 'skill' ? COLOR.cardSkill : COLOR.cardPower;
  const edge = def.rarity === 'rare' ? COLOR.gold : def.rarity === 'uncommon' ? '#b8c7e0' : COLOR.cardEdge;
  ctx.save();
  if (lifted) {
    ctx.shadowColor = 'rgba(255,209,102,0.55)';
    ctx.shadowBlur = 22;
  }
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = selected ? COLOR.emberHot : edge;
  ctx.lineWidth = selected ? 4 : 2.5;
  ctx.stroke();
  // Name banner (shifted right so the cost gem never clips the first letter).
  rr(ctx, x + 6, y + 6, w - 12, 30, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  const nameLabel = def.name + (card.upgraded ? '+' : '');
  const nameFont = nameLabel.length > 13 ? '700 14px Georgia, serif' : w > 160 ? FONT.cardName : '700 15px Georgia, serif';
  text(ctx, nameLabel, x + w / 2 + 9, y + 22, nameFont, COLOR.ink);
  // Cost gem.
  ctx.beginPath();
  ctx.arc(x + 20, y + 20, 15, 0, Math.PI * 2);
  ctx.fillStyle = dimmed ? '#6b2430' : COLOR.ember;
  ctx.fill();
  ctx.strokeStyle = '#fff2cf';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(numbers.cost), x + 20, y + 21, '700 17px Georgia, serif', '#2a1400');
  // Art window.
  const artH = h * 0.34;
  rr(ctx, x + 10, y + 44, w - 20, artH, 8);
  const artGrad = ctx.createLinearGradient(0, y + 44, 0, y + 44 + artH);
  artGrad.addColorStop(0, 'rgba(255,209,102,0.20)');
  artGrad.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = artGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,217,176,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  cardMotif(ctx, card.id, x + w / 2, y + 44 + artH / 2, Math.min(w, artH) * 0.62, COLOR.emberHot);
  // Kind + rarity line.
  const kindLabel = def.kind.toUpperCase() + (def.rarity !== 'starter' ? ` · ${def.rarity}` : '');
  text(ctx, kindLabel, x + w / 2, y + 54 + artH, '700 12px Georgia, serif', COLOR.inkDim);
  // Rules text.
  ctx.font = w > 160 ? FONT.cardText : '14px Georgia, serif';
  const lines = wrapText(ctx, cardText(card), w - 22);
  lines.forEach((line, i) => text(ctx, line, x + w / 2, y + 78 + artH + i * 19, ctx.font, COLOR.ink));
  if (dimmed) {
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(10,8,18,0.45)';
    ctx.fill();
  }
  ctx.restore();
}

/** The intent bubble text and color for an enemy's next move. */
export function intentLabel(intent) {
  if (intent.kind === 'attack') return { text: `Attack ${intent.amount}${intent.hits > 1 ? ` x${intent.hits}` : ''}`, color: COLOR.red };
  if (intent.kind === 'block') return { text: `Block ${intent.amount}`, color: COLOR.blue };
  if (intent.kind === 'buff') return { text: `Buff +${intent.amount} Str`, color: COLOR.violet };
  if (intent.kind === 'weak') return { text: `Weak ${intent.amount}`, color: COLOR.violet };
  if (intent.kind === 'vulnerable') return { text: `Vulnerable ${intent.amount}`, color: COLOR.violet };
  if (intent.kind === 'steal') return { text: `Steal ${intent.amount} gold`, color: COLOR.gold };
  if (intent.kind === 'heal') return { text: `Heal ${intent.amount}`, color: COLOR.green };
  return { text: intent.kind, color: COLOR.inkDim };
}

/** Draw one enemy body by shape, centered at (cx, cy) with radius r. */
function drawEnemyBody(ctx, enemy, cx, cy, r, time) {
  const bob = Math.sin(time * 2 + cx * 0.01) * 4;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.fillStyle = enemy.flash > 0.4 ? '#ffffff' : enemy.hue;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  const shape = enemy.shape;
  if (shape === 'bat' || shape === 'moth') {
    const flap = Math.sin(time * 9 + cx) * 0.25;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.2, 0);
      ctx.quadraticCurveTo(side * r * 1.1, -r * (0.5 + flap), side * r * 1.25, r * 0.15);
      ctx.quadraticCurveTo(side * r * 0.6, r * 0.3, side * r * 0.2, r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.42, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'serpent') {
    ctx.beginPath();
    ctx.ellipse(0, r * 0.4, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, r * 0.18, r * 0.62, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r * 0.42, -r * 0.32, r * 0.36, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Fin + forked tongue.
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -r * 0.55);
    ctx.lineTo(r * 0.52, -r * 0.85);
    ctx.lineTo(r * 0.62, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ef6461';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.28);
    ctx.lineTo(r * 0.95, -r * 0.3);
    ctx.moveTo(r * 0.95, -r * 0.3);
    ctx.lineTo(r * 1.05, -r * 0.38);
    ctx.moveTo(r * 0.95, -r * 0.3);
    ctx.lineTo(r * 1.05, -r * 0.22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  } else if (shape === 'hound') {
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.8, -r * 0.25, r * 0.32, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (const lx of [-0.5, 0.45]) ctx.fillRect(lx * r - 4, r * 0.4, 8, r * 0.35);
  } else if (shape === 'golem') {
    rr(ctx, -r * 0.6, -r * 0.55, r * 1.2, r * 1.15, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -r * 0.75, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'bell') {
    // Crown loop the bell hangs from.
    ctx.beginPath();
    ctx.arc(0, -r * 0.82, r * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.82, -r * 0.42, 0, -r * 0.72);
    ctx.quadraticCurveTo(r * 0.82, -r * 0.42, r * 0.75, r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Rim band + clapper.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-r * 0.75, r * 0.28, r * 1.5, r * 0.14);
    ctx.fillStyle = enemy.flash > 0.4 ? '#ffffff' : enemy.hue;
    ctx.beginPath();
    ctx.arc(0, r * 0.58, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.4);
    ctx.lineTo(r * 0.05, r * 0.05);
    ctx.lineTo(-r * 0.08, r * 0.3);
    ctx.stroke();
  } else if (shape === 'wraith') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.65, -r * 0.5, 0, -r * 0.65);
    ctx.quadraticCurveTo(r * 0.65, -r * 0.5, r * 0.55, r * 0.55);
    for (let i = 0; i < 4; i += 1) ctx.lineTo(r * (0.4 - i * 0.27), r * (0.35 + (i % 2) * 0.2));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // imp / acolyte / thief: a hooded figure; the imp gets horns.
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, r * 0.6);
    ctx.quadraticCurveTo(-r * 0.6, -r * 0.35, 0, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.6, -r * 0.35, r * 0.55, r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hood shadow + robe trim so the figure reads as a person, not a blob.
    ctx.fillStyle = 'rgba(10,8,18,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.18, r * 0.26, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, r * 0.55);
    ctx.lineTo(0, r * 0.05);
    ctx.lineTo(r * 0.3, r * 0.55);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    if (shape === 'imp') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.45);
      ctx.lineTo(-r * 0.65, -r * 0.8);
      ctx.lineTo(-r * 0.15, -r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.45);
      ctx.lineTo(r * 0.65, -r * 0.8);
      ctx.lineTo(r * 0.15, -r * 0.55);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Eyes: glowing dots inside a hood shadow, dark dots on pale bodies.
  ctx.fillStyle = shape === 'imp' || shape === 'acolyte' || shape === 'thief' ? '#ffd166' : '#171126';
  const eyeY = shape === 'serpent' ? -r * 0.35 : -r * 0.12;
  const eyeX = shape === 'serpent' ? r * 0.45 : 0;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(eyeX + side * r * 0.18, eyeY, Math.max(3, r * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The lantern-keeper: hooded figure with a glowing lantern. */
function drawKeeper(ctx, cx, cy, r, time) {
  const bob = Math.sin(time * 1.6) * 3;
  ctx.save();
  ctx.translate(cx, cy + bob);
  const glow = ctx.createRadialGradient(r * 0.75, r * 0.1, 4, r * 0.75, r * 0.1, r * 1.5);
  glow.addColorStop(0, 'rgba(255,209,102,0.45)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
  ctx.fillStyle = '#2e4a63';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, r * 0.65);
  ctx.quadraticCurveTo(-r * 0.62, -r * 0.3, 0, -r * 0.62);
  ctx.quadraticCurveTo(r * 0.62, -r * 0.3, r * 0.55, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hood shadow, face, and a scarf band.
  ctx.fillStyle = 'rgba(10,8,18,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.3, r * 0.3, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5eedd';
  ctx.beginPath();
  ctx.arc(0, -r * 0.26, r * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#171126';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.08, -r * 0.28, Math.max(2, r * 0.03), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-r * 0.34, r * 0.02, r * 0.68, r * 0.1);
  // Lantern in hand.
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 3;
  rr(ctx, r * 0.62, -r * 0.05, r * 0.28, r * 0.38, 4);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(r * 0.76, r * 0.14, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** An HP bar with numbers, plus a Block shield when block > 0. */
function drawHpBar(ctx, x, y, w, hp, maxHp, block) {
  rr(ctx, x, y, w, 22, 6);
  ctx.fillStyle = '#3a1620';
  ctx.fill();
  rr(ctx, x, y, Math.max(0, w * (hp / maxHp)), 22, 6);
  ctx.fillStyle = COLOR.red;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,217,176,0.4)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, 22, 6);
  ctx.stroke();
  text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + 12, '700 15px Georgia, serif', '#fff');
  if (block > 0) {
    ctx.beginPath();
    ctx.arc(x - 4, y + 11, 15, 0, Math.PI * 2);
    ctx.fillStyle = COLOR.blue;
    ctx.fill();
    ctx.strokeStyle = '#dbeafe';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, String(block), x - 4, y + 12, '700 14px Georgia, serif', '#0b1e3a');
  }
}

/** Where enemy i stands in the battle arena. */
export function enemyRect(index, count) {
  const areaX = 470;
  const areaW = 790;
  const slot = areaW / Math.max(count, 1);
  const cx = areaX + slot * index + slot / 2;
  return { cx, cy: 255, r: count === 1 ? 95 : 72, x: cx - slot / 2 + 8, y: 120, w: slot - 16, h: 300 };
}

/** Where hand card i sits; cards overlap gently when the hand is large. */
export function handCardRect(index, count) {
  const w = 152;
  const h = 212;
  const maxSpan = 980;
  const span = Math.min(maxSpan, count * (w + 10));
  const step = count > 1 ? (span - w) / (count - 1) : 0;
  const startX = 640 - span / 2;
  return { x: startX + index * step, y: 492, w, h };
}

/** The battle screen: arena, intents, hand, energy, piles, End Turn. */
function drawBattle(ctx, boxes, state) {
  const { run, ui, time } = state;
  const combat = run.combat;
  const room = roomById(run.floors, run.currentRoomId);
  text(ctx, room.type === 'boss' ? 'THE HOLLOW BELL' : room.type === 'elite' ? `Floor ${room.floor} — Elite` : `Floor ${room.floor} — Battle`,
    640, 72, FONT.heading, COLOR.emberHot);

  // Combat log, top-left.
  panel(ctx, 14, 60, 380, 104, 'rgba(20,16,31,0.8)');
  combat.log.slice(-4).forEach((line, i) => {
    ctx.font = '14px Georgia, serif';
    const wrapped = wrapText(ctx, line, 356);
    text(ctx, wrapped[0], 26, 82 + i * 21, '14px Georgia, serif', COLOR.inkDim, 'left');
  });

  // The keeper, left.
  drawKeeper(ctx, 165, 265, 78, time);
  text(ctx, 'Lantern-Keeper', 165, 368, FONT.small, COLOR.ink);
  drawHpBar(ctx, 65, 382, 200, run.hp, run.maxHp, combat.player.block);
  let chipX = 20;
  const p = combat.player;
  if (p.strength) chipX += chip(ctx, chipX, 414, `Strength ${p.strength}`, COLOR.ember);
  if (p.thorns) chipX += chip(ctx, chipX, 414, `Thorns ${p.thorns}`, COLOR.green);
  if (p.vulnerable) chipX += chip(ctx, chipX, 414, `Vulnerable ${p.vulnerable}`, COLOR.red);
  if (p.weak) chipX += chip(ctx, chipX, 414, `Weak ${p.weak}`, COLOR.violet);
  if (combat.powers.length) {
    text(ctx, `Powers: ${combat.powers.map((pw) => pw.name).join(' · ')}`, 20, 452, FONT.tiny, COLOR.violet, 'left');
  }

  // Enemies with intent bubbles.
  combat.enemies.forEach((enemy, i) => {
    const rect = enemyRect(i, combat.enemies.length);
    if (enemy.hp <= 0) {
      text(ctx, `${enemy.name} — snuffed out`, rect.cx, rect.cy, FONT.small, 'rgba(201,189,163,0.5)');
      return;
    }
    const targeted = ui.selectedCard !== null && cardNumbers(combat.hand[ui.selectedCard]).target === 'enemy';
    if (targeted) {
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 14);
      ctx.strokeStyle = COLOR.emberHot;
      ctx.lineWidth = 3 + Math.sin(time * 6) * 1.2;
      ctx.stroke();
    }
    // Intent bubble: what this enemy will do, readable before the hit.
    const label = intentLabel(currentIntent(enemy));
    ctx.font = '700 17px Georgia, serif';
    const bw = ctx.measureText(label.text).width + 30;
    rr(ctx, rect.cx - bw / 2, 96, bw, 34, 17);
    ctx.fillStyle = 'rgba(20,16,31,0.92)';
    ctx.fill();
    ctx.strokeStyle = label.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, label.text, rect.cx, 114, '700 17px Georgia, serif', label.color);
    text(ctx, 'INTENT', rect.cx, 140, '700 10px Georgia, serif', COLOR.inkDim);
    drawEnemyBody(ctx, enemy, rect.cx, rect.cy, rect.r, time);
    if (enemy.burn > 0) cardMotif(ctx, 'kindle', rect.cx + rect.r * 0.7, rect.cy - rect.r * 0.5, 34, COLOR.ember);
    text(ctx, enemy.name + (enemy.enraged ? ' (enraged)' : ''), rect.cx, rect.cy + rect.r + 22, '700 19px Georgia, serif', COLOR.ink);
    drawHpBar(ctx, rect.cx - 95, rect.cy + rect.r + 36, 190, enemy.hp, enemy.maxHp, enemy.block);
    let ex = rect.cx - 95;
    if (enemy.burn) ex += chip(ctx, ex, rect.cy + rect.r + 66, `Burn ${enemy.burn}`, COLOR.ember);
    if (enemy.vulnerable) ex += chip(ctx, ex, rect.cy + rect.r + 66, `Vulnerable ${enemy.vulnerable}`, COLOR.red);
    if (enemy.weak) ex += chip(ctx, ex, rect.cy + rect.r + 66, `Weak ${enemy.weak}`, COLOR.violet);
    if (enemy.strength) ex += chip(ctx, ex, rect.cy + rect.r + 66, `Strength ${enemy.strength}`, COLOR.emberHot);
    boxes.push({ id: 'enemy', x: rect.x, y: rect.y, w: rect.w, h: rect.h, data: i });
  });

  // Incoming damage warning + End Turn. The number is read against the
  // keeper's guard: fully blocked reads calm, a leak through Block names
  // the HP it will cost, and a blow that ends the climb pulses as LETHAL
  // so the player knows this turn must find Block, Weak, or a kill.
  const incoming = incomingDamage(combat);
  const throughBlock = Math.max(0, incoming - combat.player.block);
  if (incoming <= 0) {
    text(ctx, 'No attack incoming', 1155, 400, FONT.small, COLOR.green);
  } else if (throughBlock >= run.hp) {
    const pulse = 0.72 + Math.sin(time * 7) * 0.28;
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, `LETHAL: ${incoming} incoming`, 1155, 392, '700 19px Georgia, serif', COLOR.red);
    ctx.restore();
    text(ctx, 'Block, weaken, or kill — now', 1155, 412, '700 12px Georgia, serif', COLOR.emberHot);
  } else if (throughBlock > 0) {
    text(ctx, `Incoming ${incoming} — lose ${throughBlock} HP`, 1155, 400, '700 17px Georgia, serif', COLOR.red);
  } else {
    text(ctx, `Incoming ${incoming} — fully blocked`, 1155, 400, '700 16px Georgia, serif', COLOR.green);
  }
  button(ctx, boxes, 'endTurn', 1055, 416, 200, 58, 'END TURN  (E)', { fill: '#6b2430', font: '700 20px Georgia, serif' });
  text(ctx, `Turn ${combat.turn}`, 1155, 492, FONT.small, COLOR.inkDim);

  // Energy lantern + draw/discard piles.
  ctx.beginPath();
  ctx.arc(72, 520, 40, 0, Math.PI * 2);
  ctx.fillStyle = '#3d2c5e';
  ctx.fill();
  ctx.strokeStyle = COLOR.emberHot;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${combat.energy}`, 72, 514, FONT.number, COLOR.emberHot);
  text(ctx, 'ENERGY', 72, 540, '700 11px Georgia, serif', COLOR.inkDim);
  text(ctx, `of ${combat.maxEnergy}`, 72, 578, FONT.tiny, COLOR.inkDim);
  panel(ctx, 24, 596, 96, 104, COLOR.cardSkill);
  text(ctx, 'DECK', 72, 620, '700 13px Georgia, serif', COLOR.inkDim);
  text(ctx, String(combat.drawPile.length), 72, 650, FONT.number, COLOR.ink);
  text(ctx, 'draw pile', 72, 678, FONT.tiny, COLOR.inkDim);
  panel(ctx, 1160, 596, 96, 104, '#4a3b2a');
  text(ctx, 'DISCARD', 1208, 620, '700 13px Georgia, serif', COLOR.inkDim);
  text(ctx, String(combat.discard.length), 1208, 650, FONT.number, COLOR.ink);
  text(ctx, 'discard pile', 1208, 678, FONT.tiny, COLOR.inkDim);
  if (combat.exhausted.length) text(ctx, `Exhausted: ${combat.exhausted.length}`, 1208, 578, FONT.tiny, COLOR.inkDim);

  // Targeting banner.
  if (ui.selectedCard !== null && combat.hand[ui.selectedCard]) {
    const def = cardDef(combat.hand[ui.selectedCard].id);
    panel(ctx, 440, 448, 400, 34, 'rgba(107,36,48,0.9)');
    text(ctx, `${def.name}: tap an enemy (or press 1-${combat.enemies.length})`, 640, 466, FONT.small, COLOR.ink);
  }

  // The hand.
  combat.hand.forEach((card, i) => {
    const rect = handCardRect(i, combat.hand.length);
    const numbers = cardNumbers(card);
    const affordable = numbers.cost <= combat.energy;
    const lifted = ui.hoverCard === i || ui.selectedCard === i;
    const y = rect.y - (lifted ? 26 : 0);
    drawCard(ctx, card, rect.x, y, rect.w, rect.h, { lifted, dimmed: !affordable, selected: ui.selectedCard === i });
    text(ctx, String(i + 1), rect.x + rect.w - 14, y + 16, '700 13px Georgia, serif', COLOR.inkDim);
    boxes.push({ id: 'card', x: rect.x, y, w: rect.w, h: rect.h, data: i });
  });
  if (combat.hand.length === 0 && !combat.over) {
    text(ctx, 'Your hand is empty — end the turn.', 640, 590, FONT.body, COLOR.inkDim);
  }
}

/** Pixel position of a map room: the tower rises from floor 1 to the bell. */
export function roomPoint(room) {
  const x = 440 + room.x * 400;
  const y = 656 - (room.floor - 1) * 48;
  return { x, y };
}

/** The map screen: branching rooms, the road ahead, the boss at the top. */
function drawMap(ctx, boxes, state) {
  const { run, time } = state;
  text(ctx, 'THE DROWNED TOWER — choose your next room', 640, 72, FONT.heading, COLOR.emberHot);
  // Left panel: the keeper's satchel.
  panel(ctx, 16, 100, 360, 560);
  text(ctx, 'THE KEEPER', 196, 128, '700 20px Georgia, serif', COLOR.gold);
  text(ctx, `HP ${run.hp} / ${run.maxHp}    Gold ${run.gold}`, 196, 158, FONT.body, COLOR.ink);
  text(ctx, `Deck: ${run.deck.length} cards`, 196, 186, FONT.body, COLOR.ink);
  text(ctx, `Rooms cleared: ${run.stats.roomsCleared}`, 196, 214, FONT.body, COLOR.ink);
  text(ctx, 'RELICS', 196, 252, '700 16px Georgia, serif', COLOR.gold);
  if (run.relics.length === 0) text(ctx, 'None yet — elites and treasure hold them.', 196, 280, FONT.small, COLOR.inkDim);
  run.relics.forEach((relicId, i) => {
    const def = relicDef(relicId);
    drawRelicIcon(ctx, 44, 282 + i * 34, relicId, 13);
    text(ctx, def.name, 68, 282 + i * 34, FONT.small, COLOR.ink, 'left');
  });
  text(ctx, 'Tap a glowing room to climb.', 196, 620, FONT.small, COLOR.inkDim);
  text(ctx, 'Keyboard: arrows + Enter.', 196, 644, FONT.small, COLOR.inkDim);

  // Tower body.
  ctx.beginPath();
  ctx.moveTo(430, 680);
  ctx.lineTo(455, 110);
  ctx.lineTo(825, 110);
  ctx.lineTo(850, 680);
  ctx.closePath();
  ctx.fillStyle = 'rgba(46,34,71,0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,217,176,0.25)';
  ctx.stroke();

  // Edges first, then rooms.
  const reachable = nextRooms(run).map((room) => room.id);
  for (const floor of run.floors) {
    for (const room of floor) {
      const from = roomPoint(room);
      for (const linkId of room.links) {
        const to = roomPoint(roomById(run.floors, linkId));
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.strokeStyle = room.cleared && reachable.includes(linkId) ? 'rgba(255,209,102,0.7)' : 'rgba(232,217,176,0.22)';
        ctx.lineWidth = room.cleared && reachable.includes(linkId) ? 3 : 1.5;
        ctx.stroke();
      }
    }
  }
  for (const floor of run.floors) {
    for (const room of floor) {
      const { x, y } = roomPoint(room);
      const isNext = reachable.includes(room.id);
      const isCurrent = run.currentRoomId === room.id;
      const r = room.type === 'boss' ? 26 : 20;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = room.cleared ? '#3a5f4a' : isNext ? '#6b4a1f' : '#2e2247';
      ctx.fill();
      ctx.strokeStyle = isCurrent ? COLOR.teal : isNext ? COLOR.emberHot : 'rgba(232,217,176,0.4)';
      ctx.lineWidth = isNext ? 3 + Math.sin(time * 5) * 1 : 2;
      ctx.stroke();
      text(ctx, ROOM[room.type].glyph, x, y + 1, `700 ${room.type === 'boss' ? 20 : 16}px Georgia, serif`, room.cleared ? '#bfe3c8' : COLOR.ink);
      if (isNext) {
        if (state.ui.mapFocus === room.id) {
          ctx.beginPath();
          ctx.arc(x, y, r + 9, 0, Math.PI * 2);
          ctx.strokeStyle = COLOR.teal;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        text(ctx, ROOM[room.type].label, x + r + 7, y + 1, '700 13px Georgia, serif', COLOR.emberHot, 'left');
        boxes.push({ id: 'room', x: x - r - 8, y: y - r - 8, w: (r + 8) * 2 + 70, h: (r + 8) * 2, data: room.id });
      }
      if (isCurrent) text(ctx, 'YOU', x, y - r - 12, '700 12px Georgia, serif', COLOR.teal);
    }
  }
  text(ctx, 'Floor 12: the Hollow Bell ends the run', 640, 698, FONT.small, COLOR.inkDim);

  // Right legend.
  panel(ctx, 880, 100, 384, 560);
  text(ctx, 'THE ROAD AHEAD', 1072, 128, '700 20px Georgia, serif', COLOR.gold);
  const legend = [
    ['X', 'Battle — win gold and a card'],
    ['*', 'Elite — harder fight, win a relic'],
    ['R', 'Rest — heal 30% or upgrade a card'],
    ['$', 'Shop — buy cards, relics, removals'],
    ['T', 'Treasure — a free relic'],
    ['?', 'Mystery — fortune or a trap'],
    ['B', 'Hollow Bell — the final room'],
  ];
  legend.forEach(([glyph, label], i) => {
    ctx.beginPath();
    ctx.arc(916, 166 + i * 44, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#2e2247';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,217,176,0.4)';
    ctx.stroke();
    text(ctx, glyph, 916, 167 + i * 44, '700 15px Georgia, serif', COLOR.ink);
    text(ctx, label, 944, 166 + i * 44, FONT.small, COLOR.ink, 'left');
  });
  text(ctx, 'Enemies grow stronger each floor.', 1072, 500, FONT.small, COLOR.inkDim);
  text(ctx, 'Build a deck that answers their intents:', 1072, 526, FONT.small, COLOR.inkDim);
  text(ctx, 'Burn them, Block their strikes,', 1072, 550, FONT.small, COLOR.inkDim);
  text(ctx, 'and strike while they are Vulnerable.', 1072, 574, FONT.small, COLOR.inkDim);
}

/** A grid of the whole deck (for upgrade / removal choices and viewing). */
function drawDeckGrid(ctx, boxes, state, mode) {
  const { run } = state;
  const title = mode === 'upgrade' ? 'Choose a card to upgrade (+)' : mode === 'remove' ? 'Choose a card to remove forever' : `Your deck — ${run.deck.length} cards`;
  text(ctx, title, 640, 84, FONT.heading, COLOR.emberHot);
  const cols = 6;
  const w = 168;
  const h = 234;
  run.deck.forEach((card, i) => {
    const x = 84 + (i % cols) * (w + 16);
    const y = 116 + Math.floor(i / cols) * (h + 14);
    if (y + h > 700) return;
    const disabled = mode === 'upgrade' && card.upgraded;
    drawCard(ctx, card, x, y, w, h, { dimmed: disabled });
    if (mode !== 'view' && !disabled) boxes.push({ id: 'deckCard', x, y, w, h, data: i });
  });
  if (mode === 'view') button(ctx, boxes, 'closeDeck', 565, 640, 150, 46, 'Close (Esc)');
  else button(ctx, boxes, 'backToRoom', 565, 640, 150, 46, 'Back');
}

/** The victory reward: gold, three cards to choose from, maybe a relic. */
function drawReward(ctx, boxes, state) {
  const { run } = state;
  const reward = run.reward;
  text(ctx, 'VICTORY!', 640, 100, FONT.title, COLOR.emberHot);
  text(ctx, `You gain ${reward.gold} gold. Choose 1 card for your deck — or skip.`, 640, 148, FONT.body, COLOR.ink);
  if (reward.relicId) {
    const def = relicDef(reward.relicId);
    drawRelicIcon(ctx, 470, 186, reward.relicId, 17);
    text(ctx, `Elite relic: ${def.name} — ${def.text}`, 640, 186, FONT.small, COLOR.gold);
  }
  reward.cards.forEach((card, i) => {
    const x = 250 + i * 300;
    drawCard(ctx, card, x, 220, 220, 308, { lifted: state.ui.hoverCard === i });
    boxes.push({ id: 'rewardCard', x, y: 220, w: 220, h: 308, data: i });
    text(ctx, `Take (${i + 1})`, x + 110, 552, FONT.small, COLOR.inkDim);
  });
  button(ctx, boxes, 'skipReward', 555, 580, 170, 50, 'Skip card');
  text(ctx, `Deck: ${run.deck.length} cards · Gold after: ${run.gold + reward.gold}`, 640, 662, FONT.small, COLOR.inkDim);
}

/** The rest room: heal or upgrade. */
function drawRest(ctx, boxes, state) {
  const { run, ui } = state;
  if (ui.roomMode === 'upgrade') {
    drawDeckGrid(ctx, boxes, state, 'upgrade');
    return;
  }
  text(ctx, 'A QUIET LANDING', 640, 120, FONT.title, COLOR.emberHot);
  text(ctx, 'A brazier still burns here. Rest, or tend your lantern-cards.', 640, 172, FONT.body, COLOR.ink);
  drawKeeper(ctx, 640, 300, 70, state.time);
  button(ctx, boxes, 'restHeal', 330, 430, 290, 64, `Heal ${restHealAmount(run)} HP`, { fill: '#2e5f43', font: '700 20px Georgia, serif' });
  button(ctx, boxes, 'restUpgrade', 660, 430, 290, 64, 'Upgrade a card (+)', { fill: '#3d2c5e', font: '700 20px Georgia, serif' });
  text(ctx, `HP now: ${run.hp} / ${run.maxHp} — healing takes you to ${Math.min(run.maxHp, run.hp + restHealAmount(run))}.`, 640, 530, FONT.small, COLOR.inkDim);
}

/** The shop: cards, a relic, card removal, and the way out. */
function drawShop(ctx, boxes, state) {
  const { run, ui } = state;
  if (ui.roomMode === 'remove') {
    drawDeckGrid(ctx, boxes, state, 'remove');
    return;
  }
  const shop = run.shop;
  text(ctx, 'THE WAX MERCHANT', 640, 92, FONT.title, COLOR.emberHot);
  text(ctx, `"Fine cards, keeper. You carry ${run.gold} gold."`, 640, 140, FONT.body, COLOR.ink);
  shop.cards.forEach((item, i) => {
    const x = 170 + i * 250;
    drawCard(ctx, item.card, x, 170, 190, 266, { dimmed: item.sold || run.gold < item.price });
    if (item.sold) text(ctx, 'SOLD', x + 95, 300, '700 26px Georgia, serif', COLOR.red);
    else {
      button(ctx, boxes, 'shopCard', x + 25, 448, 140, 42, `Buy · ${item.price}g`, { data: i, disabled: run.gold < item.price, font: FONT.small });
      if (run.gold < item.price) boxes.push({ id: 'shopCard', x: x + 25, y: 448, w: 140, h: 42, data: i });
    }
  });
  if (shop.relic) {
    panel(ctx, 950, 170, 260, 266);
    drawRelicIcon(ctx, 1080, 220, shop.relic.id, 24);
    text(ctx, shop.relic.name, 1080, 262, '700 20px Georgia, serif', COLOR.gold);
    ctx.font = FONT.small;
    wrapText(ctx, relicDef(shop.relic.id).text, 220).forEach((line, i) => text(ctx, line, 1080, 292 + i * 20, FONT.small, COLOR.ink));
    if (shop.relic.sold) text(ctx, 'SOLD', 1080, 380, '700 24px Georgia, serif', COLOR.red);
    else button(ctx, boxes, 'shopRelic', 1010, 380, 140, 42, `Buy · ${shop.relic.price}g`, { disabled: run.gold < shop.relic.price, font: FONT.small });
  }
  button(ctx, boxes, 'shopRemove', 330, 540, 280, 54, shop.removalUsed ? 'Removal used' : `Remove a card · ${shop.removalPrice}g`, { disabled: shop.removalUsed || run.gold < shop.removalPrice });
  button(ctx, boxes, 'leaveShop', 670, 540, 280, 54, 'Leave the shop', { fill: '#6b2430' });
  text(ctx, 'A thinner deck draws its best cards more often.', 640, 630, FONT.small, COLOR.inkDim);
}

/** Treasure and mystery rooms: a short scene and a Continue button. */
function drawEventRoom(ctx, boxes, state) {
  const { run } = state;
  if (run.screen === 'treasure') {
    text(ctx, 'TREASURE', 640, 130, FONT.title, COLOR.emberHot);
    panel(ctx, 540, 220, 200, 130, '#4a3b2a');
    text(ctx, 'A wax-sealed coffer', 640, 270, FONT.body, COLOR.ink);
    if (run.treasureRelic) {
      const def = relicDef(run.treasureRelic);
      drawRelicIcon(ctx, 640, 400, run.treasureRelic, 26);
      text(ctx, def.name, 640, 448, '700 24px Georgia, serif', COLOR.gold);
      text(ctx, def.text, 640, 482, FONT.body, COLOR.ink);
    } else {
      text(ctx, 'Empty — you already carry every relic. +30 gold instead.', 640, 420, FONT.body, COLOR.ink);
    }
  } else {
    text(ctx, 'A STRANGE LANDING', 640, 130, FONT.title, COLOR.emberHot);
    panel(ctx, 290, 240, 700, 180);
    ctx.font = FONT.body;
    wrapText(ctx, run.mysteryText, 620).forEach((line, i) => text(ctx, line, 640, 300 + i * 30, FONT.body, COLOR.ink));
  }
  button(ctx, boxes, 'continue', 565, 540, 150, 52, 'Continue');
}

/** Run statistics shared by the win and lose screens. */
function drawStats(ctx, run, y) {
  const s = run.stats;
  const rows = [
    ['Rooms cleared', `${s.roomsCleared} of ${RUN.floors}`],
    ['Damage dealt', String(s.damageDealt)],
    ['Damage taken', String(s.damageTaken)],
    ['Cards played', String(s.cardsPlayed)],
    ['Turns fought', String(s.turns)],
    ['Gold earned', String(s.goldEarned)],
    ['Final deck', `${run.deck.length} cards`],
    ['Relics carried', String(run.relics.length)],
  ];
  rows.forEach(([label, value], i) => {
    const x = 390 + (i % 2) * 300;
    const yy = y + Math.floor(i / 2) * 44;
    text(ctx, label, x, yy, FONT.body, COLOR.inkDim, 'left');
    text(ctx, value, x + 230, yy, '700 20px Georgia, serif', COLOR.ink, 'right');
  });
}

/** The title screen: the game's promise and how to play. */
function drawTitle(ctx, boxes, state) {
  text(ctx, 'LANTERNFALL', 640, 130, '700 84px Georgia, serif', COLOR.emberHot);
  text(ctx, '12 Rooms · 27 Cards · One Hollow Bell', 640, 188, '700 26px Georgia, serif', COLOR.gold);
  text(ctx, 'A roguelike deckbuilder up a drowned tower', 640, 224, FONT.body, COLOR.inkDim);
  drawKeeper(ctx, 640, 330, 64, state.time);
  button(ctx, boxes, 'startRun', 520, 440, 240, 62, 'START THE CLIMB', { fill: '#6b2430', font: '700 21px Georgia, serif' });
  panel(ctx, 240, 530, 800, 150, 'rgba(20,16,31,0.85)');
  const how = [
    'Climb 12 floors of branching rooms. The Hollow Bell on floor 12 ends the run.',
    'Each turn: 3 Energy, draw 5 cards. Enemies show their INTENT — plan around it.',
    'Burn ticks, Vulnerable multiplies damage, Block absorbs hits. Build combos.',
    'Win cards, relics and gold. Rest to heal or upgrade. Die, and the light goes out.',
    'Mouse / touch: tap a card, tap an enemy, tap END TURN. Keys: 1-9, E, arrows, M.',
  ];
  how.forEach((line, i) => text(ctx, line, 640, 556 + i * 24, FONT.small, COLOR.ink));
}

/** The end of the run: the bell rings, or the light goes out. */
function drawEnd(ctx, boxes, state) {
  const { run } = state;
  const won = run.screen === 'won';
  text(ctx, won ? 'THE BELL RINGS AGAIN' : 'THE LIGHT GOES OUT', 640, 110, '700 52px Georgia, serif', won ? COLOR.emberHot : COLOR.red);
  text(ctx, won
    ? 'Dawn pours through the tower. Every lantern below answers yours.'
    : `Your lantern gutters on floor ${roomById(run.floors, run.currentRoomId).floor}. The tower keeps its dark — this time.`,
  640, 160, FONT.body, COLOR.ink);
  drawKeeper(ctx, 640, 260, 56, state.time);
  panel(ctx, 340, 340, 600, 210, 'rgba(20,16,31,0.85)');
  drawStats(ctx, run, 378);
  button(ctx, boxes, 'playAgain', 520, 580, 240, 56, won ? 'CLIMB AGAIN' : 'TRY AGAIN', { fill: '#6b2430', font: '700 20px Georgia, serif' });
}

/** Floating damage/heal numbers rising from their targets. */
function drawFloaters(ctx, state) {
  for (const floater of state.ui.floaters) {
    const alpha = Math.max(0, floater.ttl / floater.maxTtl);
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, floater.text, floater.x, floater.y, `700 ${floater.size}px Georgia, serif`, floater.color);
    ctx.restore();
  }
}

/**
 * Draw one frame and return its hitboxes. state = { run, ui, time } where ui
 * carries hover/selection/floaters and run.screen picks the scene.
 */
export function renderFrame(ctx, state) {
  const boxes = [];
  const { run, ui } = state;
  ctx.save();
  if (ui.shake > 0) ctx.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
  drawBackground(ctx, state.time);
  if (!run) {
    drawTitle(ctx, boxes, state);
  } else {
    if (run.screen === 'combat') drawBattle(ctx, boxes, state);
    else if (run.screen === 'map') drawMap(ctx, boxes, state);
    else if (run.screen === 'reward') drawReward(ctx, boxes, state);
    else if (run.screen === 'rest') drawRest(ctx, boxes, state);
    else if (run.screen === 'shop') drawShop(ctx, boxes, state);
    else if (run.screen === 'treasure' || run.screen === 'mystery') drawEventRoom(ctx, boxes, state);
    else if (run.screen === 'won' || run.screen === 'lost') drawEnd(ctx, boxes, state);
    if (run.screen !== 'won' && run.screen !== 'lost') drawTopBar(ctx, boxes, run);
    if (ui.deckView) {
      ctx.fillStyle = 'rgba(10,8,18,0.82)';
      ctx.fillRect(0, 0, W, H);
      drawDeckGrid(ctx, boxes, state, 'view');
    }
  }
  drawFloaters(ctx, state);
  ctx.restore();
  return boxes;
}
