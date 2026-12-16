export class BookUI {
  constructor(callbacks) {
    this.callbacks = callbacks;

    this.bookEl = document.getElementById('book');
    this.leftPageEl = document.getElementById('left-page');
    this.rightPageEl = document.getElementById('right-page');
    this.flipLeafEl = document.getElementById('flip-leaf');

    this.categoryPillsEl = document.getElementById('category-pills');

    // Mode Dropdown Elements
    this.modeDropdownEl = document.getElementById('mode-dropdown');
    this.modeTriggerEl = document.getElementById('mode-trigger');
    this.modeMenuEl = document.getElementById('mode-menu');
    this.currentModeLabelEl = document.getElementById('current-mode-label');

    // Background Dropdown Elements
    this.bgDropdownEl = document.getElementById('bg-dropdown');
    this.bgTriggerEl = document.getElementById('bg-trigger');
    this.bgMenuEl = document.getElementById('bg-menu');
    this.currentBgSwatchEl = document.getElementById('current-bg-swatch');
    this.currentBgLabelEl = document.getElementById('current-bg-label');

    // Highlighter Dropdown Elements
    this.highlighterDropdownEl = document.getElementById('highlighter-dropdown');
    this.highlighterTriggerEl = document.getElementById('highlighter-trigger');
    this.highlighterMenuEl = document.getElementById('highlighter-menu');
    this.currentHighlighterSwatchEl = document.getElementById('current-highlighter-swatch');
    this.currentHighlighterLabelEl = document.getElementById('current-highlighter-label');

    this.prevBtn = document.getElementById('prev-btn');
    this.nextBtn = document.getElementById('next-btn');
    this.pageIndicatorEl = document.getElementById('page-indicator');
    this.hintBtn = document.getElementById('hint-btn');
    this.hintBtnWrap = document.getElementById('hint-btn-wrap');
    this.prevReshuffleBtn = document.getElementById('prev-reshuffle-btn');
    this.nextReshuffleBtn = document.getElementById('next-reshuffle-btn');

    this.puzzleNumberEl = document.getElementById('puzzle-number');
    this.puzzleTitleEl = document.getElementById('puzzle-title');
    this.puzzleCategoryLabelEl = document.getElementById('puzzle-category-label');
    this.wordsFoundCountEl = document.getElementById('words-found-count');
    this.progressFillEl = document.getElementById('progress-fill');
    this.reshuffleStatusEl = document.getElementById('reshuffle-status');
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
    const dropdowns = [
      { wrap: this.modeDropdownEl, trigger: this.modeTriggerEl },
      { wrap: this.bgDropdownEl, trigger: this.bgTriggerEl },
      { wrap: this.highlighterDropdownEl, trigger: this.highlighterTriggerEl }
    ];

    const toggleDropdown = (targetWrap, targetTrigger) => {
      const isOpen = targetWrap.classList.contains('open');
      this.closeAllDropdowns();
      if (!isOpen) {
        targetWrap.classList.add('open');
        targetTrigger.setAttribute('aria-expanded', 'true');
      }
    };

    dropdowns.forEach(({ wrap, trigger }) => {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDropdown(wrap, trigger);
      });
    });

    // Close dropdowns on outside click or Escape key
    document.addEventListener('click', () => this.closeAllDropdowns());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeAllDropdowns();
    });

    // Mode Selection inside Dropdown
    this.modeMenuEl.addEventListener('click', (e) => {
      const item = e.target.closest('[data-mode]');
      if (!item) return;
      e.stopPropagation();
      this.modeMenuEl.querySelectorAll('.dropdown-item').forEach((el) => el.classList.remove('active'));
      item.classList.add('active');

      document.documentElement.setAttribute('data-theme', item.dataset.mode);
      this.currentModeLabelEl.textContent = item.dataset.label;
      this.closeAllDropdowns();
    });

    // Background Selection inside Dropdown ("Background: <Option>")
    this.bgMenuEl.addEventListener('click', (e) => {
      const item = e.target.closest('[data-bg]');
      if (!item) return;
      e.stopPropagation();
      this.bgMenuEl.querySelectorAll('.dropdown-item').forEach((el) => el.classList.remove('active'));
      item.classList.add('active');

      const hex = item.dataset.bg;
      document.body.style.setProperty('--page-bg', hex);
      this.currentBgSwatchEl.style.backgroundColor = hex;
      this.currentBgLabelEl.textContent = `Background: ${item.dataset.name}`;

      const isDarkBg = hex === '#291c27' || hex === '#1e2736';
      document.body.classList.toggle('dark-paper', isDarkBg);
      document.body.classList.toggle('light-paper', !isDarkBg);
      this.closeAllDropdowns();
    });

    // Highlighter Selection inside Dropdown ("Highlighter: <Option>")
    this.highlighterMenuEl.addEventListener('click', (e) => {
      const item = e.target.closest('[data-color]');
      if (!item) return;
      e.stopPropagation();
      this.highlighterMenuEl.querySelectorAll('.dropdown-item').forEach((el) => el.classList.remove('active'));
      item.classList.add('active');

      const color = item.dataset.color;
      this.currentHighlighterSwatchEl.style.backgroundColor = color;
      this.currentHighlighterLabelEl.textContent = `Highlighter: ${item.dataset.name}`;
      this.callbacks.onHighlighterChange(color);
      this.closeAllDropdowns();
    });

    // NEXT & PREVIOUS Page Buttons
    this.prevBtn.addEventListener('click', () => this.callbacks.onPrevPage());
    this.nextBtn.addEventListener('click', () => this.callbacks.onNextPage());

    // HINT Button -> Rising wink emoji + reveal random letter of an unfound word
    if (this.hintBtn) {
      this.hintBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.spawnRisingWink();
        this.callbacks.onRequestHint();
      });
    }

    // PREVIOUS & NEXT Reshuffle Buttons
    if (this.prevReshuffleBtn) {
      this.prevReshuffleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onPrevReshuffle();
      });
    }

    if (this.nextReshuffleBtn) {
      this.nextReshuffleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onNextReshuffle();
      });
    }

    // Tap left/right page edges horizontally on both desktop and stacked mobile views
    const handlePageEdgeTap = (e, pageEl) => {
      if (e.target.closest('button') || e.target.closest('.word-bank') || e.target.closest('.grid-wrapper')) {
        return;
      }

      const rect = pageEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const edgeThreshold = rect.width * 0.18;

      if (relX <= edgeThreshold && this.leftPageEl.classList.contains('can-turn')) {
        this.callbacks.onPrevPage();
      } else if (relX >= rect.width - edgeThreshold && this.rightPageEl.classList.contains('can-turn')) {
        this.callbacks.onNextPage();
      }
    };

    this.leftPageEl.addEventListener('click', (e) => handlePageEdgeTap(e, this.leftPageEl));
    this.rightPageEl.addEventListener('click', (e) => handlePageEdgeTap(e, this.rightPageEl));

    // Unified Pointer Events for Desktop Mouse Drag & Mobile Touch Drag
    this.bindGridDragEvents();
  }

  closeAllDropdowns() {
    [
      [this.modeDropdownEl, this.modeTriggerEl],
      [this.bgDropdownEl, this.bgTriggerEl],
      [this.highlighterDropdownEl, this.highlighterTriggerEl]
    ].forEach(([wrap, trigger]) => {
      wrap.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
    });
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

  // Each pill is a real link to its topic page (so search engines can follow it),
  // but a plain click still just switches the category inside the book.
  renderCategoryPills(categories, activeCategory) {
    this.categoryPillsEl.innerHTML = '';
    categories.forEach((cat) => {
      const link = document.createElement('a');
      link.href = cat === 'All' ? '/puzzles/' : `/puzzles/${cat.toLowerCase()}-word-search/`;
      link.className = `pill ${cat === activeCategory ? 'active' : ''}`;
      link.textContent = cat;
      link.dataset.category = cat;
      link.addEventListener('click', (event) => {
        // Let ctrl/cmd/shift/middle-click open the topic page in a new tab as usual
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
        event.preventDefault();
        this.setActivePill(this.categoryPillsEl, link);
        this.callbacks.onCategorySelect(cat);
      });
      this.categoryPillsEl.appendChild(link);
    });
  }

  setActivePill(container, activeBtn) {
    container.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
    activeBtn.classList.add('active');
  }

  animatePageFlip(direction, onMidpointRender) {
    const animClass = direction === 'next' ? 'flipping-next' : 'flipping-prev';
    this.flipLeafEl.classList.remove('flipping-next', 'flipping-prev');
    void this.flipLeafEl.offsetWidth;
    this.flipLeafEl.classList.add(animClass);

    setTimeout(() => {
      onMidpointRender();
    }, 300);

    setTimeout(() => {
      this.flipLeafEl.classList.remove(animClass);
    }, 660);
  }

  spawnRisingWink() {
    if (!this.hintBtn) return;
    const rect = this.hintBtn.getBoundingClientRect();
    const winkEl = document.createElement('span');
    winkEl.className = 'floating-wink';
    winkEl.textContent = '😉';
    winkEl.setAttribute('aria-hidden', 'true');

    const driftX = `${Math.round((Math.random() - 0.5) * 28)}px`;
    winkEl.style.setProperty('--drift-x', driftX);
    winkEl.style.left = `${rect.left + rect.width / 2}px`;
    winkEl.style.top = `${rect.top - 4}px`;

    document.body.appendChild(winkEl);

    winkEl.addEventListener('animationend', () => {
      winkEl.remove();
    });
  }

  revealHintCell(coord) {
    this.letterGridEl.querySelectorAll('.hinted-cell').forEach((el) => {
      el.classList.remove('hinted-cell');
    });
    if (!coord) return;
    const cellEl = this.letterGridEl.querySelector(`[data-r="${coord.r}"][data-c="${coord.c}"]`);
    if (cellEl) {
      cellEl.classList.add('hinted-cell');
    }
  }

  setHintButtonEnabled(enabled) {
    if (this.hintBtn) {
      this.hintBtn.disabled = !enabled;
    }
  }

  renderPuzzle(puzzle, index, total, puzzleState, activeColor, maxReshuffles = 10) {
    const seeds = Array.isArray(puzzleState.seeds) && puzzleState.seeds.length > 0
      ? puzzleState.seeds
      : [null];
    const activeSeedIndex = Math.min(
      Math.max(puzzleState.activeSeedIndex ?? 0, 0),
      seeds.length - 1
    );
    const totalCreatedReshuffles = Math.max(0, seeds.length - 1);
    const remainingNewReshuffles = Math.max(0, maxReshuffles - totalCreatedReshuffles);

    const foundByIndex = puzzleState.foundByIndex || {};
    const foundList = foundByIndex[activeSeedIndex] || [];

    this.puzzleNumberEl.textContent = `#${puzzle.id}`;
    this.puzzleTitleEl.textContent = puzzle.title;
    this.puzzleCategoryLabelEl.textContent = `Category: ${puzzle.category} • Drag across letters to highlight`;
    this.rightPageNumEl.textContent = `${puzzle.id}`;
    this.pageIndicatorEl.textContent = `Page ${index + 1} of ${total}`;

    // Conditional Navigation & Cursor Availability
    const canGoPrev = index > 0;
    const canGoNext = index < total - 1;

    this.prevBtn.disabled = !canGoPrev;
    this.nextBtn.disabled = !canGoNext;

    this.leftPageEl.classList.toggle('can-turn', canGoPrev);
    this.rightPageEl.classList.toggle('can-turn', canGoNext);

    this.leftPageEl.removeAttribute('title');
    this.rightPageEl.removeAttribute('title');

    // Update progress bar & reshuffle status
    const totalWords = puzzle.placements.length;
    const foundCount = foundList.length;
    this.wordsFoundCountEl.textContent = `${foundCount} / ${totalWords}`;
    const pct = totalWords > 0 ? Math.round((foundCount / totalWords) * 100) : 0;
    this.progressFillEl.style.width = `${pct}%`;

    if (this.reshuffleStatusEl) {
      if (totalCreatedReshuffles >= maxReshuffles && activeSeedIndex >= maxReshuffles) {
        this.reshuffleStatusEl.textContent =
          `${maxReshuffles}/${maxReshuffles} reshuffles done, you've reached the end of your reshuffles!`;
      } else {
        this.reshuffleStatusEl.textContent =
          `${activeSeedIndex}/${maxReshuffles} reshuffles done, you can still reshuffle this puzzle ${remainingNewReshuffles} ${remainingNewReshuffles === 1 ? 'time' : 'times'}`;
      }
    }

    if (this.prevReshuffleBtn) {
      this.prevReshuffleBtn.disabled = activeSeedIndex <= 0;
    }

    if (this.nextReshuffleBtn) {
      const canStepForwardExisting = activeSeedIndex < seeds.length - 1;
      const canCreateNew = totalCreatedReshuffles < maxReshuffles;
      this.nextReshuffleBtn.disabled = !canStepForwardExisting && !canCreateNew;
    }

    this.setHintButtonEnabled(foundCount < totalWords);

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
    this.letterGridEl.querySelectorAll('.in-selection').forEach((el) => {
      el.classList.remove('in-selection');
    });

    activeSelectionCoords.forEach(({ r, c }) => {
      const cellEl = this.letterGridEl.querySelector(`[data-r="${r}"][data-c="${c}"]`);
      if (cellEl) cellEl.classList.add('in-selection');
    });

    this.highlightLayerEl.setAttribute('viewBox', `0 0 ${gridSize * 100} ${gridSize * 100}`);
    this.highlightLayerEl.setAttribute('preserveAspectRatio', 'none');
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
      line.setAttribute('stroke-width', '84');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-opacity', String(opacity));
      this.highlightLayerEl.appendChild(line);
    };

    foundList.forEach((item) => {
      drawStroke(item.coords, item.color, 0.44);
    });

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