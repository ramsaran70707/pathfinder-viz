/**
 * A rectangular grid of cells addressed by a flat index (row * cols + col).
 * Walls block movement; weighted cells cost more to enter (default cost 1).
 */
export class Grid {
  constructor(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    this.walls = new Set();
    this.weights = new Map();
  }

  index(r, c) {
    return r * this.cols + c;
  }

  coords(i) {
    return [Math.floor(i / this.cols), i % this.cols];
  }

  inBounds(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
  }

  cost(i) {
    return this.weights.get(i) ?? 1;
  }

  /** Orthogonal neighbours in a fixed order (up, right, down, left) for deterministic results. */
  neighbors(i) {
    const [r, c] = this.coords(i);
    const out = [];
    for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (this.inBounds(nr, nc)) {
        const j = this.index(nr, nc);
        if (!this.walls.has(j)) out.push(j);
      }
    }
    return out;
  }

  manhattan(a, b) {
    const [r1, c1] = this.coords(a);
    const [r2, c2] = this.coords(b);
    return Math.abs(r1 - r2) + Math.abs(c1 - c2);
  }

  clone() {
    const g = new Grid(this.rows, this.cols);
    g.walls = new Set(this.walls);
    g.weights = new Map(this.weights);
    return g;
  }
}
