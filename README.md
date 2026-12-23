# Idle Transit

An offline-first, **zero-dark-patterns** idle public transit tycoon built with React, TypeScript, and PixiJS v8 — inspired by *Mini Metro*, *Egg, Inc.*, *Idle Miner Tycoon*, *Idle Flight Manager*, *Cookie Clicker*, *Cities: Skylines*, and the open-source spirit of *Mindustry*.

**[Play Live on GitHub Pages](https://julianbrasse.github.io/idle_transit_game/)** | **[Wiki](https://github.com/julianbrasse/idle_transit_game/wiki)** | **[Discussions](https://github.com/julianbrasse/idle_transit_game/discussions)** | **[Report a Bug / Suggest a Feature](https://github.com/julianbrasse/idle_transit_game/issues)**

![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)

---

## Zero-Dark-Patterns Charter

- **100% offline-capable PWA** — installs and runs locally with zero server dependency after initial load.
- **Zero ads** — no interstitials, banners, rewarded videos, or tracking SDKs.
- **Zero IAP / premium currencies** — one transparent operating currency per city plus earned Blueprints.
- **Zero artificial wait timers** — upgrades, repairs, and route changes apply immediately.
- **Zero offline punishment** — offline earnings use UTC timestamps (`Date.now()`, capped at 12h) and never deduct fines, drop Happiness, or break down vehicles.

---

## Features

- **3 Persistent Island Cities:** *Vespera Bay* (coastal estuary & Airport), *Aurelia Crossing* (canal lagoon & Cruise Port), and *Montclair Basin* (glacial horseshoe lake & Euro-Rail terminal), each with 12 unlockable districts, 6 landmarks, and 4 architectural bridge styles.
- **6 Transit Modes & 24 Real-World Models:** **Bus**, **Tram**, **Ferry**, **Cable Car**, **Metro**, and **Elevated Rail** — each with 4 grounded real-world vehicles (2 starter, 2 unlocked via R&D) and permanent `Mk I–VI` upgrades.
- **3-Stage Bottleneck Balancing:** Balance **Concourses** ↔ **Fleet Haulage** ↔ **Hub Clearing** with real passenger alighting, boarding, and escrowed Hub fare accounting.
- **Per-Mode Ticket Pricing & Traffic:** Cities: Skylines-style fare steppers with demand elasticity, dynamic rush-hour traffic affecting surface Bus/Tram lines, and **Priority Lanes** (Lv 1–2 immediate, Lv 3–4 via R&D).
- **Hold-to-Boost:** Hold the Boost bar (or `Space` on desktop) to ramp up speed, Hub clearing, and fare yield.
- **Crew Managers & International Gateways:** Hire and promote 4 specialists (Lv 1–5) for passive + active boosts; commission International Gateways to unlock cross-city switching, population/tourism growth, and cash transfers.
- **City Status, Fares & Gazette:** Full Happiness breakdown, actual (15s) vs. projected `$/s`, unlockable District Charters, and a lively tappable Transit Gazette with random news and R&D hints.
- **Dark & Light Themes:** *Midnight Metro Control* (default dark) and *Swiss Transit Atlas* (light), plus local `.json` backup export/import.

---

## Controls

| Action | Mobile | Desktop |
| --- | --- | --- |
| Pan / Zoom | Drag / Pinch | Drag / Scroll / `WASD` or Arrows / `+` `-` / `0` recenter |
| Hold to Boost | Press & hold **Hold to Boost** bar | Hold **`Space`** |
| Create Station / Line | Tap **Create** | `C` or `P` |
| Lines & Fleet | Tap **Lines** | `L` |
| R&D Tree | Tap **R&D** or BP pill | `R` |
| Fares & Finance | Tap Treasury or Happiness dial | `F` |
| Crew Managers | Tap **Crew** | `M` |
| Crowd Heatmap | Tap Flame icon | `H` |
| Close / Cancel | Tap X / Cancel | `Esc` |

---

## Local Development

```bash
npm install
npm run dev       # Start Vite dev server
npm run typecheck # Run TypeScript check
npm test          # Run Vitest simulation suite
npm run build     # Build production bundle into dist/
```

### Tech Stack
- **UI:** React 19, TypeScript 5.7, custom reusable component kit (`src/ui/kit/`), Lucide icons
- **Map & Rendering:** PixiJS v8 (WebGL2) with custom vector cartography
- **Build & Test:** Vite 6, Vitest 3, PWA Service Worker (`public/sw.js`)

---

## Documentation & Community

- **[Wiki](https://github.com/julianbrasse/idle_transit_game/wiki)** — Deep dives on economy math, all 24 vehicles, cities, and custom map modding.
- **[DESIGN.md](./DESIGN.md)** & **[STYLEGUIDE.md](./STYLEGUIDE.md)** — Architecture and visual design system specs.
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — How to contribute code, balance changes, bug reports, or custom maps.
- **Planned Roadmap:** v9 visual/simulation overhaul (curved spline roads & coastlines, rebuilt Aurelia Crossing & waterfront Cruise Port, crisp high-DPI zoom fonts, living resident/tourist agents, unified draft Station & Line editor, Pause button & cleaner TopBar), followed by a **Custom Map Editor & JSON Map Sharing**.

---

## License

Licensed under the **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** — inspired by *Mindustry*. You are free to use, study, share, and modify this project under the terms of GPL-3.0, keeping derivative works open source.
