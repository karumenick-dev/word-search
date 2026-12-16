import {
  fetchPuzzles,
  loadSavedProgress,
  savePuzzleState,
  buildSinglePuzzle,
  findPuzzleIndexById
} from './api.js';
import { BookUI } from './ui.js';

const MAX_RESHUFFLES = 10;

export class WanderlustApp {
  constructor() {
    this.allPuzzles = [];
    this.filteredPuzzles = [];
    this.categories = [];
    this.activeCategory = 'All';
    this.currentIndex = 0;
    this.activeHighlighter = '#EAB308'; // Default: Amber / Warm Gold
    this.progress = loadSavedProgress();

    this.ui = new BookUI({
      onCategorySelect: (cat) => this.filterByCategory(cat),
      onHighlighterChange: (color) => {
        this.activeHighlighter = color;
      },
      onPrevPage: () => this.goToPage(this.currentIndex - 1, 'prev'),
      onNextPage: () => this.goToPage(this.currentIndex + 1, 'next'),
      onSelectionMove: (coords) => this.handleSelectionMove(coords),
      onSelectionComplete: (coords) => this.handleSelectionComplete(coords),
      onRequestHint: () => this.handleRequestHint(),
      onPrevReshuffle: () => this.goToPrevReshuffle(),
      onNextReshuffle: () => this.goToNextReshuffle()
    });
  }

  async init() {
    try {
      const data = await fetchPuzzles(this.progress);
      this.allPuzzles = data.puzzles;
      this.categories = ['All', ...data.categories];
      this.filteredPuzzles = [...this.allPuzzles];

      // Deep link from the puzzle pages: /?puzzle=12 opens puzzle 12
      const requestedId = new URLSearchParams(window.location?.search ?? '').get('puzzle');
      const startIndex = findPuzzleIndexById(this.filteredPuzzles, requestedId);
      if (startIndex >= 0) this.currentIndex = startIndex;

      this.ui.renderCategoryPills(this.categories, this.activeCategory);
      this.renderCurrentSpread();
      this.bindKeyboardNavigation();
    } catch (err) {
      console.error(err);
      this.ui.showToast('Error loading puzzle book. Run via a local web server.');
    }
  }

  get currentPuzzle() {
    return this.filteredPuzzles[this.currentIndex];
  }

  getCurrentPuzzleState() {
    const puzzle = this.currentPuzzle;
    if (!puzzle) {
      return { seeds: [null], activeSeedIndex: 0, foundByIndex: {} };
    }
    const existing = this.progress[puzzle.id];
    const seeds = Array.isArray(existing?.seeds) && existing.seeds.length > 0
      ? existing.seeds
      : [null];
    const activeSeedIndex = Math.min(
      Math.max(existing?.activeSeedIndex ?? 0, 0),
      seeds.length - 1
    );
    return {
      seeds,
      activeSeedIndex,
      foundByIndex: existing?.foundByIndex || {}
    };
  }

  getCurrentFoundWords() {
    const state = this.getCurrentPuzzleState();
    return state.foundByIndex[state.activeSeedIndex] || [];
  }

  applyPuzzleSeedAtIndex(puzzleId, seeds, targetIndex) {
    const targetPuzzle = this.allPuzzles.find((p) => p.id === puzzleId);
    if (!targetPuzzle) return;

    const seedValue = seeds[targetIndex] ?? null;
    const rebuilt = buildSinglePuzzle(targetPuzzle, seedValue);

    this.allPuzzles = this.allPuzzles.map((p) => (p.id === puzzleId ? rebuilt : p));
    this.filteredPuzzles = this.filteredPuzzles.map((p) => (p.id === puzzleId ? rebuilt : p));
  }

  filterByCategory(category) {
    this.activeCategory = category;
    this.filteredPuzzles =
      category === 'All'
        ? [...this.allPuzzles]
        : this.allPuzzles.filter((p) => p.category === category);

    this.currentIndex = 0;
    this.renderCurrentSpread();
  }

  goToPage(targetIndex, direction) {
    if (targetIndex < 0 || targetIndex >= this.filteredPuzzles.length) return;
    this.ui.animatePageFlip(direction, () => {
      this.currentIndex = targetIndex;
      this.renderCurrentSpread();
    });
  }

  renderCurrentSpread() {
    const puzzle = this.currentPuzzle;
    if (!puzzle) return;
    this.ui.renderPuzzle(
      puzzle,
      this.currentIndex,
      this.filteredPuzzles.length,
      this.getCurrentPuzzleState(),
      this.activeHighlighter,
      MAX_RESHUFFLES
    );
  }

  handleSelectionMove(coords) {
    const puzzle = this.currentPuzzle;
    if (!puzzle) return;
    this.ui.renderHighlights(
      puzzle.size,
      this.getCurrentFoundWords(),
      coords,
      this.activeHighlighter
    );
  }

