import test from 'node:test';
import assert from 'node:assert/strict';

function createElementStub(tagOrId = 'div') {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const children = [];

  const el = {
    id: tagOrId,
    tagName: String(tagOrId).toUpperCase(),
    style: {},
    dataset: {},
    textContent: '',
    disabled: false,
    offsetWidth: 100,
    parentNode: null,
    classList: {
      add(...tokens) {
        tokens.forEach((t) => classes.add(t));
      },
      remove(...tokens) {
        tokens.forEach((t) => classes.delete(t));
      },
      toggle(token, force) {
        if (force === undefined) {
          if (classes.has(token)) classes.delete(token);
          else classes.add(token);
        } else if (force) {
          classes.add(token);
        } else {
          classes.delete(token);
        }
      },
      contains(token) {
        return classes.has(token);
      }
    },
    setAttribute(name, value) {
      attrs.set(name, String(value));
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null;
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((item) => item !== fn));
    },
    dispatchEvent(event) {
      const targetEvent = {
        type: event.type,
        target: event.target || el,
        clientX: event.clientX ?? 0,
        clientY: event.clientY ?? 0,
        key: event.key ?? '',
        preventDefault() {},
        stopPropagation() {}
      };
      for (const fn of listeners.get(event.type) || []) {
        fn(targetEvent);
      }
    },
    appendChild(child) {
      child.parentNode = el;
      children.push(child);
      return child;
    },
    append(...nodes) {
      for (const node of nodes) {
        el.appendChild(node);
      }
    },
    remove() {
      if (el.parentNode && Array.isArray(el.parentNode.children)) {
        el.parentNode.children = el.parentNode.children.filter((c) => c !== el);
      }
    },
    getBoundingClientRect() {
      return { left: 10, top: 20, width: 60, height: 24, right: 70, bottom: 44 };
    },
    closest(selector) {
      const className = selector.startsWith('.') ? selector.slice(1) : null;
      if (className && classes.has(className)) return el;
      return null;
    },
    querySelector(selector) {
      const matchAttr = selector.match(/^\[data-r="(\d+)"\]\[data-c="(\d+)"\]$/);
      if (matchAttr) {
        const targetR = Number(matchAttr[1]);
        const targetC = Number(matchAttr[2]);
        return (
          children.find(
            (c) => Number(c.dataset?.r) === targetR && Number(c.dataset?.c) === targetC
          ) || null
        );
      }
      if (selector.startsWith('.')) {
        const cls = selector.slice(1);
        return children.find((c) => c.classList.contains(cls)) || null;
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector.startsWith('.')) {
        const cls = selector.slice(1);
        return children.filter((c) => c.classList.contains(cls));
      }
      return [];
    },
    children
  };

  Object.defineProperty(el, 'className', {
    get() {
      return Array.from(classes).join(' ');
    },
    set(val) {
      classes.clear();
      String(val || '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((cls) => classes.add(cls));
    }
  });

  Object.defineProperty(el, 'innerHTML', {
    get() {
      return children.map((c) => c.textContent || '').join('');
    },
    set(val) {
      if (val === '') {
        children.length = 0;
      }
    }
  });

  return el;
}

function setupDOM() {
  const byId = new Map();
  const docListeners = new Map();
  const winListeners = new Map();

  const ids = [
    'book',
    'left-page',
    'right-page',
    'flip-leaf',
    'category-pills',
    'mode-dropdown',
    'mode-trigger',
    'mode-menu',
    'current-mode-label',
    'bg-dropdown',
    'bg-trigger',
    'bg-menu',
    'current-bg-swatch',
    'current-bg-label',
    'highlighter-dropdown',
    'highlighter-trigger',
    'highlighter-menu',
    'current-highlighter-swatch',
    'current-highlighter-label',
    'prev-btn',
    'next-btn',
    'page-indicator',
    'hint-btn',
    'hint-btn-wrap',
    'prev-reshuffle-btn',
    'next-reshuffle-btn',
    'puzzle-number',
    'puzzle-title',
    'puzzle-category-label',
    'words-found-count',
    'progress-fill',
    'reshuffle-status',
    'word-bank',
    'right-page-num',
    'grid-wrapper',
    'letter-grid',
    'highlight-layer',
    'toast'
  ];

  for (const id of ids) {
    byId.set(id, createElementStub(id));
  }

  globalThis.document = {
    body: createElementStub('body'),
    documentElement: createElementStub('html'),
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, createElementStub(id));
      return byId.get(id);
    },
    createElement(tag) {
      return createElementStub(tag);
    },
    createElementNS(_ns, tag) {
      return createElementStub(tag);
    },
    elementFromPoint() {
      return null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type) || [];
      docListeners.set(type, list.filter((item) => item !== fn));
    }
  };

  globalThis.window = {
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type) || [];
      winListeners.set(type, list.filter((item) => item !== fn));
    }
  };

  return { byId, docListeners };
}

