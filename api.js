import { buildPuzzleGrid } from './gridGenerator.js';

const STORAGE_KEY = 'wanderlust_word_search_progress_v5';

export function buildSinglePuzzle(puzzle, seed = null) {
  const generated = buildPuzzleGrid(puzzle.id, puzzle.words, 15, seed);
  return {
    ...puzzle,
    size: generated.size,
    grid: generated.grid,
    placements: generated.placements
  };
}

export async function fetchPuzzles(savedState = {}) {
  const response = await fetch('./db.json');
  if (!response.ok) {
    throw new Error(`Failed to load puzzle database (${response.status})`);
  }
  const data = await response.json();

  const enrichedPuzzles = data.puzzles.map((puzzle) => {
    const puzzleState = savedState[puzzle.id];
    const seeds = Array.isArray(puzzleState?.seeds) && puzzleState.seeds.length > 0
      ? puzzleState.seeds
      : [null];
    const activeIndex = Math.min(
      Math.max(puzzleState?.activeSeedIndex ?? 0, 0),
      seeds.length - 1
    );
    const activeSeed = seeds[activeIndex] ?? null;
    return buildSinglePuzzle(puzzle, activeSeed);
  });

  return {
    meta: data.meta,
    categories: data.categories,
    puzzles: enrichedPuzzles
  };
}

export function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function savePuzzleState(puzzleId, puzzleState) {
  try {
    const all = loadSavedProgress();
    all[puzzleId] = puzzleState;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch (err) {
    console.warn('Unable to persist puzzle state:', err);
  }
}
