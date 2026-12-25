# Idle Transit — Style Guide (`Midnight Metro Control`)

## 1. Design Direction

**Midnight Metro Control** combines a **nocturnal living city operations table** with crisp Swiss transit signage. It deliberately rejects default Material You / M3 app chrome, emojis, pastel bento boxes, purple-on-dark typography, and headline biscuit pills.

Every visual element serves immediate gameplay readability:
- Water stays deep, calm, and receding so land, bridges, and corridors pop instantaneously.
- Illuminated districts communicate demand density organically through city-block warmth and height.
- Round stations use unambiguous concentric color telemetry (Cyan -> Amber -> Coral -> Crimson Crisis).
- Controls look like brushed dark-slate dispatch hardware with razor-sharp `1px` steel highlights and tabular numeric counters.

---

## 2. Color Tokens

### 2.1 Dark Theme (Default — v1)

| Token | Hex | Usage |
| --- | --- | --- |
| `--bg-ocean` | `#070E18` | Primary water & viewport canvas floor |
| `--bg-ocean-shallow` | `#0C1A2B` | Coastal shelf & estuary bathymetry |
| `--map-land` | `#121D2D` | Base landmass polygon fill |
| `--map-land-elev` | `#18263A` | Elevated district terrain & hillside pads |
| `--map-park` | `#122A25` | Park greenbelts & botanic commons |
| `--map-road` | `#1D2D44` | Secondary local street grid |
| `--map-arterial` | `#273D5B` | Primary avenues & magnetic snap targets |
| `--map-bridge` | `#364F72` | Physical bridge decks & pylon highlights |
| `--surface-console` | `#0B131F` | Bottom command console & modal base |
| `--surface-card` | `#111C2D` | Bottleneck upgrade cards & row surfaces |
| `--surface-card-hi` | `#17253B` | Active/pressed card & header bar fill |
| `--border-steel` | `#24364F` | Primary `1px` specular hardware edge |
| `--border-steel-hi` | `#355075` | Hover/focused edge & modal divider |
| `--text-primary` | `#E6EEF7` | Primary labels & key numerals |
| `--text-secondary` | `#8EA4C0` | Supporting telemetry & descriptions |
| `--text-muted` | `#5F7592` | Captions, inactive tags, units |

### 2.2 Signal Pigments

| Token | Hex | Usage |
| --- | --- | --- |
| `--signal-cyan` | `#22D3EE` | Line B1 (Bus), Nominal station state, Surge wave |
| `--signal-amber` | `#F59E0B` | Line T1/T2 (Tram), Congested warning (`75–94%`), Bottleneck focus |
| `--signal-emerald` | `#10B981` | Positive cash flow, healthy Civic Morale, valid upgrade confirm |
| `--signal-sky` | `#38BDF8` | Hub clearing telemetry & informational badges |
| `--signal-coral` | `#FB7185` | Critical grace window (`95–100%`, `<12s`) |
| `--signal-crimson` | `#EF4444` | Active Ruthless Crisis, delay fines, overdraft debt, breakdown beacon |
| `--signal-gold` | `#FBBF24` | Golden Drone bonus & Achievement trophies |

*(No purple/violet fonts on dark surfaces.)*

### 2.3 Planned Light Theme Token Mapping (Milestone 2 Toggle)

| Token | Planned Light Hex | Notes |
| --- | --- | --- |
| `--bg-ocean` | `#D7E3EE` | Architectural blueprint water |
| `--map-land` | `#EEF2F6` | Warm alabaster paper terrain |
| `--map-park` | `#CFE3D8` | Muted botanical green |
| `--surface-console` | `#F6F8FB` | Frosted drafting console |
| `--surface-card` | `#FFFFFF` | Crisp flat sheet with `#C8D5E3` border |
| `--text-primary` | `#101B29` | High-contrast ink |

---

## 3. Typography

- **Zero external font CDN dependency** (100% offline guaranteed).
- **UI Headings & Labels:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` — clean neo-grotesk with tight tracking (`-0.015em`) on titles and crisp uppercase micro-tracking (`0.08em`) on panel labels.
- **Numeric Telemetry:** `'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace` with `font-variant-numeric: tabular-nums` enforced on **every** live counter (cash, `$/s`, `riders/min`, station fill, cooldown timers) so digits never jitter horizontally.
- **Minimum font size:** `12px` across all UI components and map labels.

---

## 4. Layout System

