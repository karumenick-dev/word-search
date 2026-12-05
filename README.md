# Traveler Word Search — Interactive 3D Book Edition

An interactive web app that presents geography word search puzzles as a 3D book, based on Nicholas Charles's *Wanderlust Word Search*. Built with plain HTML, CSS, and JavaScript (ES modules), with no build step.

## Features

- **60 puzzles in 10 categories:** Countries, Cities, Landmarks, Dishes, Wildlife, Festivals, Languages, Beaches, Mountains and Lakes, with category pills to filter them (or show `All`).
- **3D page turning:** Use the `PREVIOUS` / `NEXT` pills, the left and right arrow keys, or tap the left page (back) or the margins of the right page (forward).
- **Drag to highlight:** Works with a mouse, trackpad, or finger. Words can run horizontally, vertically, or diagonally, in either direction, on a grid of at least 15 × 15 that grows to fit long words. Every puzzle has 12 words.
- **Hints:** `😉 HINT` marks one letter of a word you haven't found and names the word.
- **Reshuffles:** Rearrange each puzzle's grid up to 10 times, and step back and forth between versions. Each version keeps its own found words.
- **Progress tracking:** A progress bar and word list show what you've found.
- **7 highlighter colours:** Amber, Teal, Sky, Coral, Magenta, Purple and Lime.
- **3 interface modes:** Light, Dark and Sepia.
- **4 page backgrounds:** Shore Sand, Mulberry Dusk, Morning Mist and Evening Blue, with text colour that adjusts to suit.
- **Responsive layout:** The book pages stack vertically on screens 860px wide or narrower.

## Saved Progress

Found words, their highlight colours, and your reshuffles are saved in the browser's `localStorage`. They stay on that browser and device. Your mode, background, highlighter, and current page reset when the page reloads.

## Running Locally

The app loads ES modules and fetches `db.json`, so it must be served over HTTP. Opening `index.html` directly from disk won't work.

With [Node.js](https://nodejs.org/) installed, run this in the project folder:

```bash
npm start
```

This runs `npx serve .`. Open the address it prints. The VS Code Live Server extension works too.

## Project Structure

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and controls |
| `style.css` | Themes, book design, animations, and responsive layout |
| `main.js` | App state: navigation, word matching, hints and reshuffles |
| `ui.js` | Rendering and user interaction |
| `api.js` | Loads puzzle data and saves progress |
| `gridGenerator.js` | Builds each letter grid from a seed |
| `db.json` | Puzzle titles, categories and word lists |

## License

Copyright (c) 2026 karumenick-dev. All rights reserved. This is not open-source software: you may not copy, modify, or reuse the code without written permission. See [LICENSE](LICENSE).
