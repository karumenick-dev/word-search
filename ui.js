export class BookUI {
  constructor(callbacks) {
    this.callbacks = callbacks;

    this.bookEl = document.getElementById('book');
    this.leftPageEl = document.getElementById('left-page');
    this.rightPageEl = document.getElementById('right-page');
    this.flipLeafEl = document.getElementById('flip-leaf');

    this.categoryPillsEl = document.getElementById('category-pills');
    this.modePillsEl = document.getElementById('mode-pills');
    this.bgPillsEl = document.getElementById('bg-pills');
    this.highlighterPillsEl = document.getElementById('highlighter-pills');

    this.prevBtn = document.getElementById('prev-btn');
    this.nextBtn = document.getElementById('next-btn');
    this.pageIndicatorEl = document.getElementById('page-indicator');
    this.resetBtn = document.getElementById('reset-puzzle-btn');

    this.puzzleNumberEl = document.getElementById('puzzle-number');
    this.puzzleTitleEl = document.getElementById('puzzle-title');
    this.puzzleCategoryLabelEl = document.getElementById('puzzle-category-label');
    this.wordsFoundCountEl = document.getElementById('words-found-count');
    this.progressFillEl = document.getElementById('progress-fill');
    this.wordBankEl = document.getElementById('word-bank');
    this.rightPageNumEl = document.getElementById('right-page-num');

    this.gridWrapperEl = document.getElementById('grid-wrapper');
    this.letterGridEl = document.getElementById('letter-grid');
    this.highlightLayerEl = document.getElementById('highlight-layer');
    this.toastEl = document.getElementById('toast');

    this.isDragging = false;
    this.dragStartCell = null;
    this.currentSelection = [];
    this.toastTimer = null;

    this.bindStaticEvents();
  }

  bindStaticEvents() {
    // Theme Modes (Light, Dark, Sepia)
    this.modePillsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      this.setActivePill(this.modePillsEl, btn);
      document.documentElement.setAttribute('data-theme', btn.dataset.mode);
    });

    // Four Paper Backgrounds
    this.bgPillsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bg]');
      if (!btn) return;
      this.setActivePill(this.bgPillsEl, btn);
      const hex = btn.dataset.bg;
      document.body.style.setProperty('--page-bg', hex);

      const isDarkBg = hex === '#291c27' || hex === '#1e2736';
      document.body.classList.toggle('dark-paper', isDarkBg);
      document.body.classList.toggle('light-paper', !isDarkBg);
    });

    // Seven Highlighter Colors
    this.highlighterPillsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      this.setActivePill(this.highlighterPillsEl, btn);
      this.callbacks.onHighlighterChange(btn.dataset.color);
    });

    // NEXT & PREVIOUS Buttons
    this.prevBtn.addEventListener('click', () => this.callbacks.onPrevPage());
    this.nextBtn.addEventListener('click', () => this.callbacks.onNextPage());

    // Reset Current Puzzle
    this.resetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onResetPuzzle();
    });

    // Tap / Click Left Page -> Previous Page (ignoring clicks on interactive controls)
    this.leftPageEl.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('.word-bank')) return;
      this.callbacks.onPrevPage();
    });

    // Tap / Click Right Page margins -> Next Page (ignoring drag selections inside grid)
    this.rightPageEl.addEventListener('click', (e) => {
      if (e.target.closest('.grid-wrapper')) return;
      this.callbacks.onNextPage();
    });

    // Unified Pointer Events for Desktop Mouse Drag & Mobile Touch Drag
    this.bindGridDragEvents();
  }

  bindGridDragEvents() {
    const getCellFromPoint = (clientX, clientY) => {
      const el = document.elementFromPoint(clientX, clientY);
      const cell = el?.closest('.grid-cell');
      if (!cell) return null;
      return {
        r: Number(cell.dataset.r),
        c: Number(cell.dataset.c)
      };
    };

    const handlePointerDown = (e) => {
      const cell = getCellFromPoint(e.clientX, e.clientY);
      if (!cell) return;
      e.preventDefault();
      this.isDragging = true;
      this.dragStartCell = cell;
      this.currentSelection = [cell];
      this.callbacks.onSelectionMove(this.currentSelection);
    };

    const handlePointerMove = (e) => {
      if (!this.isDragging || !this.dragStartCell) return;
      e.preventDefault();
      const targetCell = getCellFromPoint(e.clientX, e.clientY);
      if (!targetCell) return;

      const lineCells = this.computeStraightLine(this.dragStartCell, targetCell);
      if (lineCells.length > 0) {
        this.currentSelection = lineCells;
        this.callbacks.onSelectionMove(this.currentSelection);
      }
    };

    const handlePointerUp = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.callbacks.onSelectionComplete(this.currentSelection);
      this.dragStartCell = null;
      this.currentSelection = [];
    };

    this.gridWrapperEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  }

  // Constrains drag vector to horizontal, vertical, or exact 45-degree diagonal
  computeStraightLine(start, end) {
    const dr = end.r - start.r;
    const dc = end.c - start.c;

    if (dr === 0 && dc === 0) return [start];

    const absR = Math.abs(dr);
    const absC = Math.abs(dc);

    if (dr !== 0 && dc !== 0 && absR !== absC) {
      return [];
    }

    const steps = Math.max(absR, absC);
    const stepR = dr === 0 ? 0 : dr / absR;
    const stepC = dc === 0 ? 0 : dc / absC;

    const path = [];
    for (let i = 0; i <= steps; i++) {
      path.push({
        r: start.r + stepR * i,
        c: start.c + stepC * i
      });
    }
    return path;
  }

  renderCategoryPills(categories, activeCategory) {
    this.categoryPillsEl.innerHTML = '';
    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = `pill ${cat === activeCategory ? 'active' : ''}`;
      btn.textContent = cat;
      btn.dataset.category = cat;
      btn.addEventListener('click', () => {
        this.setActivePill(this.categoryPillsEl, btn);
        this.callbacks.onCategorySelect(cat);
      });
      this.categoryPillsEl.appendChild(btn);
    });
  }

  setActivePill(container, activeBtn) {
    container.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
    activeBtn.classList.add('active');
  }

  animatePageFlip(direction, onMidpointRender) {
    const animClass = direction === 'next' ? 'flipping-next' : 'flipping-prev';
    this.flipLeafEl.classList.remove('flipping-next', 'flipping-prev');
    void this.flipLeafEl.offsetWidth; // Force reflow
    this.flipLeafEl.classList.add(animClass);

    setTimeout(() => {
      onMidpointRender();
    }, 310);

    setTimeout(() => {
      this.flipLeafEl.classList.remove(animClass);
    }, 690);
  }

  renderPuzzle(puzzle, index, total, foundList, activeColor) {
    this.puzzleNumberEl.textContent = `#${puzzle.id}`;
    this.puzzleTitleEl.textContent = puzzle.title;
    this.puzzleCategoryLabelEl.textContent = `Category: ${puzzle.category} • Drag across letters to highlight`;
    this.rightPageNumEl.textContent = `${puzzle.id}`;
    this.pageIndicatorEl.textContent = `Page ${index + 1} of ${total}`;

    this.prevBtn.disabled = index === 0;
    this.nextBtn.disabled = index === total - 1;

    // Update progress bar
    const totalWords = puzzle.placements.length;
    const foundCount = foundList.length;
    this.wordsFoundCountEl.textContent = `${foundCount} / ${totalWords}`;
    const pct = totalWords > 0 ? Math.round((foundCount / totalWords) * 100) : 0;
    this.progressFillEl.style.width = `${pct}%`;

    // Render word bank
    const foundMap = new Map(foundList.map((item) => [item.clean, item.color]));
    this.wordBankEl.innerHTML = '';

    puzzle.placements.forEach((p) => {
      const li = document.createElement('li');
      const isFound = foundMap.has(p.clean);
      li.className = `word-item ${isFound ? 'found' : ''}`;

      const dot = document.createElement('span');
      dot.className = 'word-dot';
      if (isFound) {
        dot.style.backgroundColor = foundMap.get(p.clean);
      }

      const label = document.createElement('span');
      label.textContent = p.display;

      li.append(dot, label);
      this.wordBankEl.appendChild(li);
    });

    // Render letter grid
    this.letterGridEl.style.gridTemplateColumns = `repeat(${puzzle.size}, 1fr)`;
    this.letterGridEl.style.gridTemplateRows = `repeat(${puzzle.size}, 1fr)`;
    this.letterGridEl.innerHTML = '';

    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.textContent = puzzle.grid[r][c];
        this.letterGridEl.appendChild(cell);
      }
    }

    this.renderHighlights(puzzle.size, foundList, [], activeColor);
  }

  renderHighlights(gridSize, foundList, activeSelectionCoords, activeColor) {
    // Clear active selection styling on cells
    this.letterGridEl.querySelectorAll('.in-selection').forEach((el) => {
      el.classList.remove('in-selection');
    });

    activeSelectionCoords.forEach(({ r, c }) => {
      const cellEl = this.letterGridEl.querySelector(`[data-r="${r}"][data-c="${c}"]`);
      if (cellEl) cellEl.classList.add('in-selection');
    });

    // Draw smooth rounded highlighter strokes on SVG overlay
    this.highlightLayerEl.setAttribute('viewBox', `0 0 ${gridSize * 100} ${gridSize * 100}`);
    this.highlightLayerEl.innerHTML = '';

    const drawStroke = (coords, color, opacity = 0.42) => {
      if (!coords || coords.length === 0) return;
      const first = coords[0];
      const last = coords[coords.length - 1];

      const x1 = first.c * 100 + 50;
      const y1 = first.r * 100 + 50;
      const x2 = last.c * 100 + 50;
      const y2 = last.r * 100 + 50;

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', x2);
      line.setAttribute('y2', y2);
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', '74');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-opacity', String(opacity));
      this.highlightLayerEl.appendChild(line);
    };

    // Draw saved word highlights
    foundList.forEach((item) => {
      drawStroke(item.coords, item.color, 0.44);
    });

    // Draw live cursor/finger drag highlight
    if (activeSelectionCoords.length > 0) {
      drawStroke(activeSelectionCoords, activeColor, 0.5);
    }
  }

  showToast(message) {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 2400);
  }
}