### 4.1 Mobile Portrait (Primary Target — `390x844`)
- **Top Bar (~48px):** City switcher pill, Cash / Net `$/s` (plus crimson fine readout if active), Local Civic Morale mini-gauge, Mute, Menu/Company icon.
- **Gazette Ticker Strip (~28px):** Single-line tappable news bar opening the full dark editorial modal.
- **Interactive Living World (~55–60%):** Full-bleed PixiJS v8 canvas with subtle floating zoom/recenter cluster & station inspector toast.
- **Command Console (~40%):**
  1. Three side-by-side bottleneck cards (`Concourses` | `Fleet` | `Hub`) with live `riders/min`, automatic `BOTTLENECK` badge, and 1-tap upgrade button.
  2. Full-width tactile **Hold to Boost** bar.
  3. Six-button compact action dock (`Place`, `Lines`, `R&D`, `Goals`, `Crew`, `Cities`) — keeping 11px labels on a crisp single row at `390px`.
  4. Top bar includes clickable **BP** Research pill (`#top-bp-btn`) and compact `Population / Tourism` metrics inside Company HQ, Cities, and Gateway Station Inspector.
  5. **International Gateways** render with golden double rings, cardinal diamonds, and `INTL LOCKED` / `INTL L1–L5` tags over custom Airport, Cruise Port, or Euro-Rail vector footprints.
  6. **Collapsible Lines Modal** uses mode filter chips, compact accordion cards, 4 line upgrades (`Signals`, `Cabin`, `Board`, `Depot`), and 1-tap `Map ↔ Details` switching.

### 4.2 Auto-Expand Placement Mode
When placing a station, the bottom Command Console gracefully compresses into a compact confirmation/cancel tray (`~15%`), expanding the live map to **`~85%`** for effortless magnetic street snapping and catchment inspection.

### 4.3 Desktop / Tablet Landscape (`>= 900px`)
- Two-column command deck: interactive living world fills **`~68–72%`** left viewport; docked Midnight Metro Control console occupies a sleek **`360px`** right rail with identical components.

---

## 5. Custom Iconography & App Icon

- **Zero emojis anywhere** in UI chrome, Gazette, notifications, or code strings.
- All UI icons are crisp `24x24` technical vector SVGs (`stroke-width: 1.75`, `stroke-linecap: round`, `stroke-linejoin: round`, `fill="none"`) inheriting `currentColor`.
- **Route Badges:** Swiss rounded-square badges (`B1`, `T1`, `T2`) pairing high-contrast dark ink on solid signal fills (`#22D3EE` / `#F59E0B`).
- **App Icon (`public/icon.svg`, `192px`, `512px`):** Midnight slate rounded tile depicting a glowing cyan & amber transit interchange crossing a subtle river estuary with concentric central hub rings.

---

## 6. Map Visual Language (PixiJS v8 WebGL2)

1. **Bathymetric Water:** Deep `#070E18` ocean transitioning into `#0C1A2B` coastal contours, delicate shoreline rim highlight, and soft animated water shimmer.
2. **District Architecture:** Deterministic lit city-block footprints denser in urban cores, softer in suburbs, accented with micro warm-white/pale-cyan window flecks.
3. **Physical Bridges:** Distinct decked spans with steel side rails and warm beacon pylons marking every water crossing.
4. **Transit Corridors:** Soft additive outer glow pass + crisp solid corridor core (+ subtle cross-tie sleepers on Tram lines).
5. **Round Stations:** Concentric fill arc (`0–100%`), crisp dark inner plate, live rider count (`14/40`), subtle orbiting commuter dots, and radial light spill onto city blocks during active Crisis.
6. **Vehicles:** Distinct miniature top-down silhouettes (articulated/express/micro Bus vs. twin-car Tram) with forward headlight cones, smooth spline-tangent rotation, and flashing hazard beacon if broken down.

---

## 7. Audio Specification (Sparse & Event-Only)

- **Strictly zero** continuous hums, engine loops, ambient beds, or tick-spam.
- Pure Web Audio API oscillator/envelope cues fired only on discrete events:
  - `placeStation`: muted mechanical clack + subtle ascending cyan two-note chime
  - `upgrade`: crisp short hardware click-thock
  - `surgeStart`: soft filtered swell accent (silent while holding)
  - `droneCollect`: crisp harmonic ping (warmer double-chime for Golden Drone)
  - `crisisAlert`: restrained two-pulse warning tone, **rate-limited to >= 20s**
  - `openModal` / `switchCity`: minimal light UI click
- Instant 1-tap Mute toggle persisted locally.

---

## 8. v2 Tactile Game UI & Theme Sync

- **Icon Library:** Standardize UI chrome icons on **`lucide-react`** crisp stroke vector icons (`strokeWidth={2}`), paired with custom geometric company emblem SVGs and `public/icon.svg`. Zero emojis.
- **Tactile 3D Pressable Controls:** Upgrade buttons, Deploy `+1`, Surge bar, and primary modal CTAs use sculpted top specular edges, `3–4px` solid bottom depth bevels, and `translateY(2px)` active press feedback so the console feels like physical arcade/dispatch hardware rather than a flat SaaS dashboard.
- **Live Light Theme (`[data-theme="light"]` — *Swiss Transit Atlas*):** Crisp alabaster terrain (`#ECF0F4`), calm steel-blue waterways (`#BDD4E7`), botanical parks (`#C7E0D0`), high-contrast slate streets (`#9FB3C8`), crisp light-paper console (`#F2F5F9`), and dark navy ink (`#0F1D2E`), synced live into PixiJS via `WorldStage.setTheme(...)`.

