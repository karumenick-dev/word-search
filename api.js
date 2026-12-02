import { buildPuzzleGrid } from './gridGenerator.js';

const STORAGE_KEY = 'wanderlust_word_search_progress_v1';

export async function fetchPuzzles() {
  const response = await fetch('./db.json');
  if (!response.ok) {
    throw new Error(`Failed to load puzzle database (${response.status})`);
  }
  const data = await response.json();

  // Enrich each puzzle with its deterministic 15x15 letter grid and word coordinates
  const enrichedPuzzles = data.puzzles.map((puzzle) => {
    const generated = buildPuzzleGrid(puzzle.id, puzzle.words, 15);
    return {
      ...puzzle,
      size: generated.size,
      grid: generated.grid,
      placements: generated.placements
    };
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

export function savePuzzleProgress(puzzleId, foundWords) {
  try {
    const all = loadSavedProgress();
    all[puzzleId] = foundWords;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch (err) {
    console.warn('Unable to persist progress:', err);
  }
}

export function clearPuzzleProgress(puzzleId) {
  try {
    const all = loadSavedProgress();
    delete all[puzzleId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch (err) {
    console.warn('Unable to clear progress:', err);
  }
}