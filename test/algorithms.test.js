import test from 'node:test';
import assert from 'node:assert/strict';

import { Grid } from '../src/grid.js';
import { ALGORITHMS, astar, bfs, dijkstra, pathCost } from '../src/algorithms.js';
import { MinHeap } from '../src/heap.js';
import { MAZES, mulberry32 } from '../src/maze.js';

function fromAscii(rows) {
  // S = start, E = end, # = wall, 5 = weight 5, . = open
  const g = new Grid(rows.length, rows[0].length);
  let start;
  let end;
  rows.forEach((line, r) => [...line].forEach((ch, c) => {
    const i = g.index(r, c);
    if (ch === '#') g.walls.add(i);
    if (ch === 'S') start = i;
    if (ch === 'E') end = i;
    if (/\d/.test(ch)) g.weights.set(i, Number(ch));
  }));
  return { g, start, end };
}

function isValidPath(g, path, start, end) {
  if (path[0] !== start || path.at(-1) !== end) return false;
  for (let k = 1; k < path.length; k++) {
    if (!g.neighbors(path[k - 1]).includes(path[k])) return false;
  }
  return true;
}

test('heap pops in priority order with FIFO ties', () => {
  const h = new MinHeap();
  [[5, 'e'], [1, 'a'], [3, 'c'], [1, 'b'], [4, 'd']].forEach(([p, v]) => h.push(v, p));
  const out = [];
  while (h.size) out.push(h.pop());
  assert.deepEqual(out, ['a', 'b', 'c', 'd', 'e']);
});

test('every algorithm finds a valid path around walls', () => {
  const { g, start, end } = fromAscii([
    'S..#....',
    '.#.#.##.',
    '.#...#..',
    '.####.#.',
    '......#E',
  ]);
  for (const [key, { fn }] of Object.entries(ALGORITHMS)) {
    const { path } = fn(g, start, end);
    assert.ok(path.length, `${key} found no path`);
    assert.ok(isValidPath(g, path, start, end), `${key} returned an invalid path`);
  }
});

test('optimal algorithms agree on the shortest unweighted path', () => {
  const { g, start, end } = fromAscii([
    'S.....#...',
    '.####.#.#.',
    '......#.#.',
    '.#######..',
    '.........E',
  ]);
  const expected = bfs(g, start, end).path.length;
  for (const [key, a] of Object.entries(ALGORITHMS)) {
    if (a.optimal) assert.equal(a.fn(g, start, end).path.length, expected, key);
  }
});

test('weighted algorithms route around expensive cells; BFS does not', () => {
  const { g, start, end } = fromAscii([
    '.....',
    'S999E',
    '.....',
  ]);
  const straight = bfs(g, start, end);
  assert.equal(straight.path.length, 5);    // goes through the 9s
  assert.equal(straight.cost, 28);
  for (const fn of [dijkstra, astar]) {
    const res = fn(g, start, end);
    assert.equal(res.cost, 6);              // detour: 6 steps of cost 1
    assert.equal(res.cost, pathCost(g, res.path));
  }
});

test('A* explores fewer cells than Dijkstra on an open grid', () => {
  const g = new Grid(30, 30);
  const s = g.index(15, 2);
  const e = g.index(15, 27);
  assert.ok(astar(g, s, e).visited.length < dijkstra(g, s, e).visited.length / 3);
});

test('unreachable target returns an empty path', () => {
  const { g, start, end } = fromAscii(['S#.', '##.', '..E']);
  for (const { fn } of Object.values(ALGORITHMS)) assert.deepEqual(fn(g, start, end).path, []);
});

test('A* matches Dijkstra cost on random weighted grids (property test)', () => {
  const rand = mulberry32(42);
  for (let trial = 0; trial < 60; trial++) {
    const g = new Grid(15, 15);
    for (let i = 0; i < 225; i++) {
      const x = rand();
      if (x < 0.25) g.walls.add(i);
      else if (x < 0.4) g.weights.set(i, 1 + Math.floor(rand() * 9));
    }
    const s = 0;
    const e = 224;
    g.walls.delete(s); g.walls.delete(e);
    const d = dijkstra(g, s, e);
    const a = astar(g, s, e);
    assert.equal(a.path.length > 0, d.path.length > 0);
    if (d.path.length) {
      assert.equal(a.cost, d.cost, `trial ${trial}`);
      assert.ok(isValidPath(g, a.path, s, e));
    }
  }
});

test('mazes are deterministic with a seed and keep start/end connected', () => {
  for (const [key, { fn }] of Object.entries(MAZES)) {
    if (key === 'scatter') continue; // scatter may legitimately block the path
    for (const seed of [1, 2, 3, 99]) {
      const g = new Grid(21, 41);
      const s = g.index(10, 9);
      const e = g.index(10, 30);
      const walls = fn(g, [s, e], mulberry32(seed));
      assert.deepEqual(walls, fn(new Grid(21, 41), [s, e], mulberry32(seed)));
      walls.forEach((w) => g.walls.add(w));
      assert.ok(!g.walls.has(s) && !g.walls.has(e));
      assert.ok(bfs(g, s, e).path.length > 0, `${key} seed ${seed} disconnected start/end`);
    }
  }
});

test('backtracker produces a perfect maze (BFS and DFS give the same path)', () => {
  const g = new Grid(21, 21);
  const s = g.index(1, 1);
  const e = g.index(19, 19);
  MAZES.backtracker.fn(g, [s, e], mulberry32(7)).forEach((w) => g.walls.add(w));
  const viaBfs = bfs(g, s, e).path;
  const viaDfs = ALGORITHMS.dfs.fn(g, s, e).path;
  assert.deepEqual(viaDfs, viaBfs); // only one simple path exists in a perfect maze
});