---

## 9. v3 Branding, Parallel Corridors & Mobile WebGL Hygiene

- **App Icon & Authority Crests:** Minimalist tram-hub icon (`public/icon-512.png`, `public/icon-192.png`, `public/icon.svg`) paired with `lucide-react` authority crests (`Compass`, `TramFront`, `Anchor`, `Crown`, `Flame`, `Navigation`). Tram mode uses `TramFront`.
- **Parallel Line Rendering:** Shared road/bridge edges offset each line by `11px` perpendicular lanes so corridors remain individually readable instead of stacking.
- **Interchange Dots & Label Legibility:** Multi-line stations render crisp color-coded interchange dots on the top-left rim; district labels fade near stations (`< 105px`); floating `+$` popups spawn at `y - 52`; top-bar Morale dial is widened to `40x40` so `100` sits cleanly inside the ring.
- **Android WebGL Arc Rule:** Never use PixiJS v8 `Graphics.arc()` in `WorldStage`; always use `drawArcPolyline` (`beginPath` + `moveTo`/`lineTo`) to avoid stray lines to `(0, 0)` on mobile GPU drivers.

---

## 10. v4 Visual Language, Mini-Map & Onboarding

- **Rounded-Corner Parallel Lines & New Mode Silhouettes:** `roundPolylineCorners` fillets every parallel lane bend smoothly. Cable Cars render twin aerial steel cables, pylons, and hanging cabins; Commuter Rail draws emerald dual rails with ballast ties and 3-car consists; High-Speed Rail renders an electric-sky speed stripe and tapered bullet express.
- **Live Feedback & Wayfinding:** Place Mode displays radial district demand heatmap halos and line selector chips; boarding stations emit micro commuter particles into arriving vehicles; subtle ambient Rush/Night tinting stays `<= 0.08` alpha to keep map readability sharp.
- **HUD Additions:** Toggleable interactive SVG overview **Mini-Map** with viewport rectangle and click-to-pan; camera-jump crisis and breakdown alert actions; compact Rush Hour clock pill in the TopBar; interactive Civic Event cards in Gazette; SVG sparkline in HQ Analytics; skippable 3-step onboarding hint pill.

---

## 11. v5 Elevated Maglev, Playable Frame & Live Crowd Heatmap

- **Elevated Maglev (`X1`):** Casts a soft viaduct drop shadow, concrete circular piers, twin glowing `#E879F9` levitation rails, and a tapered floating aero-nose fuselage gliding cleanly over streets and water.
- **Playable Border Vignette:** Outside `playBounds`, a restrained shaded vignette and crisp dashed cyan border communicate buildable limits without cutting the scenic backdrop into a rectangle.
- **Live Crowd & Demand Heatmap:** Toggleable `#heatmap-toggle-btn` renders vivid teal/amber/coral radial glows weighted by both uncovered districts and live station queue fill.
- **Orphan & Crew Visibility:** Unserved non-hub stations show a pulsing amber `NO LINE` tag above their rim; assigned/active Crew Managers appear as sleek clickable HUD pills beside route badges.

---

## 12. v6 Per-City Biome Palettes & Living Cartography

- **Vespera Bay:** Oceanic midnight slate & cyan harbor beacons (dark) / crisp coastal blueprint atlas (light).
- **Aurelia Crossing:** Venetian indigo-teal canals, warm sandstone-espresso land, terracotta roofs, & amber circular historic piazzas (dark) / sunlit Italian parchment atlas with aquamarine canals (light).
- **Montclair Basin:** Deep sapphire glacial lake, slate-granite alpine slopes, snowline contour rims, & multi-tier conifer pine clusters (dark) / classic Swiss Federal topo map with pale ice-blue ridges (light).
- **Hub Compass Crown & Crew Auras:** Central Hubs wear 4 cardinal compass crown ticks for instant orientation; corridors with assigned or active Crew Managers shimmer softly with an emerald transit aura.

---

## 13. v8 Reusable UI Kit, Compact Console & Unified 12-Color Palette

- **v9 Uniform Chrome & Unified Editor:** TopBar removes Theme/Mute (moved with the 12-color Livery picker into Company HQ Settings) and adds **Pause / Resume** (`P`). All adjacent TopBar controls enforce identical heights (`36px` desktop, `32px` mobile). The mobile console hugs its content (`min-height: 0`), desktop adds a compact clickable **City Pulse** bar (Pop, Tourism %, Traffic %, Fare Mult), Boost fill animates smoothly (`110ms linear`, `60ms` HUD sync), and **`NetworkEditorTray`** unifies station placement, station dragging, line creation, and route editing into one live-running draft tray with free 10-character alphanumeric line codes.

