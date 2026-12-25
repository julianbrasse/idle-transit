# Idle Transit

An offline-first, **zero-dark-patterns** idle public transit tycoon built with React, TypeScript, and PixiJS v8 — inspired by *Mini Metro*, *Egg, Inc.*, *Idle Miner Tycoon*, *Idle Flight Manager*, *Cookie Clicker*, *Cities: Skylines*, and the open-source spirit of *Mindustry*.

**[Play Live on GitHub Pages](https://julianbrasse.github.io/idle_transit_game/)** | **[Map Studio](https://julianbrasse.github.io/idle_transit_game/map-builder.html)** | **[Download Android APK](https://github.com/julianbrasse/idle_transit_game/releases/latest)** | **[Wiki](https://github.com/julianbrasse/idle_transit_game/wiki)** | **[Discussions](https://github.com/julianbrasse/idle_transit_game/discussions)** | **[Issues](https://github.com/julianbrasse/idle_transit_game/issues)**

![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)
![Version](https://img.shields.io/badge/Release-v12.0.0-22D3EE.svg)

---

## Zero-Dark-Patterns Charter

- **100% offline-capable PWA & Android APK** — installs and runs locally with zero server dependency after initial load.
- **Zero ads** — no interstitials, banners, rewarded videos, or tracking SDKs.
- **Zero IAP / premium currencies** — one transparent operating currency per city plus earned Blueprints.
- **Zero artificial wait timers** — upgrades, repairs, and route changes apply immediately.
- **Zero offline punishment** — offline earnings use monotonic UTC timestamps (expandable from `2h` up to **Unlimited** via Research) and never charge upkeep, deduct fines, drop Happiness, or break down vehicles offline.

---

## Features (v12.0.0)

- **5 Built-In Persistent Cities + Standalone Map Studio:** *Vespera Bay* (Airport), *Aurelia Crossing* (Cruise Port), *Montclair Basin* (Euro-Rail), *Solara Peninsula* (Volcanic Reef), and landlocked ***Valenbrook Valley*** (Alpine Lake & Rail Corridor) — each with 7 districts (2 starter + 5 unlockable), 6 landmarks, terrain restrictions, and **animated gateway traffic reaching the map edge**. Build your own **Island**, **Landlocked**, or **Alpine Ski Resort** maps in the standalone **[Map Studio](./map-builder.html)** and share them as `.json`.
- **6 Transit Modes & 24 Rebalanced Real-World Models:** **Bus**, **Tram**, **Ferry**, **Cable Car**, **Metro**, and **Elevated Rail** — collapsible in Research, each with 4 grounded real-world vehicles and permanent `Mk I–VI` upgrades.
- **Dynamic Elevation, Shared Corridors & Priority Lanes:** Toggleable altitude contours (`showContours`); new/moved corridors scale with `distance × elevation climb × mode infra cost`, with **`-45%` shared-corridor discounts** and **Shared Priority Lanes** across overlapping Bus/Tram lines.
- **Mid-Game Depots, Service Schedules & Fair Upkeep:** Unlockable City Depots (`Lv 0–6`) boost fleet caps, auto-repair stalled units, and cut maintenance; pick **All-Day**, **Rush+**, or **Eco** schedules per line. Active upkeep is capped at `<= 35%` of revenue, never drops cash `< $0`, and is **`$0` offline**.
- **Unified Station Level & Compounding City Upgrades:** One **Station Level** (`Lv 0–8`: `+16` cap + automatic `+12%` transfer bonus on `2+` lines) plus compounding **Platforms** (`+25%` cap · `+8%` fares/lv), **Speed** (`×1.12` speed · `-5%` dwell/lv), and **Hub** (`+30%` clear · `+5%` transfer/lv).
- **Pause-Safe Planning & Smooth Fleet Flow:** Pan, zoom, and draft routes even while paused; fixed terminus turnaround and automatic equal headway spacing when buying multiple units.
- **Hold-to-Boost, Staff, Daily Contracts & Prestige:** Hold Boost (or `Space`), hire/promote 4 specialists, complete 4 Daily Contracts for a Daily Sweep Bonus, track 5-tier Achievements (`I–V`), and run **Whole-Company Prestige** for `+35%` global fares per cycle.
- **Dark & Light Themes + Local Alerts:** *Midnight Metro Control* (dark default) & *Swiss Transit Atlas* (light), `.json` save backup/restore, and opt-in Capacitor local notifications on Android.

---

## Controls

| Action | Mobile | Desktop |
| --- | --- | --- |
| Pan / Zoom | Drag / Pinch | Drag / Scroll / `WASD` or Arrows / `+` `-` / `0` recenter (works while paused) |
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
JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ANDROID_HOME=/opt/android-sdk ./android/gradlew -p android assembleDebug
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
