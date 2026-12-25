# Idle Transit

An offline-first, **zero-dark-patterns** idle public transit tycoon built with React, TypeScript, and PixiJS v8 — inspired by *Mini Metro*, *Egg, Inc.*, *Idle Miner Tycoon*, *Idle Flight Manager*, *Cookie Clicker*, *Cities: Skylines*, and the open-source spirit of *Mindustry*.

**[Play Live on GitHub Pages](https://julianbrasse.github.io/idle_transit_game/)** | **[Map Studio](https://julianbrasse.github.io/idle_transit_game/map-builder.html)** | **[Download Android APK](https://github.com/julianbrasse/idle_transit_game/releases/latest)** | **[Wiki](https://github.com/julianbrasse/idle_transit_game/wiki)** | **[Discussions](https://github.com/julianbrasse/idle_transit_game/discussions)** | **[Issues](https://github.com/julianbrasse/idle_transit_game/issues)**

![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)
![Version](https://img.shields.io/badge/Pre--release-v0.8.0-22D3EE.svg)

---

## Zero-Dark-Patterns Charter

- **100% offline-capable PWA & Android APK** — installs and runs locally with zero server dependency after initial load.
- **Zero ads** — no interstitials, banners, rewarded videos, or tracking SDKs.
- **Zero IAP / premium currencies** — one transparent operating currency per city plus earned Blueprints.
- **Zero artificial wait timers & zero cash upkeep taxes** — upgrades, repairs, and route changes apply immediately with `$0` passive maintenance drain.
- **Zero offline punishment** — offline earnings use monotonic UTC timestamps (expandable from `2h` up to **Unlimited** via Research) and never charge fines, drop Happiness, or break down vehicles offline.

---

## Features (v0.8.0 Pre-release)

- **5 Built-In Infinite-Edge Cities + Standalone Map Studio:** *Vespera Bay* (Airport), *Aurelia Crossing* (Cruise Port), *Montclair Basin* (Euro-Rail), *Solara Peninsula* (Volcanic Reef), and rebuilt `4400×3200` landlocked ***Valenbrook Valley*** (2 winding rivers, central glacial lake, connected bridges & Euro-Rail corridor) — each with 7 non-overlapping districts unlocked via **adjacency charters** (dashed perimeter borders), 6 landmarks (no artificial circles), extended edge-to-edge highways, and **reworked International Hubs with multi-phase animations**. Build or **clone all 5 built-in cities** as templates in the standalone **[Map Studio](./map-builder.html)**.
- **6 Transit Modes & 24 Real-World Models:** **Bus**, **Tram**, **Ferry**, **Cable Car**, **Metro**, and **Elevated Rail** — flat vehicle pricing, collapsible Research, streamlined **2-row Line cards** + **3-tab (`Fleet | Schedule | Route`)** Line Details with permanent upgrades consolidated in **Research**.
- **Per-Mode Depots, Maintenance & Scheduling:** Build, move (`$75`), rename, and upgrade **per-mode Depots** (`Lv 1–5`, incl. *Marine Drydock* on coasts/lakes/rivers) directly inside the unified **Build** editor. Depots unlock mode scheduling, Auto-Recall thresholds, soft bay capacity (`1.5×` wear over bays), vehicle Condition recovery, line `trackCondition` wear + `Service Track`, Lv 3+ track auto-maintenance, and **Night Fare Surcharges** (`0%–+75%`).
- **Lean Backups, Auto-Backup & Optional Cloud Sync:** Native Android file export/share (`@capacitor/filesystem` + `@capacitor/share`), Web File System Access API picker, compact **lean JSON backups**, rolling **Auto-Backup snapshots** (`Off | Daily | Weekly | Monthly`), and optional zero-server **GitHub Gist Cloud Sync**.
- **Reliable In-Place Android Updates:** Versioned dynamically from `package.json` (`0.8.0` / `versionCode 800`) and signed deterministically with `android/community-debug.keystore` so future APK updates install seamlessly in place.
- **Rivers, River Ferries & Seamless Water Merging:** Place ferry docks along **ocean coasts, lake shores, AND riverbanks** (live shoreline snapping); ferries automatically navigate along winding rivers and seamlessly across river mouths into lakes with zero shoreline seams.
- **Hold-to-Boost, 5 Specialists, Daily Contracts & Prestige:** Hold Boost (or `Space`), hire/promote **5 specialists** (including **Henrik Lind, Depot Chief**), complete 4 Daily Contracts for a Daily Sweep Bonus, track 5-tier Achievements (`I–V`), and run **Whole-Company Prestige** for `+35%` global fares per cycle.
- **Dark & Light Themes + Local Alerts:** *Midnight Metro Control* (dark default) & *Swiss Transit Atlas* (light), standardized spacing/type tokens + `<Stack>`/`<Cluster>` primitives, and opt-in Capacitor local notifications on Android.

---

## Controls

| Action | Mobile | Desktop |
| --- | --- | --- |
| Pan / Zoom | Drag / Pinch | Drag / Scroll / `WASD` or Arrows / `+` `-` (works while paused) |
| Hold to Boost | Press & hold **Hold to Boost** bar | Hold **`Space`** |
| Pause / Resume | Tap Pause in header | `P` |
| Plan & Build Editor | Tap **Build** | `E` |
| Field Manual | Tap `?` in header | `?` |
| Close / Cancel | Tap X / Cancel | `Esc` |

---

## Local Development

```bash
npm install
npm run dev       # Start Vite dev server (game + /map-builder.html)
npm run typecheck # Run TypeScript check
npm test          # Run Vitest simulation suite
npm run build     # Build multi-page bundle into dist/
```

### Android APK
```bash
npm run android:sync
cd android && ./gradlew assembleDebug
```

### Tech Stack
- **UI:** React 19, TypeScript 5.7, unified reusable component kit (`src/ui/kit/`), Lucide icons
- **Map & Rendering:** PixiJS v8 (WebGL2) with zero-`arc()` vector cartography & living commuter agents
- **Map Studio:** Standalone multi-page editor (`map-builder.html`) sharing design tokens & UI kit
- **Mobile & Testing:** Capacitor 7 Android, Vite 6, Vitest 3, PWA Service Worker (`public/sw.js`)

---

## Documentation & Community

- **[Wiki](https://github.com/julianbrasse/idle_transit_game/wiki)** — Deep dives on economy math, all 24 vehicles, all 5 cities, and Map Studio modding.
- **[DESIGN.md](./DESIGN.md)** & **[STYLEGUIDE.md](./STYLEGUIDE.md)** — Architecture and visual design system specs.
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — Submit bug reports, balance tweaks, PRs, or share custom `.idletransit-map.json` creations!
- **Community Sharing:** Export maps from **Map Studio** and share them in [GitHub Discussions](https://github.com/julianbrasse/idle_transit_game/discussions) or via the Custom Map issue template.

---

## License

Licensed under the **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** — inspired by *Mindustry*. You are free to use, study, share, and modify this project under the terms of GPL-3.0, keeping derivative works open source.
