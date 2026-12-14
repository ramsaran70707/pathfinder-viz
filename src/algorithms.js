import { MinHeap } from './heap.js';

/**
 * Every algorithm has the signature (grid, start, end) => Result, where
 *   visited: cell indices in the order they were expanded (for animation)
 *   path:    cells from start to end inclusive, or [] if unreachable
 *   cost:    sum of entry costs along the path (start excluded)
 */

function reconstruct(prev, start, end) {
  if (start === end) return [start];
  if (!prev.has(end)) return [];
  const path = [end];
  let cur = end;
  while (cur !== start) {
    cur = prev.get(cur);
    path.push(cur);
  }
  return path.reverse();
}

export function pathCost(grid, path) {
  return path.slice(1).reduce((sum, i) => sum + grid.cost(i), 0);
}

function result(grid, visited, path) {
  return { visited, path, cost: pathCost(grid, path) };
}

/** Breadth-first search: shortest path by number of steps; ignores weights. */
export function bfs(grid, start, end) {
  const prev = new Map();
  const seen = new Set([start]);
  const visited = [];
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    visited.push(cur);
    if (cur === end) break;
    for (const n of grid.neighbors(cur)) {
      if (!seen.has(n)) {
        seen.add(n);
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  return result(grid, visited, reconstruct(prev, start, end));
}

/** Depth-first search: finds *a* path, usually a long winding one. Not optimal. */
export function dfs(grid, start, end) {
  const prev = new Map();
  const seen = new Set();
  const visited = [];
  const stack = [start];
  while (stack.length) {
    const cur = stack.pop();
    if (seen.has(cur)) continue;
    seen.add(cur);
    visited.push(cur);
    if (cur === end) break;
    const ns = grid.neighbors(cur);
    for (let k = ns.length - 1; k >= 0; k--) {  // reverse so "up" is explored first
      const n = ns[k];
      if (!seen.has(n)) {
        prev.set(n, cur);
        stack.push(n);
      }
    }
  }
  return result(grid, visited, reconstruct(prev, start, end));
}

/**
 * Generic best-first search. Dijkstra, A* and Greedy are all this function
 * with a different priority:
 *   Dijkstra: g          A*: g + h          Greedy: h
 */
function bestFirst(grid, start, end, priority) {
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const closed = new Set();
  const visited = [];
  const open = new MinHeap();
  open.push(start, priority(0, start));
  while (open.size) {
    const cur = open.pop();
    if (closed.has(cur)) continue; // stale heap entry
    closed.add(cur);
    visited.push(cur);
    if (cur === end) break;
    for (const n of grid.neighbors(cur)) {
      if (closed.has(n)) continue;
      const g = dist.get(cur) + grid.cost(n);
      if (g < (dist.get(n) ?? Infinity)) {
        dist.set(n, g);
        prev.set(n, cur);
        open.push(n, priority(g, n));
      }
    }
  }
  return result(grid, visited, reconstruct(prev, start, end));
}

export function dijkstra(grid, start, end) {
  return bestFirst(grid, start, end, (g) => g);
}

/** A* with the Manhattan heuristic, which is admissible on a 4-connected grid with costs >= 1. */
export function astar(grid, start, end) {
  // Tie-break on h so A* prefers cells closer to the goal; this keeps it from
  // flooding plateaus of equal f without breaking optimality.
  return bestFirst(grid, start, end, (g, n) => {
    const h = grid.manhattan(n, end);
    return g + h + h * 1e-6;
  });
}

/** Greedy best-first: very fast, but not guaranteed to find the cheapest path. */
export function greedy(grid, start, end) {
  return bestFirst(grid, start, end, (g, n) => grid.manhattan(n, end));
}

/** Bidirectional BFS: two frontiers meet in the middle, exploring ~half the cells. */
export function bidirectional(grid, start, end) {
  if (start === end) return result(grid, [start], [start]);
  const prevA = new Map([[start, null]]);
  const prevB = new Map([[end, null]]);
  let frontA = [start];
  let frontB = [end];
  const visited = [];
  let meet = null;

  const expand = (front, mine, other) => {
    const next = [];
    for (const cur of front) {
      visited.push(cur);
      for (const n of grid.neighbors(cur)) {
        if (mine.has(n)) continue;
        mine.set(n, cur);
        if (other.has(n)) return { meet: n, next };
        next.push(n);
      }
    }
    return { meet: null, next };
  };

  while (frontA.length && frontB.length) {
    let r = expand(frontA, prevA, prevB);
    frontA = r.next;
    if (r.meet !== null) { meet = r.meet; break; }
    r = expand(frontB, prevB, prevA);
    frontB = r.next;
    if (r.meet !== null) { meet = r.meet; break; }
  }
  if (meet === null) return result(grid, visited, []);

  const left = [];
  for (let c = meet; c !== null; c = prevA.get(c)) left.push(c);
  const right = [];
  for (let c = prevB.get(meet); c !== null; c = prevB.get(c)) right.push(c);
  return result(grid, visited, [...left.reverse(), ...right]);
}

export const ALGORITHMS = {
  astar: { name: 'A* Search', fn: astar, weighted: true, optimal: true },
  dijkstra: { name: "Dijkstra's", fn: dijkstra, weighted: true, optimal: true },
  bfs: { name: 'Breadth-First Search', fn: bfs, weighted: false, optimal: true },
  bidirectional: { name: 'Bidirectional BFS', fn: bidirectional, weighted: false, optimal: true },
  greedy: { name: 'Greedy Best-First', fn: greedy, weighted: true, optimal: false },
  dfs: { name: 'Depth-First Search', fn: dfs, weighted: false, optimal: false },
};
