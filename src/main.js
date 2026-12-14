import { Grid } from './grid.js';
import { ALGORITHMS } from './algorithms.js';
import { MAZES } from './maze.js';

const WEIGHT = 5;
const $ = (sel) => document.querySelector(sel);

const els = {
  grid: $('#grid'),
  algorithm: $('#algorithm'),
  maze: $('#maze'),
  speed: $('#speed'),
  run: $('#run'),
  compare: $('#compare'),
  clearPath: $('#clear-path'),
  clearBoard: $('#clear-board'),
  info: $('#info'),
  stats: $('#stats'),
  dialog: $('#compare-dialog'),
};

// ---- state ----------------------------------------------------------------
let grid;
let cells = [];
let start;
let end;
let running = false;
let hasResult = false;
let wKey = false;

function fitGrid() {
  const size = window.innerWidth < 700 ? 18 : 24;
  document.documentElement.style.setProperty('--size', `${size}px`);
  const usableW = Math.min(window.innerWidth - 48, 1400);
  const usableH = window.innerHeight - 260;
  let cols = Math.floor(usableW / (size + 1));
  let rows = Math.floor(usableH / (size + 1));
  // Odd dimensions make mazes line up with the border.
  cols = Math.max(11, cols - (cols % 2 === 0 ? 1 : 0));
  rows = Math.max(11, rows - (rows % 2 === 0 ? 1 : 0));
  return { rows, cols };
}

function buildGrid() {
  const { rows, cols } = fitGrid();
  grid = new Grid(rows, cols);
  const mid = Math.floor(rows / 2) | 1;
  start = grid.index(mid, Math.floor(cols / 4) | 1);
  end = grid.index(mid, Math.floor((3 * cols) / 4) | 1);

  els.grid.style.gridTemplateColumns = `repeat(${cols}, var(--size))`;
  els.grid.replaceChildren();
  cells = [];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < rows * cols; i++) {
    const div = document.createElement('div');
    div.className = 'cell';
    div.dataset.i = i;
    frag.appendChild(div);
    cells.push(div);
  }
  els.grid.appendChild(frag);
  paintEndpoints();
  hasResult = false;
  els.stats.hidden = true;
  setInfo();
}

function paintEndpoints() {
  for (const c of cells) c.classList.remove('start', 'end');
  cells[start].classList.add('start');
  cells[end].classList.add('end');
}

function setInfo(html) {
  const algo = ALGORITHMS[els.algorithm.value];
  els.info.innerHTML = html ?? `<strong>${algo.name}</strong> is ${algo.weighted ? 'weighted' : '<em>unweighted</em> (weights are ignored)'} and ${algo.optimal ? '<strong>guarantees</strong>' : '<strong>does not guarantee</strong>'} the shortest path.`;
}

// ---- editing ----------------------------------------------------------------
function setWall(i, on) {
  if (i === start || i === end) return;
  grid.weights.delete(i);
  cells[i].classList.remove('weight');
  if (on) grid.walls.add(i); else grid.walls.delete(i);
  cells[i].classList.toggle('wall', on);
}

function setWeight(i, on) {
  if (i === start || i === end) return;
  grid.walls.delete(i);
  cells[i].classList.remove('wall');
  if (on) grid.weights.set(i, WEIGHT); else grid.weights.delete(i);
  cells[i].classList.toggle('weight', on);
}

function clearPath() {
  for (const c of cells) c.classList.remove('visited', 'path');
  hasResult = false;
}

function clearBoard() {
  clearPath();
  for (const i of [...grid.walls]) setWall(i, false);
  for (const i of [...grid.weights.keys()]) setWeight(i, false);
  els.stats.hidden = true;
}

let drag = null; // { mode: 'wall'|'erase'|'weight'|'unweight'|'start'|'end' }

function cellFromEvent(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  return el?.classList.contains('cell') && el.parentElement === els.grid ? Number(el.dataset.i) : null;
}

function applyDrag(i) {
  if (i === null || !drag) return;
  if (drag.mode === 'start' || drag.mode === 'end') {
    if (i === start || i === end || grid.walls.has(i)) return;
    if (drag.mode === 'start') start = i; else end = i;
    grid.weights.delete(i);
    cells[i].classList.remove('weight');
    paintEndpoints();
    if (hasResult) runInstant(); // live re-route while dragging
    return;
  }
  if (drag.mode === 'wall') setWall(i, true);
  else if (drag.mode === 'erase') setWall(i, false);
  else if (drag.mode === 'weight') setWeight(i, true);
  else if (drag.mode === 'unweight') setWeight(i, false);
}

