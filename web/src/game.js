import { arrows, delivered, limit, missions, move, parse, shortest } from './engine.js';
import { archiveRange, dailyMission, shiftDate } from './daily.js';
import { loadScores, recordScore } from './storage.js';

const byId = id => document.getElementById(id);
const board = byId('board');
const program = byId('program');
const picker = byId('picker');
const result = byId('result');
const directionButtons = document.querySelectorAll('[data-dir]');
let storage;
try { storage = window.localStorage; } catch {}
const best = loadScores(storage);
let index, date, map, state, ideal, tiles, plan, repeat, busy, active;

function say(text) { byId('status').textContent = text; }
function select(number, dailyDate = null) {
  index = number;
  date = dailyDate;
  map = date ? dailyMission(date) : parse(index);
  state = { pos: map.start, cargo: false };
  ideal = shortest(map, state);
  plan = [];
  repeat = false;
  busy = false;
  active = -1;
  byId('chapter').textContent = date ? 'DAILY CHALLENGE · ' + date : 'MISSION ' + String(index + 1).padStart(2, '0') + ' / ' + missions.length;
  byId('title').textContent = map.title;
  byId('brief').textContent = map.brief;
  byId('goal').textContent = '★ Aim for ' + ideal.length;
  byId('gateLegend').hidden = !map.tiles.includes('G');
  board.style.gridTemplateColumns = 'repeat(' + map.width + ', minmax(0, 1fr))';
  tiles = Array.from(map.tiles, () => {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.setAttribute('role', 'img');
    return tile;
  });
  board.replaceChildren(...tiles);
  drawBoard();
  drawPlan();
  drawArchive();
  say('Queue a direction to plot your flight.');
}
function drawArchive() {
  byId('archive').hidden = !date;
  if (!date) return;
  const { earliest, latest } = archiveRange();
  const field = byId('date');
  field.min = earliest;
  field.max = latest;
  field.value = date;
  drawArchiveControls();
  const score = best['daily:' + date];
  byId('dailyScore').textContent = score
    ? (score === ideal.length ? '★ Best route' : 'Best: ' + score + ' commands')
    : 'UTC · New puzzle each day';
}
function drawArchiveControls() {
  const { earliest, latest } = archiveRange();
  byId('previousDay').disabled = busy || !date || date <= earliest;
  byId('nextDay').disabled = busy || !date || date >= latest;
}
function drawBoard() {
  board.classList.toggle('running', busy);
  tiles.forEach((tile, pos) => {
    const type = map.tiles[pos];
    const kinds = {
      '#': ['wall', '×', 'Debris'],
      'D': ['dock', '◎', 'Dock'],
      'C': ['cargo', state.cargo ? '' : '◆', state.cargo ? 'Cargo collected' : 'Cargo'],
      'G': ['gate', state.cargo ? '▫' : '▣', state.cargo ? 'Open gate' : 'Locked gate']
    };
    const [style, char, label] = kinds[type] || ['', '', 'Open space'];
    tile.className = 'tile ' + style;
    tile.textContent = char;
    tile.setAttribute('aria-label', pos === state.pos ? 'Courier at ' + label : label);
    if (pos === state.pos) {
      const ship = document.createElement('span');
      ship.className = 'ship';
      ship.textContent = '▲';
      tile.append(ship);
    }
  });
}
function commandText(command) {
  return arrows[command.dir] + (command.steps === 2 ? '×2' : '');
}
function drawPlan() {
  byId('count').textContent = plan.length + ' / ' + limit + ' commands';
  byId('boost').disabled = busy || !map.boost;
  byId('boost').hidden = !map.boost;
  byId('boost').setAttribute('aria-pressed', String(repeat));
  document.querySelector('.pad').style.gridTemplateColumns = 'repeat(' + (map.boost ? 5 : 4) + ', minmax(0, 1fr))';
  directionButtons.forEach(button => { button.disabled = busy || plan.length === limit; });
  byId('run').disabled = busy || !plan.length;
  byId('clear').disabled = busy || !plan.length;
  byId('hint').disabled = busy;
  byId('missions').disabled = busy;
  byId('daily').disabled = busy;
  byId('date').disabled = busy;
  drawArchiveControls();
  program.replaceChildren();
  if (!plan.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Your commands will appear here.';
    program.append(empty);
  }
  plan.forEach((command, i) => {
    const button = document.createElement('button');
    button.textContent = commandText(command);
    button.setAttribute('aria-label', 'Remove command ' + (i + 1) + ': ' + ['up','right','down','left'][command.dir] + ' ' + command.steps + (command.steps === 1 ? ' tile' : ' tiles'));
    button.disabled = busy;
    button.classList.toggle('active', i === active);
    button.onclick = () => {
      plan.splice(i, 1);
      drawPlan();
      program.children[Math.min(i, plan.length - 1)]?.focus();
    };
    program.append(button);
  });
  if (active >= 0) {
    const command = program.children[active];
    program.scrollLeft = Math.max(0, command.offsetLeft - program.offsetLeft - 15);
  }
}
function queue(dir) {
  plan.push({ dir, steps: repeat ? 2 : 1 });
  repeat = false;
  drawPlan();
  program.scrollLeft = program.scrollWidth;
  say('Tap a queued command to remove it, or launch to test your plan.');
}
function finish(commands) {
  recordScore(best, date ? 'daily:' + date : index, commands, storage);
  drawArchive();
  const optimal = commands === ideal.length;
  byId('resultTitle').textContent = optimal ? '★ Perfect delivery' : 'Cargo delivered!';
  byId('learn').textContent = optimal
    ? 'You matched the shortest program with ' + commands + ' commands.' + (map.boost ? ' A two-tile repeat counts as one command.' : '')
    : 'You used ' + commands + ' commands. Try again with ' + ideal.length + ' to earn the efficiency star.';
  byId('next').textContent = date ? 'Back to challenge' : index + 1 < missions.length ? 'Next mission' : 'All missions';
  say('Delivery complete.');
  result.showModal();
}
const pause = () => new Promise(resolve => setTimeout(resolve, 260));
async function launch() {
  busy = true;
  repeat = false;
  state = { pos: map.start, cargo: false };
  drawBoard();
  drawPlan();
  say('Executing the flight plan…');
  let report = 'The plan ended early. Add or change commands and try again.';
  flight: for (let i = 0; i < plan.length; i++) {
    active = i;
    drawPlan();
    for (let step = 0; step < plan[i].steps; step++) {
      await pause();
      const next = move(map, state, plan[i].dir);
      if (!next) {
        report = 'Command ' + (i + 1) + ' was blocked. Check the map and revise your route.';
        break flight;
      }
      if (next.cargo && !state.cargo) say('Cargo secured. Any gates are now open.');
      state = next;
      drawBoard();
      if (delivered(map, state)) {
        finish(i + 1);
        break flight;
      }
      if (map.tiles[state.pos] === 'D') report = 'Pick up the cargo before docking.';
    }
  }
  if (!delivered(map, state)) say(report);
  busy = false;
  active = -1;
  drawBoard();
  drawPlan();
}
function hint() {
  let here = { pos: map.start, cargo: false };
  for (let i = 0; i < plan.length; i++) {
    const { dir, steps } = plan[i];
    for (let step = 0; step < steps; step++) {
      here = move(map, here, dir);
      if (!here) return say('Check command ' + (i + 1) + '. Its path is blocked.');
      if (delivered(map, here)) return say('Your plan reaches the dock with the cargo. Launch it!');
    }
  }
  const path = shortest(map, here);
  say(path?.length ? 'Try ' + commandText(path[0]) + ' as your next command.' : 'Clear the plan and try a different route.');
}
function openPicker() {
  byId('levels').replaceChildren(...missions.map((mission, number) => {
    const button = document.createElement('button');
    const name = document.createElement('span');
    const medal = document.createElement('small');
    const nextMap = parse(number);
    name.textContent = (number + 1) + '. ' + mission[0];
    medal.textContent = !best[number] ? 'Unplayed'
      : best[number] === shortest(nextMap, { pos: nextMap.start, cargo: false }).length ? '★ Best route' : '✓ Delivered';
    button.append(name, medal);
    button.onclick = () => { picker.close(); select(number); };
    return button;
  }));
  picker.showModal();
}
directionButtons.forEach(button => { button.onclick = () => queue(Number(button.dataset.dir)); });
byId('boost').onclick = () => { repeat = !repeat; drawPlan(); };
byId('clear').onclick = () => {
  plan = [];
  repeat = false;
  state = { pos: map.start, cargo: false };
  drawBoard();
  drawPlan();
  say('Flight plan cleared.');
};
byId('run').onclick = launch;
byId('hint').onclick = hint;
byId('missions').onclick = openPicker;
function openDaily() {
  if (picker.open) picker.close();
  select(null, archiveRange().latest);
}
byId('daily').onclick = openDaily;
byId('pickerDaily').onclick = openDaily;
byId('previousDay').onclick = () => select(null, shiftDate(date, -1));
byId('nextDay').onclick = () => select(null, shiftDate(date, 1));
byId('date').onchange = event => {
  if (event.target.value && event.target.validity.valid) select(null, event.target.value);
};
byId('closePicker').onclick = () => picker.close();
byId('replay').onclick = () => { result.close(); select(index, date); };
byId('next').onclick = () => {
  result.close();
  if (date) return;
  if (index + 1 < missions.length) select(index + 1);
  else openPicker();
};
const firstUnplayed = missions.findIndex((_, number) => !best[number]);
select(Math.max(0, firstUnplayed));
