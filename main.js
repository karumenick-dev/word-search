import {
  fetchPuzzles,
  loadSavedProgress,
  savePuzzleProgress,
  clearPuzzleProgress
} from './api.js';
import { BookUI } from './ui.js';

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
      const data = await fetchPuzzles();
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

  getCurrentFoundWords() {
    const puzzle = this.currentPuzzle;
    return puzzle ? this.progress[puzzle.id] || [] : [];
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
      this.getCurrentFoundWords(),
      this.activeHighlighter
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

    const foundList = this.getCurrentFoundWords();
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

      this.progress[puzzle.id] = updatedFound;
      savePuzzleProgress(puzzle.id, updatedFound);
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
    delete this.progress[puzzle.id];
    clearPuzzleProgress(puzzle.id);
    this.renderCurrentSpread();
    this.ui.showToast(`Reset #${puzzle.id}`);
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