els.grid.addEventListener('pointerdown', (e) => {
  if (running) return;
  const i = cellFromEvent(e);
  if (i === null) return;
  e.preventDefault();
  if (i === start) drag = { mode: 'start' };
  else if (i === end) drag = { mode: 'end' };
  else if (wKey || e.shiftKey) drag = { mode: grid.weights.has(i) ? 'unweight' : 'weight' };
  else drag = { mode: grid.walls.has(i) ? 'erase' : 'wall' };
  if (hasResult && !['start', 'end'].includes(drag.mode)) clearPath();
  applyDrag(i);
});
window.addEventListener('pointermove', (e) => { if (drag) applyDrag(cellFromEvent(e)); });
window.addEventListener('pointerup', () => { drag = null; });
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'w') wKey = true; });
window.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'w') wKey = false; });

// ---- running ------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function delayFor() {
  // Map slider 1..100 to roughly 60ms..0ms per step, batching cells at high speed.
  const v = Number(els.speed.value);
  return { delay: Math.round(60 * (1 - v / 100) ** 2), batch: v > 90 ? 8 : v > 70 ? 3 : 1 };
}

function setRunning(on) {
  running = on;
  for (const b of [els.run, els.compare, els.clearPath, els.clearBoard, els.algorithm, els.maze]) b.disabled = on;
}

function solve() {
  const algo = ALGORITHMS[els.algorithm.value];
  const t0 = performance.now();
  const res = algo.fn(grid, start, end);
  return { ...res, ms: performance.now() - t0, algo };
}

function showStats(res) {
  const found = res.path.length > 0;
  els.stats.hidden = false;
  els.stats.innerHTML = [
    ['Explored', res.visited.length],
    ['Path length', found ? res.path.length - 1 : '—'],
    ['Path cost', found ? res.cost : '—'],
    ['Compute', `${res.ms.toFixed(2)} ms`],
  ].map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('');
  if (!found) setInfo('<strong>No path found.</strong> The target is walled off.');
  else setInfo();
}

function runInstant() {
  clearPath();
  const res = solve();
  for (const i of res.visited) if (i !== start && i !== end) cells[i].classList.add('visited');
  for (const i of res.path) if (i !== start && i !== end) cells[i].classList.add('path');
  // Instant mode: skip the animations
  for (const c of cells) c.style.animation = 'none';
  requestAnimationFrame(() => { for (const c of cells) c.style.animation = ''; });
  hasResult = true;
  showStats(res);
}

async function runAnimated() {
  clearPath();
  setRunning(true);
  const res = solve();
  const { delay, batch } = delayFor();
  const visited = res.visited.filter((i) => i !== start && i !== end);
  for (let k = 0; k < visited.length; k++) {
    cells[visited[k]].classList.add('visited');
    if (k % batch === 0) await sleep(delay);
  }
  for (const i of res.path) {
    if (i === start || i === end) continue;
    cells[i].classList.add('path');
    await sleep(Math.max(12, delay * 2));
  }
  hasResult = true;
  showStats(res);
  setRunning(false);
}

async function generateMaze(key) {
  if (!key) return;
  clearBoard();
  setRunning(true);
  const walls = MAZES[key].fn(grid, [start, end]);
  const { delay } = delayFor();
  for (let k = 0; k < walls.length; k++) {
    setWall(walls[k], true);
    if (k % 6 === 0) await sleep(Math.min(delay, 8));
  }
  setRunning(false);
}

function compareAll() {
  const tbody = els.dialog.querySelector('tbody');
  const rows = Object.entries(ALGORITHMS).map(([, algo]) => {
    const t0 = performance.now();
    const res = algo.fn(grid, start, end);
    return { algo, res, ms: performance.now() - t0 };
  });
  const found = rows.filter((r) => r.res.path.length);
  const bestCost = Math.min(...found.map((r) => r.res.cost));
  tbody.innerHTML = rows.map(({ algo, res, ms }) => {
    const ok = res.path.length > 0;
    const best = ok && res.cost === bestCost;
    return `<tr class="${best ? 'best' : ''}">
      <td>${algo.name}</td>
      <td>${res.visited.length}</td>
      <td>${ok ? res.path.length - 1 : '—'}</td>
      <td>${ok ? res.cost : '—'}</td>
      <td>${ms.toFixed(2)} ms</td>
      <td>${ok ? (best ? '✓ cheapest' : '✗') : 'no path'}</td>
    </tr>`;
  }).join('');
  els.dialog.showModal();
}

// ---- wiring ---------------------------------------------------------------------
for (const [key, a] of Object.entries(ALGORITHMS)) els.algorithm.add(new Option(a.name, key));
for (const [key, m] of Object.entries(MAZES)) els.maze.add(new Option(m.name, key));

els.algorithm.addEventListener('change', () => { setInfo(); if (hasResult) runInstant(); });
els.maze.addEventListener('change', async () => { await generateMaze(els.maze.value); els.maze.value = ''; });
els.run.addEventListener('click', runAnimated);
els.compare.addEventListener('click', compareAll);
els.clearPath.addEventListener('click', () => { clearPath(); els.stats.hidden = true; });
els.clearBoard.addEventListener('click', clearBoard);

let resizeTimer;
window.addEventListener('resize', () => {
  if (running) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildGrid, 250);
});

buildGrid();
