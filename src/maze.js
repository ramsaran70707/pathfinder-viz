/**
 * Maze generators. Each returns the list of wall cells in the order they
 * should be drawn, so the UI can animate the maze being built.
 * `rand` is injectable for reproducible tests.
 */

export function mulberry32(seed) {
  return function rand() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (rand, lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)); // inclusive

/**
 * Maze passages live on odd coordinates. Return the cells of a short L-shaped
 * corridor from each kept cell (start/end) to the nearest odd/odd cell, so
 * the endpoints are always reachable wherever the user placed them.
 */
function keepCorridors(grid, keep) {
  const toOdd = (v, max) => {
    if (v % 2 === 1) return v;
    return v + 1 < max - 1 ? v + 1 : v - 1;
  };
  const cells = new Set();
  for (const k of keep) {
    const [r, c] = grid.coords(k);
    const r2 = toOdd(r, grid.rows);
    const c2 = toOdd(c, grid.cols);
    cells.add(k);
    cells.add(grid.index(r2, c));
    cells.add(grid.index(r2, c2));
  }
  return cells;
}

/** Recursive division: split chambers with walls, leaving one gap in each. */
export function recursiveDivision(grid, keep = [], rand = Math.random) {
  const walls = [];
  const keepSet = keepCorridors(grid, keep);
  const add = (r, c) => {
    const i = grid.index(r, c);
    if (!keepSet.has(i)) walls.push(i);
  };

  // Outer border
  for (let c = 0; c < grid.cols; c++) { add(0, c); add(grid.rows - 1, c); }
  for (let r = 1; r < grid.rows - 1; r++) { add(r, 0); add(r, grid.cols - 1); }

  const divide = (r0, c0, r1, c1) => {
    const h = r1 - r0 + 1;
    const w = c1 - c0 + 1;
    if (h < 3 || w < 3) return;
    const horizontal = h > w || (h === w && rand() < 0.5);
    if (horizontal) {
      // wall on an odd row, gap on an even column (keeps corridors 1 cell wide)
      const rows = []; for (let r = r0 + 1; r < r1; r += 2) rows.push(r);
      const cols = []; for (let c = c0; c <= c1; c += 2) cols.push(c);
      if (!rows.length || !cols.length) return;
      const wr = rows[randInt(rand, 0, rows.length - 1)];
      const gap = cols[randInt(rand, 0, cols.length - 1)];
      for (let c = c0; c <= c1; c++) if (c !== gap) add(wr, c);
      divide(r0, c0, wr - 1, c1);
      divide(wr + 1, c0, r1, c1);
    } else {
      const cols = []; for (let c = c0 + 1; c < c1; c += 2) cols.push(c);
      const rows = []; for (let r = r0; r <= r1; r += 2) rows.push(r);
      if (!rows.length || !cols.length) return;
      const wc = cols[randInt(rand, 0, cols.length - 1)];
      const gap = rows[randInt(rand, 0, rows.length - 1)];
      for (let r = r0; r <= r1; r++) if (r !== gap) add(r, wc);
      divide(r0, c0, r1, wc - 1);
      divide(r0, wc + 1, r1, c1);
    }
  };
  divide(1, 1, grid.rows - 2, grid.cols - 2);
  return walls;
}

/**
 * Randomized depth-first "backtracker": carves a perfect maze (exactly one
 * path between any two open cells). Returns walls = every cell not carved.
 */
export function backtracker(grid, keep = [], rand = Math.random) {
  const open = new Set();
  const cellsR = [];
  for (let r = 1; r < grid.rows - 1; r += 2) cellsR.push(r);
  const cellsC = [];
  for (let c = 1; c < grid.cols - 1; c += 2) cellsC.push(c);
  if (!cellsR.length || !cellsC.length) return [];

  const startR = cellsR[0];
  const startC = cellsC[0];
  const stack = [[startR, startC]];
  open.add(grid.index(startR, startC));
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const options = [[-2, 0], [0, 2], [2, 0], [0, -2]]
      .map(([dr, dc]) => [r + dr, c + dc, r + dr / 2, c + dc / 2])
      .filter(([nr, nc]) => nr > 0 && nc > 0 && nr < grid.rows - 1 && nc < grid.cols - 1
        && !open.has(grid.index(nr, nc)));
    if (!options.length) { stack.pop(); continue; }
    const [nr, nc, mr, mc] = options[Math.floor(rand() * options.length)];
    open.add(grid.index(mr, mc));
    open.add(grid.index(nr, nc));
    stack.push([nr, nc]);
  }

  for (const k of keepCorridors(grid, keep)) open.add(k);

  const walls = [];
  for (let i = 0; i < grid.rows * grid.cols; i++) if (!open.has(i)) walls.push(i);
  return walls;
}

/** Scatter: each cell becomes a wall with probability `density`. */
export function scatter(grid, keep = [], rand = Math.random, density = 0.28) {
  const keepSet = new Set(keep);
  const walls = [];
  for (let i = 0; i < grid.rows * grid.cols; i++) {
    if (!keepSet.has(i) && rand() < density) walls.push(i);
  }
  return walls;
}

export const MAZES = {
  division: { name: 'Recursive Division', fn: recursiveDivision },
  backtracker: { name: 'Randomized DFS (perfect maze)', fn: backtracker },
  scatter: { name: 'Random Scatter', fn: scatter },
};