test('computeStraightLine returns horizontal, vertical, and 45-degree diagonal paths and rejects non-straight lines', async () => {
  setupDOM();
  const { BookUI } = await import('../ui.js');
  const ui = new BookUI({});

  assert.deepEqual(ui.computeStraightLine({ r: 2, c: 1 }, { r: 2, c: 4 }), [
    { r: 2, c: 1 },
    { r: 2, c: 2 },
    { r: 2, c: 3 },
    { r: 2, c: 4 }
  ]);

  assert.deepEqual(ui.computeStraightLine({ r: 1, c: 3 }, { r: 3, c: 1 }), [
    { r: 1, c: 3 },
    { r: 2, c: 2 },
    { r: 3, c: 1 }
  ]);

  assert.deepEqual(ui.computeStraightLine({ r: 0, c: 0 }, { r: 2, c: 3 }), []);
});

test('renderPuzzle updates counters, navigation state, word bank, and grid cells', async () => {
  const { byId } = setupDOM();
  const { BookUI } = await import('../ui.js');
  const ui = new BookUI({});

  const puzzle = {
    id: 3,
    title: 'EAST AFRICAN WILDLIFE',
    category: 'Wildlife',
    size: 2,
    grid: [
      ['L', 'I'],
      ['O', 'N']
    ],
    placements: [
      {
        display: 'Lion',
        clean: 'LION',
        coords: [
          { r: 0, c: 0 },
          { r: 0, c: 1 },
          { r: 1, c: 0 },
          { r: 1, c: 1 }
        ]
      }
    ]
  };

  const state = {
    seeds: [null],
    activeSeedIndex: 0,
    foundByIndex: {
      0: [{ clean: 'LION', display: 'Lion', coords: puzzle.placements[0].coords, color: '#EAB308' }]
    }
  };

  ui.renderPuzzle(puzzle, 0, 2, state, '#EAB308', 10);

  assert.equal(byId.get('puzzle-number').textContent, '#3');
  assert.equal(byId.get('puzzle-title').textContent, 'EAST AFRICAN WILDLIFE');
  assert.equal(byId.get('words-found-count').textContent, '1 / 1');
  assert.equal(byId.get('progress-fill').style.width, '100%');
  assert.equal(byId.get('prev-btn').disabled, true);
  assert.equal(byId.get('next-btn').disabled, false);
  assert.equal(byId.get('hint-btn').disabled, true);
  assert.equal(byId.get('letter-grid').children.length, 4);
  assert.equal(byId.get('word-bank').children.length, 1);
  assert.equal(byId.get('word-bank').children[0].classList.contains('found'), true);
});

test('dropdown toggles and closes on Escape, and revealHintCell marks target cell', async () => {
  const { byId, docListeners } = setupDOM();
  const { BookUI } = await import('../ui.js');
  const ui = new BookUI({});

  const modeWrap = byId.get('mode-dropdown');
  const modeTrigger = byId.get('mode-trigger');

  modeTrigger.dispatchEvent({ type: 'click', target: modeTrigger });
  assert.equal(modeWrap.classList.contains('open'), true);
  assert.equal(modeTrigger.getAttribute('aria-expanded'), 'true');

  for (const fn of docListeners.get('keydown') || []) {
    fn({ key: 'Escape' });
  }
  assert.equal(modeWrap.classList.contains('open'), false);
  assert.equal(modeTrigger.getAttribute('aria-expanded'), 'false');

  const cell = createElementStub('div');
  cell.dataset = { r: '1', c: '2' };
  byId.get('letter-grid').appendChild(cell);

  ui.revealHintCell({ r: 1, c: 2 });
  assert.equal(cell.classList.contains('hinted-cell'), true);
});