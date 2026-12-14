# Pathfinder

An interactive visualizer for graph search algorithms. Draw walls, add weighted terrain, generate mazes, and watch **A\***, **Dijkstra**, **BFS**, **DFS**, **Greedy Best-First** and **Bidirectional BFS** explore the grid in real time.

![Pathfinder screenshot](docs/screenshot.png)

## Features

- **6 search algorithms**, with notes on whether each is weighted and whether it guarantees the shortest path
- **3 maze generators**: recursive division, randomized DFS (a "perfect" maze), and random scatter, each animated as it builds
- **Weighted cells** (hold `W` or `Shift` and drag) that weighted algorithms route around and unweighted ones ignore
- **Live re-routing**: after a run, drag the start or target and the path updates instantly
- **Compare all**: runs every algorithm on the current board and tabulates cells explored, path length, path cost and run time
- Speed control, stats panel, responsive grid sizing, and `prefers-reduced-motion` support
- **No frameworks and no build step**: vanilla ES modules

## Algorithms

| Algorithm | Weighted | Optimal | How it works |
|---|:-:|:-:|---|
| **A\*** | ✓ | ✓ | Best-first on `g + h` with the Manhattan heuristic (admissible on a 4-connected grid) |
| **Dijkstra** | ✓ | ✓ | Best-first on `g`, the cost so far |
| **BFS** | ✗ | ✓ | Expands level by level; shortest in step count |
| **Bidirectional BFS** | ✗ | ✓ | Two BFS frontiers that meet in the middle |
| **Greedy Best-First** | ✓ | ✗ | Best-first on `h` only: fast, but easily fooled |
| **DFS** | ✗ | ✗ | Dives deep first; finds *a* path, rarely a good one |

A\*, Dijkstra and Greedy share a single `bestFirst()` implementation with a binary min-heap. Only the priority function differs, which makes their relationship explicit in code:

```js
export const dijkstra = (g, s, e) => bestFirst(g, s, e, (cost) => cost);
export const greedy   = (g, s, e) => bestFirst(g, s, e, (cost, n) => h(n));
export const astar    = (g, s, e) => bestFirst(g, s, e, (cost, n) => cost + h(n));
```

## Running locally

ES modules need to be served over HTTP (opening `index.html` from disk won't work):

```bash
npm start              # serves on http://localhost:5173
# or
python -m http.server 5173
```

## Tests

```bash
npm test
```

The algorithms are pure functions with no DOM access, so they're tested in Node with `node:test`:

- Every algorithm returns a **valid** path (contiguous, avoids walls)
- All optimal algorithms agree on the shortest path length
- Weighted algorithms detour around expensive cells while BFS doesn't
- A **property test** checks that A\* matches Dijkstra's cost on 60 random weighted grids
- Maze generators are deterministic under a seeded PRNG and always leave start and target connected
- The backtracker generates a *perfect* maze (verified because DFS and BFS find the identical path)

## Deploying to GitHub Pages

The CI workflow runs the tests and then deploys to Pages on every push to `main`. Enable it once under **Settings → Pages → Source: GitHub Actions**.

## Project structure

```
index.html
src/
├── algorithms.js   # search algorithms (pure)
├── maze.js         # maze generators + seeded PRNG (pure)
├── grid.js         # grid model: walls, weights, neighbours
├── heap.js         # binary min-heap with stable tie-breaking
├── main.js         # UI: rendering, input, animation
└── style.css
test/algorithms.test.js
```

## License

MIT