- **Reusable UI Kit (`src/ui/kit/index.tsx` & `src/styles/kit.css`):** Standardized `Button` (4 strict variants: `primary | accent | surface | danger`), `IconButton`, `Modal`, `Card`, `Badge`, `SegmentedTabs`, `ColorSwatchPicker`, and `StatBar`.
- **Unified 12-Color Palette (`TRANSIT_COLORS`):** One shared 12-color swatch set across Company Founding, Company Livery, Line Creation, and Lines Modal; `Randomize` rolls Name + Emblem + Color together.
- **Streamlined TopBar:** Removed the city name pill to eliminate clutter. Treasury pill (`#top-stats-btn`) opens `CityStatsModal` (`Fares & Finance` tab), and the Happiness dial (`#top-morale-btn`) pairs a dynamic `Smile`/`Meh`/`Frown` face icon with the numeric score to open `City & Happiness`.
- **Slim 1-Row City Upgrades Bar (`3A`):** Replaced tall stacked bottleneck cards on mobile with a compact single-row 3-stage strip (`Concourse` | `Fleet` | `Hub`), freeing ~100px of vertical map space.
- **Desktop Keyboard Controls:** Hold `Space` for Boost (showing a subtle `Space` keycap badge on `>= 960px`), `C`/`P` Create, `L` Lines, `R` R&D, `F` Fares & Stats, `M` Crew, `H` Heatmap, `WASD`/Arrows pan, `+/-` zoom, `0` recenter, `Esc` cancel/close.

---

## 14. v10 Anti-AI-Slop Polish, Typography Floor & Unified Preview

- **Zero Thick Colored `border-left` Callouts:** Stripped decorative `border-left` accents and gradient wash fills from `.stage-card.is-bottleneck`, `.stage-mini.is-bottleneck`, `.gazette-lead`, `ResearchModal`, and `LinesModal` cards in favor of clean 1px hairlines, subtle border tinting, and semantic badges.
- **Strict 5-Step Typography Scale (`>= 11px` Floor):** Standardized UI chrome onto `--fs-xs: 11px`, `--fs-sm: 12px`, `--fs-md: 13px`, `--fs-lg: 15px`, and `--fs-xl: 18px` with zero sub-11px fonts across `src/styles/`.
- **Uniform Rounded-Rect Happiness Pill:** Replaced the circular SVG dial with `.topbar-happiness-pill`, matching adjacent TopBar controls in height (`36px` desktop, `32px` mobile) and featuring a crisp 3px bottom status bar.
- **Shared `<UpgradeRow>` Component & Mobile Touch Targets:** Standardized `LinesModal` and upgrade lists onto `<UpgradeRow>` (`Current → Next` explicit delta display). Increased mobile `.stage-mini-btn` height to `40px` at `13px` font for comfortable thumb tapping.
- **Unified `CityMapPreview` Component:** Single data-driven SVG preview (`src/ui/CityMapPreview.tsx`) rendering real `CityDef` island coastlines, parks, roads, bridges, landmarks, and Gateway across `FoundingScreen`, `CitiesModal`, and live `MiniMap`.
- **Softer Map Atmosphere:** Reduced building shadow offsets/alpha, converted `elevationContours` to soft fill-only shelves without harsh `2px` strokes, and softened locked district veils (no heavy rectangular amber borders).

---

## 15. v0.8.0 UI/UX Methodology, Layout Primitives & Streamlined Line Cards

- **Spacing & Typography Token Scale (`src/styles/tokens.css`):** Standardized spacing onto `--sp-1` (`4px`) through `--sp-6` (`24px`) and semantic type scale `--text-xs` (`11px`) through `--text-xl` (`18px`).
- **Layout Primitives (`src/ui/kit/index.tsx` & `src/styles/kit.css`):** Added `<Stack>` (vertical rhythm) and `<Cluster>` (horizontal wrapping rhythm) with gap utilities (`.it-gap-*`) to eliminate ad-hoc inline spacing.
- **Streamlined 2-Row Collapsed Cards & 3-Tab Detail Pattern:** Collapsed Line cards render strictly **2 crisp rows + slim load bar** (eliminating mobile 4-line wrapping). Expanded `LineDetailsPanel` separates concerns into **3 clean tabs (`Fleet | Schedule | Route`)**, while permanent upgrades live exclusively in **Research**.
- **Consistent Action Placement:** Primary build/place/relocate actions (Stations, Lines, and per-mode Depots) live together inside the unified **Build** editor (`NetworkEditorTray`).




