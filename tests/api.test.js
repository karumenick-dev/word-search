import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSinglePuzzle,
  fetchPuzzles,
  loadSavedProgress,
  savePuzzleState
} from '../api.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    }
  };
}

test('buildSinglePuzzle attaches grid, size, and placements while preserving puzzle metadata', () => {
  const basePuzzle = {
    id: 1,
    title: 'COUNTRIES IN NORTH AMERICA',
    category: 'Countries',
    words: ['CANADA', 'CUBA', 'JAMAICA']
  };

  const builtA = buildSinglePuzzle(basePuzzle, 777);
  const builtB = buildSinglePuzzle(basePuzzle, 777);

  assert.equal(builtA.id, 1);
  assert.equal(builtA.title, 'COUNTRIES IN NORTH AMERICA');
  assert.equal(builtA.size, 15);
  assert.equal(builtA.placements.length, 3);
  assert.deepEqual(builtA.grid, builtB.grid);
  assert.deepEqual(builtA.placements, builtB.placements);
});

test('loadSavedProgress and savePuzzleState persist and safely handle corrupt JSON', () => {
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  // Empty initially
  assert.deepEqual(loadSavedProgress(), {});

  // Save state for puzzle #3
  const state = {
    seeds: [null, 12345],
    activeSeedIndex: 1,
    foundByIndex: { 1: [{ clean: 'KENYA', display: 'Kenya' }] }
  };
  savePuzzleState(3, state);

  const loaded = loadSavedProgress();
  assert.deepEqual(loaded[3], state);

  // Corrupt JSON fallback
  storage.setItem('wanderlust_word_search_progress_v4', '{not-valid-json');
  assert.deepEqual(loadSavedProgress(), {});
});

test('fetchPuzzles builds active seed grids from savedState and throws on HTTP error', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        meta: { total: 1 },
        categories: ['Countries'],
        puzzles: [
          {
            id: 10,
            title: 'EAST AFRICA',
            category: 'Countries',
            words: ['KENYA', 'TANZANIA', 'UGANDA']
          }
        ]
      })
    });

    const savedState = {
      10: {
        seeds: [null, 55555, 99999],
        activeSeedIndex: 1,
        foundByIndex: {}
      }
    };

    const result = await fetchPuzzles(savedState);
    const expectedFromSeed = buildSinglePuzzle(
      {
        id: 10,
        title: 'EAST AFRICA',
        category: 'Countries',
        words: ['KENYA', 'TANZANIA', 'UGANDA']
      },
      55555
    );

    assert.equal(result.categories.length, 1);
    assert.equal(result.puzzles.length, 1);
    assert.deepEqual(result.puzzles[0].grid, expectedFromSeed.grid);

    // Non-OK response error path
    globalThis.fetch = async () => ({
      ok: false,
      status: 404,
      json: async () => ({})
    });

    await assert.rejects(
      () => fetchPuzzles(),
      /Failed to load puzzle database \(404\)/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});