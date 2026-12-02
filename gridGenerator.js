// Seeded PRNG (Mulberry32) so each puzzle #1-#60 always generates the exact same consistent grid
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

export function buildPuzzleGrid(puzzleId, words, size = 15) {
  const rand = createSeededRandom(puzzleId * 9973);
  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  const placements = [];

  // Normalize words (strip spaces, hyphens, apostrophes; keep uppercase letters)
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

  for (const wordObj of normalizedWords) {
    const word = wordObj.clean;
    if (word.length > size) continue;

    let placed = false;
    const shuffledDirs = [...DIRECTIONS].sort(() => rand() - 0.5);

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

  // Fill remaining cells with seeded random uppercase letters
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = ALPHABET[Math.floor(rand() * ALPHABET.length)];
      }
    }
  }

  return { size, grid, placements };
}