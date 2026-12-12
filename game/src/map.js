// Lanternfall — the tower map: 12 floors of branching rooms. Floor 1 is the
// entry battle, floor 12 is the Hollow Bell's room and ends the run. Each
// room links forward to one or two rooms on the next floor, so the road
// ahead is always a choice, never a corridor.

import { RUN } from './config.js';

export const ROOM = {
  battle: { label: 'Battle', glyph: 'X' },
  elite: { label: 'Elite', glyph: '*' },
  rest: { label: 'Rest', glyph: 'R' },
  shop: { label: 'Shop', glyph: '$' },
  treasure: { label: 'Treasure', glyph: 'T' },
  mystery: { label: 'Mystery', glyph: '?' },
  boss: { label: 'Hollow Bell', glyph: 'B' },
};

/** Room types for a floor: gentle early, elites and services from floor 3. */
function roomTypeFor(floor, rng) {
  if (floor === 1) return 'battle';
  if (floor === RUN.floors) return 'boss';
  if (floor === RUN.floors - 1) return rng.next() < 0.6 ? 'rest' : 'shop';
  const roll = rng.next();
  if (floor >= 3 && roll < 0.16) return 'elite';
  if (roll < 0.28) return 'rest';
  if (roll < 0.4) return 'shop';
  if (roll < 0.5) return 'treasure';
  if (roll < 0.62) return 'mystery';
  return 'battle';
}

/**
 * Build the map: an array of floors, each an array of rooms
 * { id, floor, type, x (0..1 across the tower), links: [roomIds on next floor],
 *   visited, cleared }. The boss floor holds a single room.
 */
export function generateMap(rng) {
  const floors = [];
  let nextId = 0;
  for (let floor = 1; floor <= RUN.floors; floor += 1) {
    const count = floor === RUN.floors ? 1 : floor === 1 ? 2 : rng.int(2, 3);
    const rooms = [];
    for (let i = 0; i < count; i += 1) {
      rooms.push({
        id: nextId,
        floor,
        type: roomTypeFor(floor, rng),
        x: count === 1 ? 0.5 : 0.22 + (0.56 * i) / (count - 1) + rng.next() * 0.04,
        links: [],
        visited: false,
        cleared: false,
      });
      nextId += 1;
    }
    floors.push(rooms);
  }
  // Link each room forward: to the nearest room above, plus sometimes a
  // second, so paths cross and merge like a real tower stair.
  for (let f = 0; f < floors.length - 1; f += 1) {
    const here = floors[f];
    const above = floors[f + 1];
    for (const room of here) {
      let nearest = above[0];
      for (const candidate of above) {
        if (Math.abs(candidate.x - room.x) < Math.abs(nearest.x - room.x)) nearest = candidate;
      }
      room.links.push(nearest.id);
      if (above.length > 1 && rng.next() < 0.45) {
        const other = rng.pick(above);
        if (other.id !== nearest.id) room.links.push(other.id);
      }
    }
    // Every room above must be reachable from somewhere below.
    for (const target of above) {
      if (!here.some((room) => room.links.includes(target.id))) {
        let nearest = here[0];
        for (const candidate of here) {
          if (Math.abs(candidate.x - target.x) < Math.abs(nearest.x - target.x)) nearest = candidate;
        }
        nearest.links.push(target.id);
      }
    }
  }
  return floors;
}

/** Find a room by id anywhere on the map. */
export function roomById(floors, id) {
  for (const floor of floors) {
    for (const room of floor) if (room.id === id) return room;
  }
  return null;
}

/** The rooms the keeper may enter next: floor 1 at the start, else links. */
export function reachableRooms(floors, currentRoomId) {
  if (currentRoomId === null) return floors[0].slice();
  const current = roomById(floors, currentRoomId);
  return current.links.map((id) => roomById(floors, id));
}
