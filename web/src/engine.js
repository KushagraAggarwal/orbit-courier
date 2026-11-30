import { extraMissions } from './campaign.js';

export const missions = [
  ['Launchpad', 'Pick up the cargo, then reach the dock. Tap arrows to queue a plan and press Launch.', ['S.C.D','.....','.....']],
  ['First turn', 'The dock is around a corner. Plan the whole trip before launching.', ['S.C..','..#..','....D']],
  ['Debris field', 'Cross the field through gaps. A collision stops the run so you can revise your plan.', ['S.#.D','..#..','..C..','.....']],
  ['Double thrust', 'Tap ×2 and then an arrow to move two tiles using one command.', ['S.C...D','.......','.......']],
  ['Slalom', 'Repeats save commands on straight stretches. Count tiles before you launch.', ['S..#..D','.#.#...','...C.#.','.......']],
  ['Cargo lock', 'The cargo unlocks every blue gate. Watch what happens when you fly over it.', ['S.CG..D','..##...','.......']],
  ['Backtrack', 'Try building a route to the cargo first. Then work out the trip to the dock.', ['S.#D...','..#G##.','.....C.','..#....']],
  ['Crossroads', 'Two routes may cover the same distance but take different numbers of commands.', ['S.#...D','..G.#..','.#.#...','....#C.','.......']],
  ['Far orbit', 'Combine repeats, turns and cargo gates to earn an efficiency star.', ['S..#..D','.#.#G##','...#...','#..G.#.','..C....']],
  ['The relay', 'The dock can wait. First find the shortest program that collects the cargo.', ['S.#...D','..#.G#.','.#..##.','...#...','.#.C.#.','.......']],
  ['Twin locks', 'Look for stretches you can combine with ×2 after the gates open.', ['S..#.GD','.#...#.','...#G..','##.#.#.','C..#...','.......']],
  ['Last light', 'Choose your route, then see if you can match the fewest possible commands.', ['S..#..D','##.#.G#','...#...','.#...#.','.#.#.#.','C......']],
  ...extraMissions
];
export const arrows = ['↑', '→', '↓', '←'];
const directions = [[0,-1],[1,0],[0,1],[-1,0]];
export const limit = 32;

export function parse(index) {
  const [title, brief, rows] = missions[index];
  return makeMap(title, brief, rows, index >= 3);
}
export function makeMap(title, brief, rows, boost) {
  const width = rows[0].length;
  const tiles = rows.join('');
  return { title, brief, width, tiles, start: tiles.indexOf('S'), boost };
}
export function move(map, state, direction) {
  const [dx, dy] = directions[direction];
  const x = state.pos % map.width + dx;
  const y = Math.floor(state.pos / map.width) + dy;
  const pos = y * map.width + x;
  const tile = map.tiles[pos];
  if (x < 0 || x >= map.width || y < 0 || !tile || tile === '#' || (tile === 'G' && !state.cargo)) return null;
  return { pos, cargo: state.cargo || tile === 'C' };
}
export function delivered(map, state) {
  return state.cargo && map.tiles[state.pos] === 'D';
}
export function shortest(map, start) {
  const queue = [{ state: start, path: [] }];
  const key = state => state.pos * 2 + Number(state.cargo);
  const seen = new Set([key(start)]);
  for (let i = 0; i < queue.length; i++) {
    const { state, path } = queue[i];
    if (delivered(map, state)) return path;
    for (let dir = 0; dir < directions.length; dir++) {
      let next = state;
      for (let steps = 1; steps <= (map.boost ? 2 : 1); steps++) {
        next = move(map, next, dir);
        if (!next) break;
        const candidate = [...path, { dir, steps }];
        if (delivered(map, next)) return candidate;
        if (!seen.has(key(next))) {
          seen.add(key(next));
          queue.push({ state: next, path: candidate });
        }
      }
    }
  }
  return null;
}