  handleSelectionComplete(coords) {
    const puzzle = this.currentPuzzle;
    if (!puzzle || coords.length < 2) {
      this.handleSelectionMove([]);
      return;
    }

    const forwardWord = coords.map(({ r, c }) => puzzle.grid[r][c]).join('');
    const backwardWord = forwardWord.split('').reverse().join('');

    const currentState = this.getCurrentPuzzleState();
    const foundList = currentState.foundByIndex[currentState.activeSeedIndex] || [];
    const alreadyFound = new Set(foundList.map((f) => f.clean));

    const matchedPlacement = puzzle.placements.find(
      (p) =>
        !alreadyFound.has(p.clean) &&
        (p.clean === forwardWord || p.clean === backwardWord)
    );

    if (matchedPlacement) {
      const updatedFound = [
        ...foundList,
        {
          clean: matchedPlacement.clean,
          display: matchedPlacement.display,
          coords,
          color: this.activeHighlighter
        }
      ];

      const updatedState = {
        ...currentState,
        foundByIndex: {
          ...currentState.foundByIndex,
          [currentState.activeSeedIndex]: updatedFound
        }
      };

      this.progress[puzzle.id] = updatedState;
      savePuzzleState(puzzle.id, updatedState);
      this.renderCurrentSpread();

      if (updatedFound.length === puzzle.placements.length) {
        this.ui.showToast(`🎉 Completed #${puzzle.id}: ${puzzle.title}!`);
      } else {
        this.ui.showToast(`✨ Found: ${matchedPlacement.display}`);
      }
    } else {
      // Clear non-matching selection stroke
      this.handleSelectionMove([]);
    }
  }

  handleRequestHint() {
    const puzzle = this.currentPuzzle;
    if (!puzzle) return;

    const foundList = this.getCurrentFoundWords();
    const foundSet = new Set(foundList.map((f) => f.clean));
    const remaining = puzzle.placements.filter((p) => !foundSet.has(p.clean));

    if (remaining.length === 0) {
      this.ui.showToast('All words in this puzzle are already found!');
      return;
    }

    // Pick a random unfound word, then a random letter position inside it
    const chosenWord = remaining[Math.floor(Math.random() * remaining.length)];
    const randomIndex = Math.floor(Math.random() * chosenWord.coords.length);
    const targetCoord = chosenWord.coords[randomIndex];
    const letter = puzzle.grid[targetCoord.r][targetCoord.c];

    this.ui.revealHintCell(targetCoord);
    this.ui.showToast(`😉 Hint: "${letter}" is part of ${chosenWord.display}`);
  }

  goToPrevReshuffle() {
    const puzzle = this.currentPuzzle;
    if (!puzzle) return;

    const currentState = this.getCurrentPuzzleState();
    if (currentState.activeSeedIndex <= 0) return;

    const prevIndex = currentState.activeSeedIndex - 1;
    this.applyPuzzleSeedAtIndex(puzzle.id, currentState.seeds, prevIndex);

    const updatedState = {
      ...currentState,
      activeSeedIndex: prevIndex
    };

    this.progress[puzzle.id] = updatedState;
    savePuzzleState(puzzle.id, updatedState);
    this.renderCurrentSpread();
    this.ui.showToast(`↩ Switched to reshuffle ${prevIndex}/${MAX_RESHUFFLES}`);
  }

  goToNextReshuffle() {
    const puzzle = this.currentPuzzle;
    if (!puzzle) return;

    const currentState = this.getCurrentPuzzleState();
    const { seeds, activeSeedIndex } = currentState;
    const totalCreated = seeds.length - 1;

    // Step forward into an already-generated reshuffle if available
    if (activeSeedIndex < totalCreated) {
      const nextIndex = activeSeedIndex + 1;
      this.applyPuzzleSeedAtIndex(puzzle.id, seeds, nextIndex);

      const updatedState = {
        ...currentState,
        activeSeedIndex: nextIndex
      };

      this.progress[puzzle.id] = updatedState;
      savePuzzleState(puzzle.id, updatedState);
      this.renderCurrentSpread();
      this.ui.showToast(`↪ Switched to reshuffle ${nextIndex}/${MAX_RESHUFFLES}`);
      return;
    }

    // Otherwise generate a new reshuffle up to MAX_RESHUFFLES
    if (totalCreated >= MAX_RESHUFFLES) {
      this.ui.showToast(`${maxOrEndToast(MAX_RESHUFFLES)}`);
      return;
    }

    const nextIndex = totalCreated + 1;
    const nextSeed = puzzle.id * 9973 + nextIndex * 104729 + Math.floor(Math.random() * 9000);
    const nextSeeds = [...seeds, nextSeed];

    this.applyPuzzleSeedAtIndex(puzzle.id, nextSeeds, nextIndex);

    const updatedState = {
      ...currentState,
      seeds: nextSeeds,
      activeSeedIndex: nextIndex
    };

    this.progress[puzzle.id] = updatedState;
    savePuzzleState(puzzle.id, updatedState);
    this.renderCurrentSpread();

    const remaining = MAX_RESHUFFLES - nextIndex;
    this.ui.showToast(`🔀 Reshuffled #${puzzle.id} (${remaining} left)`);
  }

  bindKeyboardNavigation() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        this.goToPage(this.currentIndex + 1, 'next');
      } else if (e.key === 'ArrowLeft') {
        this.goToPage(this.currentIndex - 1, 'prev');
      }
    });
  }
}

function maxOrEndToast(maxReshuffles) {
  return `${maxReshuffles}/${maxReshuffles} reshuffles done, you've reached the end of your reshuffles!`;
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new WanderlustApp();
  app.init();
});
