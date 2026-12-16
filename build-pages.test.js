import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, titleCase, slugify } from '../scripts/build-pages.js';
import { findPuzzleIndexById } from '../api.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = JSON.parse(readFileSync(path.join(root, 'db.json'), 'utf8'));
const content = JSON.parse(readFileSync(path.join(root, 'puzzle-content.json'), 'utf8'));
const site = buildSite(db, content);

const unescapeHtml = (s) =>
  s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const pageFor = (file) => site.files.get(file);
const htmlFiles = [...site.files.keys()].filter((f) => f.endsWith('.html'));

test('builds one page per puzzle, one per category, a hub page and a sitemap', () => {
  const puzzlePages = htmlFiles.filter((f) => /-in-[a-z-]+-word-search\/index\.html$/.test(f));
  assert.equal(puzzlePages.length, db.puzzles.length);
  assert.equal(db.puzzles.length, 60);
  assert.ok(site.files.has('puzzles/index.html'));
  for (const category of db.categories) {
    assert.ok(site.files.has(`puzzles/${slugify(category)}-word-search/index.html`), category);
  }
  assert.ok(site.files.has('sitemap.xml'));
  assert.equal(htmlFiles.length, 60 + db.categories.length + 1);
});

test('every page has a unique title and meta description, one h1, and a self-referencing canonical', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const file of htmlFiles) {
    const html = pageFor(file);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="(.*?)"/)[1];
    assert.ok(!titles.has(title), `duplicate title: ${title}`);
    assert.ok(!descriptions.has(description), `duplicate description: ${description}`);
    titles.add(title);
    descriptions.add(description);

    assert.ok(unescapeHtml(title).length <= 70, `title too long (${file})`);
    assert.ok(unescapeHtml(description).length <= 160, `description too long (${file})`);
    assert.equal((html.match(/<h1>/g) || []).length, 1, `h1 count (${file})`);

    const canonical = html.match(/rel="canonical" href="(.*?)"/)[1];
    const expected = `https://travelerwordsearch.com/${file.replace(/index\.html$/, '')}`;
    assert.equal(canonical, expected, file);
  }
});

test('every puzzle page has its own written intro and valid JSON-LD', () => {
  const intros = new Set();
  for (const puzzle of db.puzzles) {
    const intro = content.puzzles[String(puzzle.id)].intro;
    assert.ok(intro.split(/\s+/).length >= 25, `intro too short for puzzle ${puzzle.id}`);
    assert.ok(!intros.has(intro), `duplicate intro for puzzle ${puzzle.id}`);
    intros.add(intro);
  }
  for (const file of htmlFiles) {
    const ld = pageFor(file).match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1];
    const parsed = JSON.parse(ld);
    assert.equal(parsed['@context'], 'https://schema.org');
    assert.ok(parsed['@graph'].some((node) => node['@type'] === 'BreadcrumbList'), file);
  }
});

test('answer keys are correct: walking the printed grid spells every word', () => {
  const dirs = {
    'to the right': [0, 1],
    'to the left': [0, -1],
    down: [1, 0],
    up: [-1, 0],
    'down and to the right': [1, 1],
    'down and to the left': [1, -1],
    'up and to the right': [-1, 1],
    'up and to the left': [-1, -1]
  };

  for (const puzzle of db.puzzles) {
    const file = site.urlPaths.find((p) => p.endsWith(`/${slugify(puzzle.title)}-word-search/`));
    const html = pageFor(`${file.slice(1)}index.html`);

    const size = Number(html.match(/--n:(\d+)/)[1]);
    const gridHtml = html.match(/<div class="letter-grid"[^>]*>(.*?)<\/div>/)[1];
    const letters = [...gridHtml.matchAll(/<span>([A-Z])<\/span>/g)].map((m) => m[1]);
    assert.equal(letters.length, size * size, `grid size (${puzzle.id})`);
    const at = (r, c) => letters[r * size + c];

    const entries = [...html.matchAll(/<li><strong>(.*?)<\/strong>: starts at row (\d+), column (\d+) and runs ([^<]+)<\/li>/g)];
    assert.equal(entries.length, puzzle.words.length, `answer key length (${puzzle.id})`);

    for (const [, rawWord, row, col, direction] of entries) {
      const word = unescapeHtml(rawWord);
      assert.ok(puzzle.words.includes(word), `unknown word ${word}`);
      const expected = word
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Za-z]/g, '')
        .toUpperCase();
      const [dr, dc] = dirs[direction];
      let spelled = '';
      for (let i = 0; i < expected.length; i++) {
        spelled += at(Number(row) - 1 + dr * i, Number(col) - 1 + dc * i) ?? '?';
      }
      assert.equal(spelled, expected, `puzzle ${puzzle.id}: ${word}`);
    }
  }
});

