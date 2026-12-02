# Wanderlust Word Search — Interactive 3D Book Edition

An interactive front-end web application transforming Nicholas Charles's *Wanderlust Word Search* into a tactile 3D book experience[cite: 1].

## Features
- **3D Interactive Book Format:** Smooth CSS 3D perspective page-turning animations triggered either by tapping/clicking the left or right book pages or using the `PREVIOUS` / `NEXT` pills and arrow keys.
- **60 Global Puzzles Across 10 Categories:** Filter instantaneously using category pills (`All`, `Countries`, `Cities`, `Landmarks`, `Dishes`, `Wildlife`, `Festivals`, `Languages`, `Beaches`, `Mountains`, `Lakes`)[cite: 2, 5, 11, 17, 23, 29, 35, 41, 47, 53, 59].
- **Desktop & Mobile Touch Drag Highlighting:** Uses unified Pointer Events (`pointerdown`, `pointermove`, `pointerup`) with `touch-action: none` so desktop users can drag with a mouse/trackpad and mobile users can drag smoothly with a finger across horizontal, vertical, and diagonal paths[cite: 3].
- **7 Custom Highlighter Pills:**
  - Amber / Warm Gold (`#EAB308`)
  - Teal / Aqua (`#14B8A6`)
  - Sky / Electric Blue (`#0EA5E9`)
  - Coral / Warm Orange (`#F97316`)
  - Magenta / Hot Pink (`#EC4899`)
  - Purple / Lavender (`#8B5CF6`)
  - Lime / Chartreuse (`#84CC16`)
- **3 Interface Modes & 4 Paper Backgrounds:** Switch between `Light`, `Dark`, and `Sepia` UI modes alongside `Shore Sand` (`#e8e1d5`), `Mulberry Dusk` (`#291c27`), `Morning Mist` (`#dce3db`), and `Evening Blue` (`#1e2736`) book pages with automatic text contrast adaptation.
- **Auto-Saved Passport Progress:** Found words and their chosen highlighter colors persist in `localStorage`.

## Running Locally
Because `api.js` fetches `db.json` via ES Modules, serve the folder over HTTP:

```bash
npx serve .