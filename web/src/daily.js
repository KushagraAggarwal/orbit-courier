import { limit, makeMap, shortest } from './engine.js';

const dayMs = 86_400_000;
export const firstDaily = '2026-11-29';
export const utcDate = (date = new Date()) => date.toISOString().slice(0, 10);

export function archiveRange(date = new Date()) {
  const latest = utcDate(date);
  if (latest < firstDaily) return { earliest: firstDaily, latest: firstDaily };
  const oldest = utcDate(new Date(Date.parse(latest) - 365 * dayMs));
  return { earliest: oldest < firstDaily ? firstDaily : oldest, latest };
}

function randomFor(date) {
  let state = 2166136261;
  for (const digit of date) state = Math.imul(state ^ digit.charCodeAt(0), 16777619) >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function dailyMission(date) {
  const timestamp = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || utcDate(new Date(timestamp)) !== date) throw new RangeError('Expected a real UTC date');
  const random = randomFor(date);
  const mode = (Math.floor(timestamp / dayMs) % 3 + 3) % 3;
  const width = 7;
  const height = 5 + (mode === 2 ? 1 : 0);
  const titles = ['Supply Run', 'Gate Shift', 'Deep Orbit'];
  const instructions = [
    'Plot a route through the debris. Use ×2 on straight stretches to save commands.',
    'Collect cargo to open the blue gates. Count both tiles when you use ×2.',
    'A larger map with more debris. Find the cargo first, then optimize your delivery.'
  ];
  // The bound keeps generation responsive and the sparse fallback is always solvable.
  for (let attempt = 0; attempt <= 100; attempt++) {
    const tiles = Array.from({ length: width * height }, () => {
      const roll = random();
      if (attempt === 100) return '.';
      if (roll < 0.23 + mode * 0.03) return '#';
      if (mode > 0 && roll < 0.37 + mode * 0.02) return 'G';
      return '.';
    });
    const side = Math.floor(random() * height);
    const end = Math.floor(random() * height);
    const cargo = Math.floor(random() * height) * width + 2 + Math.floor(random() * 3);
    if (mode === 1) {
      const opening = Math.floor(random() * height);
      for (let y = 0; y < height; y++) tiles[y * width + 5] = y === opening ? 'G' : '#';
    }
    tiles[side * width] = 'S';
    tiles[end * width + width - 1] = 'D';
    tiles[cargo] = 'C';
    const rows = Array.from({ length: height }, (_, y) => tiles.slice(y * width, (y + 1) * width).join(''));
    const map = makeMap(titles[mode], instructions[mode], rows, true);
    const solution = shortest(map, { pos: map.start, cargo: false });
    if (solution && solution.length <= limit && (solution.length >= 7 + mode || attempt === 100)) return map;
  }
  throw new Error('No reachable daily mission');
}
