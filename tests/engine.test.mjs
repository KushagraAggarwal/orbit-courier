import assert from 'node:assert/strict';
import test from 'node:test';
import { delivered, limit, makeMap, missions, move, parse, shortest } from '../web/src/engine.js';
import { dailyMission, utcDate } from '../web/src/daily.js';
import { loadScores, recordScore } from '../web/src/storage.js';

function checkSolution(map) {
  let state = { pos: map.start, cargo: false };
  const commands = shortest(map, state);
  assert.ok(commands?.length > 0 && commands.length <= limit, 'no playable route');
  for (const { dir, steps } of commands) {
    assert.ok(steps === 1 || (steps === 2 && map.boost));
    for (let i = 0; i < steps && !delivered(map, state); i++) {
      state = move(map, state, dir);
      assert.ok(state, 'solution attempts a blocked move');
    }
  }
  assert.ok(delivered(map, state));
  return commands.length;
}

test('all 12 campaign routes match their known optimal command counts', () => {
  assert.deepEqual(missions.slice(0, 12).map((_, i) => checkSolution(parse(i))), [4, 6, 8, 3, 5, 3, 6, 8, 7, 9, 10, 11]);
});

test('a courier cannot cross walls, edges, or a cargo gate before pickup', () => {
  const map = makeMap('', '', ['S#D', 'CG.'], true);
  const start = { pos: 0, cargo: false };
  assert.equal(move(map, start, 0), null);
  assert.equal(move(map, start, 3), null);
  assert.equal(move(map, start, 1), null);
  assert.equal(move(map, { pos: 3, cargo: false }, 1), null);
  const pickup = move(map, start, 2);
  assert.deepEqual(pickup, { pos: 3, cargo: true });
  assert.deepEqual(move(map, pickup, 1), { pos: 4, cargo: true });
  assert.equal(delivered(map, { pos: 2, cargo: false }), false);
  assert.equal(delivered(map, { pos: 2, cargo: true }), true);
});

test('a repeat can collect cargo and then cross a gate in the same command', () => {
  const map = makeMap('', '', ['SCGD'], true);
  assert.equal(checkSolution(map), 2);
  assert.equal(checkSolution({ ...map, boost: false }), 3);
  assert.equal(shortest(makeMap('', '', ['S#CD'], true), { pos: 0, cargo: false }), null);
});

test('365 archive dates and 730 launch and future dates have distinct playable maps', () => {
  const maps = new Set();
  const themes = new Set();
  for (let i = -365; i < 730; i++) {
    const date = utcDate(new Date(Date.parse('2026-11-29') + i * 86_400_000));
    const map = dailyMission(date);
    assert.deepEqual(dailyMission(date), map);
    assert.ok(!maps.has(map.tiles), 'duplicate map for ' + date);
    const commands = checkSolution(map);
    if (i >= 0) assert.ok(commands >= 7, 'too short on ' + date);
    assert.equal(map.tiles.split('S').length, 2);
    assert.equal(map.tiles.split('C').length, 2);
    assert.equal(map.tiles.split('D').length, 2);
    if (map.title === 'Gate Shift') assert.ok(map.tiles.includes('G'));
    maps.add(map.tiles);
    themes.add(map.title);
  }
  assert.equal(themes.size, 3);
});

test('Daily Challenge dates use UTC and impossible dates are rejected', () => {
  assert.equal(utcDate(new Date('2028-03-01T01:30:00+02:00')), '2028-02-29');
  assert.throws(() => dailyMission('2027-02-29'), RangeError);
});

test('the campaign contains 100 distinct playable boards in four new difficulty tiers', () => {
  assert.equal(missions.length, 100);
  const boards = new Set();
  const tiers = [[7, 8], [9, 10], [11, 12], [13, limit]];
  for (let i = 0; i < missions.length; i++) {
    const map = parse(i);
    const signature = map.width + ':' + map.tiles;
    assert.ok(!boards.has(signature), 'duplicate campaign level ' + (i + 1));
    boards.add(signature);
    const count = checkSolution(map);
    if (i < 12) continue;
    const [min, max] = tiers[Math.floor((i - 12) / 22)];
    assert.ok(count >= min && count <= max, 'wrong tier for level ' + (i + 1));
  }
});

test('scores preserve old campaign progress, keep the fastest route and tolerate storage failures', () => {
  const values = new Map([['orbit-courier-v1', '{"0":4}']]);
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const scores = loadScores(storage);
  recordScore(scores, 'daily:2026-11-29', 13, storage);
  recordScore(scores, 'daily:2026-11-29', 9, storage);
  recordScore(scores, 'daily:2026-11-29', 12, storage);
  assert.deepEqual(loadScores(storage), { 0: 4, 'daily:2026-11-29': 9 });
  assert.deepEqual(loadScores({ getItem: () => '{bad json' }), {});
  assert.deepEqual(loadScores(undefined), {});
  assert.equal(recordScore(scores, 1, 6, undefined), 6);
});
