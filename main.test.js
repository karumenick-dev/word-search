import test from 'node:test';
import assert from 'node:assert/strict';

function setupGlobals() {
  const listeners = new Map();
  const docListeners = new Map();
  const storage = new Map();

  const makeMockElement = (id = '') => {
    const classSet = new Set();
    return {
      id,
      style: {},
      dataset: {},
      textContent: '',
      innerHTML: '',
      disabled: false,
      classList: {
        add: (...cls) => cls.forEach((c) => classSet.add(c)),
        remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
        toggle: (c, force) => {
          if (force === undefined) {
            if (classSet.has(c)) classSet.delete(c);
            else classSet.add(c);
          } else if (force) {
            classSet.add(c);
          } else {
            classSet.delete(c);
          }
        },
        contains: (c) => classSet.has(c)
      },
      setAttribute() {},
      getAttribute() {
        return null;
      },
      removeAttribute() {},
      addEventListener() {},
      removeEventListener() {},
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      closest() {
        return null;
      },
      appendChild() {},
      append() {}
    };
  };

  const elementsById = new Map();
  const getEl = (id) => {
    if (!elementsById.has(id)) elementsById.set(id, makeMockElement(id));
    return elementsById.get(id);
  };

  globalThis.document = {
    body: makeMockElement('body'),
    documentElement: makeMockElement('html'),
    getElementById: getEl,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => makeMockElement(tag),
    createElementNS: (_ns, tag) => makeMockElement(tag),
    elementFromPoint: () => null,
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
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((item) => item !== fn));
    },
    dispatchEvent(event) {
      for (const fn of listeners.get(event.type) || []) {
        fn(event);
      }
    }
  };

  globalThis.localStorage = {
    getItem(key) {
      return storage.has(key) ? storage.get(key) : null;
    },
    setItem(key, value) {
      storage.set(key, String(value));
    },
    removeItem(key) {
      storage.delete(key);
    },
    clear() {
      storage.clear();
    }
  };
}