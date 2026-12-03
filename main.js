import {
  fetchPuzzles,
  loadSavedProgress,
  savePuzzleState,
  buildSinglePuzzle
} from './api.js';
import { BookUI } from './ui.js';

const MAX_RESHUFFLES = 10;

class WanderlustApp {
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
      onResetPuzzle: () => this.resetCurrentPuzzle()
    });
  }

  async init() {
    try {
      const data = await fetchPuzzles(this.progress);
      this.allPuzzles = data.puzzles;
      this.categories = ['All', ...data.categories];
      this.filteredPuzzles = [...this.allPuzzles];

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
    if (!puzzle) return { foundWords: [], reshuffleCount: 0, seed: null };
    return (
      this.progress[puzzle.id] || {
        foundWords: [],
        reshuffleCount: 0,
        seed: null
      }
    );
  }

  getCurrentFoundWords() {
    return this.getCurrentPuzzleState().foundWords || [];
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
    const foundList = currentState.foundWords || [];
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
        foundWords: updatedFound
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

  resetCurrentPuzzle() {
    const puzzle = this.currentPuzzle;
    if (!puzzle) return;

    const currentState = this.getCurrentPuzzleState();
    const currentCount = currentState.reshuffleCount || 0;

    if (currentCount >= MAX_RESHUFFLES) {
      this.ui.showToast(`Maximum ${MAX_RESHUFFLES} reshuffles reached for #${puzzle.id}`);
      return;
    }

    const nextCount = currentCount + 1;
    const nextSeed = puzzle.id * 9973 + nextCount * 104729 + Math.floor(Math.random() * 9000);
    const rebuilt = buildSinglePuzzle(puzzle, nextSeed);

    this.allPuzzles = this.allPuzzles.map((p) => (p.id === puzzle.id ? rebuilt : p));
    this.filteredPuzzles = this.filteredPuzzles.map((p) => (p.id === puzzle.id ? rebuilt : p));

    const updatedState = {
      foundWords: [],
      reshuffleCount: nextCount,
      seed: nextSeed
    };

    this.progress[puzzle.id] = updatedState;
    savePuzzleState(puzzle.id, updatedState);
    this.renderCurrentSpread();

    const remaining = MAX_RESHUFFLES - nextCount;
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

window.addEventListener('DOMContentLoaded', () => {
  const app = new WanderlustApp();
  app.init();
});