test('every internal link points at a page, file or route that exists', () => {
  const known = new Set(['/', '/pages.css', '/preview.png']);
  for (const p of site.urlPaths) known.add(p);

  for (const file of htmlFiles) {
    for (const [, href] of pageFor(file).matchAll(/<a [^>]*href="(\/[^"]*)"/g)) {
      const target = href.split('?')[0];
      assert.ok(known.has(target), `${file} links to missing ${href}`);
    }
  }
  assert.ok(existsSync(path.join(root, 'pages.css')));
  assert.ok(existsSync(path.join(root, 'preview.png')));
});

test('puzzle pages link to each other: category siblings, region siblings, previous and next', () => {
  const html = pageFor('puzzles/cities-in-europe-word-search/index.html');
  assert.match(html, /href="\/puzzles\/cities-in-asia-word-search\/"/); // same category
  assert.match(html, /href="\/puzzles\/dishes-in-europe-word-search\/"/); // same region
  assert.match(html, /rel="prev" href="\/puzzles\/cities-in-south-america-word-search\/"/);
  assert.match(html, /rel="next" href="\/puzzles\/cities-in-asia-word-search\/"/);
  assert.match(html, /href="\/\?puzzle=9"/); // play button deep link
});

test('sitemap lists the home page, hub, categories and every puzzle exactly once', () => {
  const sitemap = site.files.get('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 1 + 1 + db.categories.length + db.puzzles.length);
  assert.equal(new Set(locs).size, locs.length);
  assert.ok(locs.includes('https://travelerwordsearch.com/'));
  for (const file of htmlFiles) {
    assert.ok(locs.includes(`https://travelerwordsearch.com/${file.replace(/index\.html$/, '')}`), file);
  }
});

test('the home page links to the hub and every category page', () => {
  const index = readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(index, /href="\/puzzles\/"/);
  for (const category of db.categories) {
    assert.ok(index.includes(`href="/puzzles/${slugify(category)}-word-search/"`), category);
  }
});

test('the committed pages match the generator (run "npm run build" if this fails)', () => {
  for (const [relative, expected] of site.files) {
    const target = path.join(root, relative);
    assert.ok(existsSync(target), `${relative} has not been generated`);
    assert.equal(readFileSync(target, 'utf8'), expected, `${relative} is out of date`);
  }
});

test('building fails loudly when a puzzle has no intro', () => {
  const broken = structuredClone(content);
  delete broken.puzzles['7'];
  assert.throws(() => buildSite(db, broken), /Puzzle 7: missing or too short intro/);
});

test('titleCase and slugify handle the odd names in the puzzle list', () => {
  assert.equal(titleCase('RIO DE JANEIRO'), 'Rio de Janeiro');
  assert.equal(titleCase('CN TOWER'), 'CN Tower');
  assert.equal(titleCase('WASHINGTON DC'), 'Washington DC');
  assert.equal(titleCase("ANSE SOURCE D'ARGENT"), "Anse Source d'Argent");
  assert.equal(titleCase("ST PETER'S BASILICA"), "St Peter's Basilica");
  assert.equal(titleCase('SAN VITO LO CAPO'), 'San Vito lo Capo');
  assert.equal(titleCase('COUNTRIES IN NORTH AMERICA'), 'Countries in North America');
  assert.equal(slugify('Countries in North America'), 'countries-in-north-america');
});

test('findPuzzleIndexById supports the /?puzzle=ID deep links', () => {
  const puzzles = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.equal(findPuzzleIndexById(puzzles, '2'), 1);
  assert.equal(findPuzzleIndexById(puzzles, '99'), -1);
  assert.equal(findPuzzleIndexById(puzzles, null), -1);
  assert.equal(findPuzzleIndexById(puzzles, 'abc'), -1);
});
