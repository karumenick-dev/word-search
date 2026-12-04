function createSeededRandom(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRECTIONS = [
  [0, 1],   // Right
  [0, -1],  // Left
  [1, 0],   // Down
  [-1, 0],  // Up
  [1, 1],   // Down-Right
  [1, -1],  // Down-Left
  [-1, 1],  // Up-Right
  [-1, -1]  // Up-Left
];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function placeWords(normalizedWords, size, rand) {
  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  const placements = [];

  for (const wordObj of normalizedWords) {
    const word = wordObj.clean;
    let placed = false;
    // Fisher-Yates shuffle: the same seed always gives the same order.
    // (sort() with a random comparison does not guarantee that.)
    const shuffledDirs = [...DIRECTIONS];
    for (let i = shuffledDirs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [shuffledDirs[i], shuffledDirs[j]] = [shuffledDirs[j], shuffledDirs[i]];
    }

    for (let attempt = 0; attempt < 250 && !placed; attempt++) {
      const [dr, dc] = shuffledDirs[attempt % shuffledDirs.length];
      const startR = Math.floor(rand() * size);
      const startC = Math.floor(rand() * size);

      const endR = startR + dr * (word.length - 1);
      const endC = startC + dc * (word.length - 1);

      if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

      let canPlace = true;
      for (let i = 0; i < word.length; i++) {
        const r = startR + dr * i;
        const c = startC + dc * i;
        if (grid[r][c] !== '' && grid[r][c] !== word[i]) {
          canPlace = false;
          break;
        }
      }

      if (canPlace) {
        const coords = [];
        for (let i = 0; i < word.length; i++) {
          const r = startR + dr * i;
          const c = startC + dc * i;
          grid[r][c] = word[i];
          coords.push({ r, c });
        }
        placements.push({
          display: wordObj.display,
          clean: word,
          coords
        });
        placed = true;
      }
    }
  }

  return { grid, placements };
}

// minSize is the smallest grid; it grows to fit the longest word.
export function buildPuzzleGrid(puzzleId, words, minSize = 15, seedValue = null) {
  const effectiveSeed = seedValue ?? puzzleId * 9973;
  const rand = createSeededRandom(effectiveSeed);

  const normalizedWords = words
    .map((raw) => ({
      display: raw,
      clean: raw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z]/g, '')
        .toUpperCase()
    }))
    .sort((a, b) => b.clean.length - a.clean.length);

  const size = Math.max(minSize, ...normalizedWords.map((w) => w.clean.length));
  let grid;
  let placements;

  // Start the grid again until every word has been placed
  for (let build = 0; build < 500; build++) {
    ({ grid, placements } = placeWords(normalizedWords, size, rand));
    if (placements.length === normalizedWords.length) break;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = ALPHABET[Math.floor(rand() * ALPHABET.length)];
      }
    }
  }

  return { size, grid, placements };
}
