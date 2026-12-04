import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPuzzleGrid } from './gridGenerator.js';

test('buildPuzzleGrid places every normalized word and is deterministic for a given seed', () => {
  const words = ['São Paulo', 'Mt. Fuji', 'New York'];
  const runA = buildPuzzleGrid(1, words, 15, 424242);
  const runB = buildPuzzleGrid(1, words, 15, 424242);

  assert.equal(runA.placements.length, words.length);
  assert.deepEqual(runA.grid, runB.grid);
  assert.deepEqual(runA.placements, runB.placements);

  for (const p of runA.placements) {
    const spelled = p.coords.map(({ r, c }) => runA.grid[r][c]).join('');
    assert.equal(spelled, p.clean);
  }
});

test('buildPuzzleGrid expands grid size when a word is longer than minSize', () => {
  const longWord = 'LLANFAIRPWLLGWYNGYLL'; // 20 letters
  const result = buildPuzzleGrid(2, [longWord], 15, 100);
  assert.ok(result.size >= longWord.length);
  assert.equal(result.placements.length, 1);
});