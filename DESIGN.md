# Idle Transit — Game Design Document

## 1. Vision & Non-Negotiables

**Idle Transit** is an offline-first, zero-dark-patterns idle public transit tycoon rendered as a nocturnal living metropolis. Players found a transit company, place stations directly onto cartographic city maps with real coastlines, river estuaries, districts, parks, and bridges, balance a 3-stage throughput pipeline, and keep overcrowding from spiraling into a municipal transit crisis.

### Strict Zero-Dark-Patterns Charter
- **100% offline-capable:** Runs locally with zero network dependency after initial load.
- **Zero ads:** No interstitials, no rewarded video boosts, no ad SDKs.
- **Zero IAP / payments / premium currencies:** One transparent operating currency per city plus earned Masterplan Blueprints.
- **Zero artificial wait timers:** Every upgrade, repair, station placement, and route edit takes effect immediately; Dispatcher cooldowns are short active tactical abilities (not pay-to-skip timers).
- **Zero dark-pattern offline traps:** Offline catch-up never inflicts fines, overdraft debt, morale loss, population/tourism loss, or vehicle breakdowns.

### v7 Architecture Summary
- **3600×2600 Organic Cities:** *Vespera Bay*, *Aurelia Crossing*, and *Montclair Basin* feature curved/diagonal highways, arterials, avenues, 4 architectural bridge styles (`suspension`, `cable-stayed`, `arch`, `viaduct`), 7 larger districts with varied density (2 starter unlocked + 5 expansion zones `$600`–`$9,500`), 4 large parks, 6 custom vector landmarks (+28%–40% demand proximity bonus), right-hand-lane ambient cars, and living blue resident & yellow tourist dot agents.
- **6 Consolidated Modes & 24 Real-World Models:** `bus`, `tram`, `ferry`, `cable`, `metro`, and **`elevated`** (*Elevated / Express Rail*, consolidating Rail/HSR/Maglev). Each mode features 4 real-world models (2 starter unlocked, 2 unlocked with Blueprints + Cash) with permanent `Mk I–VI` rank upgrades.
- **Multi-Stop Boarding & Alighting Model:** Vehicles execute monotonic stop tracking, real destination alighting (100% hub/terminus, 72% active gateway, 55% interchange, 38% intermediate), and dwell-completion boarding (draining station queues and outbound `hubQueue`).
- **Caps & Escalating Pricing:** Unlimited-style corridors (`MAX_LINES_PER_MODE = 12`), per-line vehicle caps (`BASE_LINE_VEHICLE_CAP = 3`, expandable via Line `depot` + Research `line-fleet-cap`), and escalating deploy cost (`VEHICLE_COST_SCALE = 1.42`).
- **International Gateways & Dynamic City Growth:** Undeletable *Airport* / *Cruise Terminal* / *Euro-Rail* gateway per city gates inter-city switching until Lv 1, drives dynamic **Population & Tourism** (affected by Morale), and scales repeatable inter-city cash transfers.
- **Connected R&D Tree:** Dedicated `R&D` modal uniting **Fleet R&D** (24 models + Mk ranks), **Operations Tree** (Tier 1–3 with prereqs), and **Global & Prestige Tree** (+ optional Charter Expansion).

---

## 2. Grounded & Plausible Near-Future Transit Ladder

All modes are grounded in real urban transit engineering, culminating in plausible near-future high-speed rail rather than sci-fi fantasy.

| Tier | Mode | Status | Placement & Map Role |
| --- | --- | --- | --- |
| 1 | **City Bus** | v1 | Any arterial street; cheapest expansion, flexible high-stop urban coverage |
| 2 | **Tram / Light Rail** | v1 | Dedicated surface rail corridors; higher capacity & smoother boarding |
| 3 | **Harbor Ferry** | M2 | Waterfront-only docks slicing straight across bays and canals with water wakes |
| 4 | **Underground Metro** | M2 | Subterranean tunnels bypassing surface streets and bridges completely |
| 5 | **Urban Cable Car** | M2/M3 | Direct 2–3 stop aerial link spanning hills or rivers with bunching-proof flow |
| 6 | **Commuter Rail (S-Bahn)** | M3 | Long, low-stop heavy multi-car corridors linking outer suburbs to the Hub |
| 7 | **Automated Skytrain** | M3 | Driverless elevated guideways running above dense blocks with rapid headways |
| 8 | **High-Speed Intercity Rail** | M3 | Flagship regional/airport spine moving massive volumes between landmarks |
| 9 | **Express Maglev** | M3 | Dedicated magnetic levitation airport/corridor express (2–3 high-fare stops) |
| 10 | **Low-Pressure Vacuum Rail** | M3 Capstone | Subterranean evacuated-tube maglev express connecting major terminals |

---

## 3. Core Gameplay Loop

### 3.1 Company Founding
Before entering the live map, the player creates their transit authority:
- Company Name (custom or randomized)
- Custom geometric Emblem & Livery accent color
- Starting City: **Vespera Bay** or **Aurelia Crossing**
- Starting Transit Mode: **City Bus (`B1`)** or **Tram / Light Rail (`T1`)**
- Starting **Vehicle Variant** (real Capacity vs. Speed vs. Max Stops vs. Reliability trade-offs)

### 3.2 Vehicle Variants (v1)

| Mode | Variant | Capacity | Speed | Max Stops | Reliability | Role |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Bus | **CityHopper Micro** | 18 | 1.10x | 8 | 96% | Dense local neighborhood chains |
| Bus | **MetroLink Artic** | 42 | 0.85x | 6 | 90% | High-volume arterial workhorse |
| Bus | **SwiftCoach Express** | 28 | 1.45x | 3 | 82% | Fast cross-bridge express shuttle |
| Tram | **Heritage Streetcar** | 56 | 0.88x | 6 | 97% | Dependable high-capacity urban loop |
| Tram | **Vektor LRT-2** | 48 | 1.18x | 4 | 90% | Balanced rapid surface corridor |
| Tram | **Rapid Glider** | 62 | 1.42x | 3 | 80% | Express peak-hour spine runner |

*Swapping variants requires the line's stop count to fit within the new variant's `Max Stops` limit, turning spatial placement into a genuine tactical choice.*

### 3.3 Free Station Placement & Auto-Routed Corridors
- Entering **Place Station** mode smoothly expands the map to **~85% viewport height** so players can survey districts comfortably.
- Pointer/touch drags snap magnetically to valid street intersections/arterials (rejecting water polygons and locations inside another station's minimum spacing halo of `78` logical units).
- Live ghost preview displays the **catchment radius ring**, highlights nearby overlapping stations, and calculates **fair demand splitting** (overlapping stations divide local district demand rather than duplicating it, rewarding geographic spread).
- Added stations automatically route sleek curved corridors to the line and route water crossings cleanly over physical **bridges**.

### 3.4 Three-Stage Bottleneck Balancing
Every city balances three coupled throughput rates (live telemetry in `riders/min`):
1. **Station Concourses:** Boarding capacity and platform queue limits across all stops (plus local demand).
2. **Fleet Haulage:** Active vehicles x effective capacity x speed factor x dwell efficiency x surge/dispatcher multipliers.
3. **Hub Clearing:** Central Interchange fare-gate and transfer processing rate.

The console automatically flags the tightest stage with a crisp **BOTTLENECK** indicator so players immediately know where their next dollar earns the highest return.

### 3.5 Active Tools & Feedback
- **Hold-to-Dispatch Surge:** Press and hold the tactile dispatch bar to pulse burst speed & clearing waves from the Central Hub (`$0` cost — also serves as an emergency jam-breaker).
- **Aerial & Golden Drones:** Occasional courier drones drift across the skyline with grounded cast shadows; tapping collects instant operating cash or a Golden burst multiplier + Gazette headline.
- **Active Dispatchers (v1):**
  - **Marta Vance** (Corridor Chief): `+80%` fleet speed & `-50%` dwell for `25s` (`70s` cooldown).
  - **Kenji Sato** (Hub Director): `+110%` hub clearing & freezes overcrowding buildup for `20s` (`75s` cooldown).
- **Transit Gazette:** Live scrolling city ticker anchored beneath the top bar. Tapping opens the full dark editorial broadsheet covering local ridership milestones, fleet changes, drone sightings, Morale reports, and crisis callouts.

---

## 4. Ruthless Transit Crisis (Hard to Trigger, Safe Offline)

Overcrowding is deliberately forgiving during normal play, punishing only sustained neglect while actively playing:

| State | Station Fill | Visual & Gameplay Effect |
| --- | --- | --- |
| **Nominal** | `0% – 74%` | Crisp Cyan capacity ring; full fare efficiency & slow Morale recovery |
| **Congested** | `75% – 94%` | Amber ring; `+35%` dwell slowdown; `crisisTimer` drains rapidly if dropping below 90% |
| **Critical Grace** | `95% – 100%` | Pulsing Coral/Amber countdown arc filling a **`12s` grace timer** before penalties engage |
| **Crisis Active** | `100%` (`>= 12s`) | Crimson pulsing beacon spilling light onto nearby blocks; **Delay Refund Fines** drain live cash down to a `-$5,000` **Municipal Overdraft Debt** floor; **`-30%` corridor speed & `2x` dwell** bunching; **Local Civic Morale erosion**; accelerated reliability drain risking **vehicle breakdowns** |

### Anti-Soft-Lock Guarantees
- **Hold-to-Dispatch Surge** is always `$0` and immediately boosts clearing & speed.
- **Field Repair** restores a stalled vehicle for a small operating fee — or **`$0` Emergency Tow** when `city.cash <= 0`.
- **`$0` Emergency Relief** on any crisis station clears a surge of stranded riders to stop the bleed immediately.
- **Strict Zero Offline Losses:** Both closed-app offline catch-up and background simulation of non-active cities run on balanced steady-state throughput (`min(concourseRate, fleetRate, hubRate)`). They **never** deduct fines, push cash negative, lower Civic Morale, or stall vehicles.

---

## 5. Multi-City Economy

- **Strictly Per-City (persists continuously on switch):**
  - Operating Cash (including local overdraft debt if live crisis occurred)
  - **Local Civic Morale** (`0..100`, strictly isolated — a crisis in *Vespera Bay* never hurts *Aurelia Crossing*)
  - Placed Stations, Transit Lines, Vehicles, Active Variants, and Upgrade Levels
  - City-scoped Transit Gazette issue archive
- **Global Company Layer:**
  - Company Name, Emblem, Livery Color
  - **Achievements** (permanent corporate fare efficiency bonus `+5%` each + Masterplan Blueprints)
  - **Masterplan Blueprints** (persistent progression currency for M3 Epic Research tree)
  - **Corporate Seed Grant:** Optional capped one-time transfer (`$1,200`) from an established city with surplus cash to jump-start a newly opened city.

---

## 6. City Dossiers (v1)

1. **Vespera Bay** — Coastal twin-peninsula harbor divided by a deep river estuary, spanned by **two suspension bridges** (North Arch & Harbor Span). Districts: *Financial Core*, *Waterfront Market*, *Harbor Island*, *Botanic Commons*, *Hillside Terrace*, *East Docks*.
2. **Aurelia Crossing** — Winding twin-channel river metropolis anchored around historic *Canal Island*, connected by **three crossings** (Civic Viaduct, Foundry Bridge, Eastgate Span). Districts: *Civic Plaza*, *Canal Quarter*, *University Greenbelt*, *West Foundry*, *Northridge Heights*, *Rivergate Exchange*.

---

## 7. Roadmap

- **Milestone 1 (Playable Styled v1):** Founding screen, Midnight Metro Control design system, PixiJS v8 nocturnal world for Vespera Bay & Aurelia Crossing, free magnetic station placement + catchment overlap splitting, Bus & Tram (3 variants each), 3-stage bottleneck console, Hold-to-Dispatch, Drones, 2 Dispatchers, Ruthless Transit Crisis + Zero Offline Losses, Persistent Multi-City Switching + Seed Grant, Openable Gazette, Achievements, Sparse Web Audio SFX, PWA offline bundle, GitHub Pages live playtest link.
- **Milestone 2 (Feel Tuning + Android APK + Mode Expansion):** Playtest tuning, Capacitor Android APK build, Harbor Ferry (waterfront docks & wakes), Underground Metro (tunnels), Fare Classes & Load-Factor gauges, Charter Contracts, Light Theme toggle.
- **Milestone 3 (Full Tycoon Depth):** Additional cities, Cable Car / Commuter Rail / Skytrain / High-Speed Rail / Express Maglev / Low-Pressure Vacuum Rail, full Masterplan Blueprint research tree, expanded Achievement wall.

---

## 8. v2 Game-Feel & Core-Features Overhaul

Based on first hands-on playtesting, v2 adds and upgrades:
- **Sprawling Organic Endless Maps:** Outer coastlines, bays, contour hills, and regional highways extend smoothly far beyond camera bounds (`1600x1200` playable core inside `-500..2100` world terrain) with Chaikin-smoothed shorelines — eliminating rectangular cut-off edges completely.
- **Foolproof Station Placement & Relocation:** Single tap/click locks the ghost station pin (never hijacked by passive mouse movement). Dragging the pin moves it smoothly under finger/cursor; dragging elsewhere pans. Tapping any placed station opens **Move**, **Delete** (50% refund), **Reassign Line**, **Expand Platform**, **`+1` Deploy Unit**, and `$0` Free Relief.
- **Visible Vehicle Counts & Multi-Line Control:** Route pills sit directly on the map showing mode icon, route code, live vehicle count, load-factor bar, and 1-tap `+1` vehicle deployment; **Lines Modal** supports deploying/retiring vehicles, creating extra corridors (`B2`, `T2`, `F2`, `M2`), switching **Fare Classes** (`Economy` / `Standard` / `Executive`), and unlocking **Harbor Ferry** & **Underground Metro**.
- **Harbor Ferry (Tier 3):** Magnetic waterfront dock snapping, water wakes, curved sea lanes ignoring bridges.
- **Underground Metro (Tier 4):** Subterranean land placement, bold dashed tunnel corridors bypassing surface streets & bridges.
- **Charter Contracts:** 3 rotating bite-sized operational goals rewarding cash + Masterplan Blueprints.
- **Spendable Masterplan Research Tree:** 6 permanent company-wide upgrades funded by earned Blueprints.
- **Tactile Game UI & Light Mode Toggle:** Sculpted 3D bevel pressable hardware buttons, circular SVG Civic Morale dial, live throughput bars, floating `+$` world popups, `lucide-react` vector icons, and live **Swiss Transit Atlas** Light Theme toggle synced to both CSS and PixiJS.

---

## 9. v3 Road-Following, Parallel Lines & Route Editing Overhaul

- **2400x1800 Open-Build Maps:** Expanded **Vespera Bay** and **Aurelia Crossing** to `2400x1800` (`playBounds: 120..2280, 120..1680`) with 9 districts and denser arterial road/bridge networks. Players can place stations anywhere on solid land (magnetically snapping within `56px` of a road, otherwise free land placement).
- **Road-Graph Shortest-Path Routing (`src/sim/roadGraph.ts`):** Surface modes (Bus/Tram) automatically route along intersections, streets, and bridges via Dijkstra shortest path; Ferry arcs over water; Metro tunnels connect directly between stops.
- **Parallel Side-by-Side Lines:** Overlapping routes sharing roads or bridges compute non-overlapping lane offsets (`11px` spacing) so lines sit crisply side by side Mini Metro style, and vehicles ride their own offset lane.
- **Interactive Route Edit Mode & Bend Handles:** Tap any route badge (`B1`, `T1`, etc.) or **Edit Route** in **Lines** to drag glowing circular bend handles per leg, reset to shortest roads, or tap any station on the map to add/remove it.
- **Multi-Line Interchange Stations:** `StationInspector` provides 1-tap line membership chips (`[✓ B1]`, `[+ T1]`, etc.) so any station can serve multiple lines, displaying interchange rim dots on the map. `LinesModal` adds **Stop Sequence** reordering (`Up`/`Down`) and removal.
- **Unique Naming, Clutter & WebGL Fixes:** Unique station name generation; district labels fade near stations; raised `+$` popups clear rider counts; widened Morale dial; replaced PixiJS v8 `Graphics.arc()` with pure `moveTo`/`lineTo` `drawArcPolyline` to eliminate stray diagonal lines to `(0, 0)` on mobile WebGL.
- **New App Logo & Crests:** Redesigned minimalist tram-hub app icon (`public/icon-512.png`, `public/icon-192.png`, `public/icon.svg`), `TramFront` icon for Tram mode, and `lucide-react` authority crests (`Compass`, `TramFront`, `Anchor`, `Crown`, `Flame`, `Navigation`).

---

## 10. v4 Expansion: Montclair Basin, 7 Modes, Loops, Rush Hour & Prestige

- **3rd City & 3 New Modes (7 Total):** Added **Montclair Basin** (`2400x1800` alpine glacial lake with 4 bridges, 3 alpine parks, and 9 districts) plus **Alpine Cable Car (`C1`)**, **Commuter Rail (`R1`)**, and **High-Speed Rail (`H1`)** with 3 unique vehicle variants each. Economy costs softened slightly (`stationScale: 1.38`, `tram` `$750`, `metro` `$3,000`).
- **Drag-to-Connect & Closed Circle Loops:** Dragging from a served station to an unserved station in Route Edit Mode extends the line live with a rubber-band preview; dragging between opposite termini closes a continuous wrap-around **Circle Loop** (`isLoop`) with alternating CW/CCW vehicle dispatch.
- **Line & Station Customization:** Quick line selector chips inside Place Mode, inline station & line renaming, and an 8-color swatch palette per line.
- **Live Systems:**
  - **24h Rush Hour Clock:** Cycles smoothly through `dawn`, `morning-rush`, `midday`, `evening-rush`, and `night` with district-aware demand surges and subtle ambient tinting.
  - **Interchange Transfer Bonus:** Multi-line and multi-mode stations earn compounding transfer fare multipliers plus trickle revenue.
  - **4 Dispatchers/Crew:** Added **Elena Rostova** (instant fleet repair + zero-breakdown shield) and **Devon Brooks** (`+65%` fare yield + `2x` interchange bonus).
  - **Interactive Gazette Civic Charter Events:** Accept/decline time-limited municipal charters for district surges, cash, and Blueprint rewards.
  - **Network Analytics & Optional Per-City Prestige:** Company HQ adds a custom SVG cash-flow sparkline and key network stats, plus **Charter Expansion** (resets only the active city for `+25%` permanent fare tier multiplier and Blueprints while preserving all other cities, research, and achievements).
- **Save Schema v4:** `idle-transit.save.v4` migrates automatically from `v3` saves, backfilling `montclair-basin`, all 4 crew, `isLoop`, `clockHour`, `charterTier`, and analytics cleanly.

---

## 11. v5 Per-Line Upgrades, Crew Managers, Elevated Maglev & Real-Save Fixes

- **Per-Line Upgrades:** Every line now has 3 dedicated upgrade tracks (`Signals` speed `+12%`, `Cabin` capacity `+15%`, `Boarding` dwell `-10%`, up to `L10`), plus clear Fare Class trade-off subtitles inside `LinesModal`.
- **Assignable Crew Managers (Option B):** All 4 Crew members (**Marta Vance**, **Kenji Sato**, **Elena Rostova**, **Devon Brooks**) can be assigned to the **Central Hub** or any **Line** for permanent passive bonuses alongside their active cooldown boosts, surfaced as live HUD chips on the map.
- **Elevated Maglev (`X1`):** Aboveground high-speed magnetic viaduct (`$14,500`) with 3 grounded variants (*Urban Skytrain*, *Guideway Express*, *SC-Series Maglev*), rendered with viaduct drop shadows, concrete piers, twin glowing levitation rails, and sleek bullet skytrains.
- **Real-Save Telemetry & Routing Fixes:**
  - **Mid-Segment Road Projection Dijkstra:** Projects stops and drag-waypoints onto exact road segments instead of intersections, plus strips `A -> B -> A` backtracking spurs — eliminating all 180-degree hairpins found in live saves.
  - **Interchange Rider Transfers:** Vehicles now unload `48%` of passengers at shared Interchange stops so non-hub feeder lines no longer stall at `100%` load.
  - **Soft-Capped Hub Queue:** Clamps `hubQueue` at `2.5x hubCapacity` (migrating legacy unbounded backlogs safely).
  - **Orphan Station Alert & Auto-Rename:** Unserved non-hub stations throttle gently (`25%` accrual) and display a pulsing **`NO LINE`** badge; moving a non-custom-named station into a new district auto-updates its name (preserving manually renamed stops).
  - **Hold to Boost, Heatmap & Playable Border:** Renamed `"Hold to Boost"` with `setPointerCapture` + sustained `1.35x` trickle hold; added toggleable live crowd/demand heatmap button and subtle dashed `playBounds` vignette frame; expanded Masterplan ranks + added `Seamless Transfers` & `Express Viaduct Charter`; rate-limited routine drone Gazette articles and deduplicated active contracts; file-based `.json` export/import in Company HQ.
  - **Save Schema v5:** `idle-transit.save.v5` migrates safely from `v4`/`v3`.

---

## 12. v6 Distinct Worlds, Biome Palettes, Living Graphics & UX Polish

- **Distinct City Geographies (`src/sim/cities.ts`):**
  - **Vespera Bay** (*Coastal Estuary*): Preserved byte-for-byte compatible with existing saves, enriched with harbor channel buoys & beacons.
  - **Aurelia Crossing** (*Grand Canal Archipelago*): Completely rebuilt as a diagonal S-curve Venetian lagoon splitting NE & SW mainlands with **2 distinct islands** (*San Marco Islet* & *Delta Exchange*) stitched by **7 canal bridges** (single connected road graph, 67 nodes).
  - **Montclair Basin** (*Swiss Alpine Horseshoe Lake*): Completely rebuilt as a sweeping **C-shaped mountain shoreline** wrapping an open eastern glacial lake with **Chapel Islet** and **4 lake crossings** (single connected road graph, 101 nodes).
- **Safe Water-Rescue Migration (`schemaVersion: 6`):** Migrating `v1`–`v5` saves automatically rescues any `aurelia-crossing` or `montclair-basin` stations that would land in water onto the nearest valid solid-land road bank while keeping `vespera-bay` coordinates completely untouched.
- **Shared City Mini-Maps & Multi-City Cards:** Reusable `src/ui/CityMiniMap.tsx` renders accurate biome silhouettes inside both `FoundingScreen` and `CitiesModal` alongside Charter Tier (`T0/T1/...`), active Crew count, and unlocked modes count.
- **Gameplay & Quality-of-Life:**
  - 1-tap **`Connect Nearest`** rescue button inside `StationInspector` for unserved orphan stations + serving line upgrade level summary.
  - **`Claim All`** button in `ContractsModal` when 2+ charters are ready + completion counter badge.
  - **18 witty city-specific Gazette dispatches** (`buildFlavorArticle`) triggered periodically on civic event completions.
  - **Desktop Keyboard Shortcuts** (`Esc`, `Space` hold-to-boost ignoring inputs, `H` heatmap, `M` Crew, `C`/`P` Create, `L` Lines, `R` R&D, `F` Fares & Stats, `WASD`/Arrows pan, `+`/`-`/`0` zoom/recenter) + live district/demand/cost floating pin pill during placement.
  - **Rich Sparse Audio (`src/audio/sfx.ts`):** Distinct event-only `playLineUpgrade()`, `playContractClaim()`, and `playCitySwitch()` chimes.
  - **OfflineModal Polish:** Elapsed time, Zero Offline Losses badge, and total ridership recap.

---

## 13. v8 Edge-to-Edge Islands, Exact Economy, Hold-Only Boost & Traffic

- **True Edge-to-Edge Island Maps (`src/sim/cities.ts`):** All three cities are now fully bounded islands surrounded by deep water inside `[80..3520] × [80..2520]` with closed coastal ring roads, zero dead ends, zero dashed playable border cuts, stone bridge abutments, circular junction caps, and road-aligned rotated building parcels.
- **Unlockable Districts (`5A`):** Each city begins with 4 core starter districts unlocked and 8 outer charter districts (`$500–$10,000`) unlockable from the map, Create tray, or `CityStatsModal`.
- **Audited Exact Income & Per-Mode Fares:** Removed the invisible ambient cash trickle and cross-mode bus fare bug. Added atomic `hubPendingCash` escrow, Cities:Skylines-style per-mode fare steppers (`MODE_FARE_PRESETS`) with demand elasticity, rolling 15s `actualCashPerSec` vs. `projectedCashPerSec`, and `roundNiceCost()` clean pricing.
- **Hold-Only Boost (`1A`):** Brief taps (`<180ms`) yield `0%`. Holding the button (or desktop **`Space`**) ramps smoothly to `+100%` (up to `+300%` with `dispatch-overdrive` R&D), boosting both fare income and speed/hub clearing; sustains a `25%` floor when energy depletes.
- **Traffic & Dedicated Lanes (`4A`):** Dynamic `trafficIndex` (`15–95`) slows surface `bus`/`tram` up to `40%`; `ferry`/`cable`/`metro`/`elevated` are immune. Per-line `lanes` upgrade (Lv 1–2 immediate, Lv 3–4 via `dedicated-lanes` R&D) paints priority shoulder stripes and reduces traffic delay.
- **R&D Mode Unlocks & Unified Create Flow:** `Tram`, `Ferry`, `Cable`, `Metro`, and `Rail` unlock globally via BP + Cash in `ResearchModal`. Dock `Create` (`+ Station` | `+ New Line`) lets players place stations or draw custom-coded/colored lines (`B1`, `T1`, `R1`) directly on the map.
- **Crew Hiring, Interchanges & Ambient Gazette:** All 4 crew must be hired (`$600–$2,500`) and promoted Lv `1–5` (`+15%` passive, `-10%` cooldown/lv). Multi-line stations upgrade `interchangeLevel` (`0–5`, `+15%` transfer fare bonus, `+20` cap). Gazette emits witty ambient stories and R&D hints every `40–60s`.
- **Save Schema v8:** `idle-transit.save.v8` migrates cleanly from `v7` and earlier saves, rescuing out-of-bounds stations onto valid island land.

---

## 14. v9 Living World, Unified Plan & Build Editor, Exploit Fixes & Polish

- **Organic *Aurelia Crossing* & 7 Larger Districts:** Rebuilt *Aurelia Crossing* as an organic Venetian archipelago with curved highway spines and its **Cruise Port** moored directly on the southern bay shoreline (`src/render/mapAssets.ts`). Consolidated all 3 cities to **7 larger districts** (2 starter unlocked + 5 expansion zones at `$600`, `$1,500`, `$3,000`, `$5,500`, `$9,500`).
- **Clean Water, Layered Curved Roads & Crisp Zoom Text:** Removed the `220px` hydrographic ocean grid, dashed `waterDecorPaths`, and road vertex-circle overlap stamping. Soft borderless bathymetry shelf glows frame each island. Every PixiJS `Text` renders at **`resolution: 3`**, and district labels nudge clear of landmarks/Hub/Gateway (`>= 150px`).
- **Modular Assets & Living Agents (`src/render/mapAssets.ts`, `src/render/ambientAgents.ts`):** Upgraded zero-`arc()` vector silhouettes for all 6 vehicle modes (`Bus`, `Tram`, `Ferry`, **`Cable Car`**, `Metro`, **`Elevated Rail`**), gateways (Airport, waterfront Cruise Port with moored cruise ship, Euro-Rail Terminus), and landmarks. Right-hand-lane ambient cars (`+3.8px` offset) scale with `trafficIndex`; blue **resident** dots scale with `population` and follow `rushPhase`; yellow **tourist** dots scale with `tourismIndex`/`gatewayLevel` between Gateway, landmarks, parks, and stations.
- **Unified Plan & Build Editor (`NetworkEditorTray.tsx`):** Single live-running draft tray merging station placement, station drag-to-move, line creation, and route editing (`evaluateNetworkDraft` / `applyNetworkDraft`). Free **alphanumeric line codes up to 10 characters with no forced prefix** (`EXPRESS1`, `12A`, etc.), reactive `Build / Apply` button enabling automatically as cash arrives, and atomic application with zero wait timers.
- **Pause, Settings, Compact UI & Smooth Boost:** Added **Pause / Resume** (`P`) in `TopBar`, moved Theme/Sound (+ 12-color Livery picker) into `CompanyModal` Settings, enforced uniform TopBar control heights (`36px` desktop, `32px` mobile), removed dead vertical `min-height: 292px` on mobile console, added desktop **City Pulse** bar (Pop, Tourism %, Traffic %, Fare Mult), and smoothed Boost drain (`7.5/s`), sustain taper (`0.18`), fill transition (`110ms linear`), and `60ms` UI sync.
- **Exploit & Safety Fixes:** Locked Lv 0 International Gateway accrues at `10%`, caps at `94%` (never triggers crisis fines), and adds `-4` Happiness drag (`Unserved Intl Gateway`) at `>= 75%` full. Outbound Hub boarding no longer pays `hubPendingCash` early (strictly cleared via `hubRatePerSec`). Added monotonic UTC **`maxSeenUtcMs`** guard against backward clock jumps. Auto-releases `surgeHolding` on modal open, pause, editor open, and window blur.
- **Save Schema v9:** `idle-transit.save.v9` migrates `v1–v8` saves cleanly onto the 7-district layouts while keeping locked gateways locked.

---

## 15. v10 Whole-Company Prestige, Priority Lane Tiers, Terrain Rules & Naming Overhaul

- **Whole-Company Prestige (`ResearchModal` → `Prestige` tab):** Replaced per-city prestige with a company-wide **Prestige Reset** requiring all 3 cities active (`gatewayLevel >= 1`), cumulative lifetime riders (`>= 15,000`), and cumulative lifetime cash (`>= $60,000`), scaling `1.6^prestigeCount`. Resets all 3 cities simultaneously in exchange for **`+35%` permanent global fare multiplier** per prestige plus **Blueprints**, while keeping Research, unlocked modes/models/ranks, Blueprints, Tiered Achievements, company identity, and settings.
- **3 Named Priority Lane Tiers:** Per surface line (`bus`/`tram`): `0: Mixed Traffic` (`0%` delay cut), `1: Painted Transit Lane` (`-35%`), `2: Signal Priority` (`-70%`), and `3: Separated Transitway` (`-100%` traffic-immune; requires `dedicated-lanes` R&D). Non-surface modes return `maxLaneLevel = 0`.
- **Terrain Mode Restrictions:** 2 outer districts per city enforce realistic constraints (never starter districts): **`car-free`** (blocks `bus`) and **`alpine-steep`** (blocks `tram`), surfaced on locked district unlock pills, placement validation, and `CityStatsModal`.
- **Roadside Curb Snap & Explicit Editor Tool Modes:** Stations default to snapping to the nearest roadside curb (`16px` offset on solid land within `110px`, toggled via **`Snap: Road / Free`** in `NetworkEditorTray`). Explicit editor tool mode chips (**`Add Stop`**, **`Move`**, **`Route`**, **`Bend`**) keep live simulation running during editing.
- **Relocated Landmarks & Living Road-Graph Agents:** All 17 previously overlapping landmarks relocated so every landmark across all 3 cities sits on solid land **`>= 85px` clear of roads** (`Cypress Beacon` replaces `Glassworks Beacon` in *Aurelia Crossing*). `ambientAgents.ts` drives cars smoothly through the full road graph across bridges (`+3.8px` right-hand lane) and walks pedestrians strictly on land sidewalks (`±11px`, `r = 1.6px` residents / `1.7px` tourists, weighted by density, landmarks, Gateways, and crowded stops).
- **Daily Contracts & Sweep Bonus:** Fixed **4 deterministic Daily Contracts per local date** across `Easy` / `Standard` / `Hard` / `Major` tiers (claimed contracts stay marked claimed until midnight rollover) plus a **Daily Sweep Bonus** (`$3,500` + `4 BP`) for completing all 4.
- **Hard 5-Tier Achievements (`I–V`):** Reworked 8 long-horizon achievements (`passenger-empire`, `network-architect`, `sky-sentinel`, `multi-modal-maestro`, `interchange-architect`, `continental-network`, `master-operator`, `civic-contractor`) with 5 progressive Roman-numeral tiers requiring multi-city expansion, prestige resets, and fleet mastery.
- **Field Manual & Consistent Naming Overhaul:** Added 6-section **`Transit Field Manual`** (`?` button / key + `Settings & HQ`). Standardized names: `Concourse / Fleet / Hub` → **`Platforms / Speed / Hub`** (`Station Capacity / Fleet Speed / Hub Clearing`); `Charter Contracts` → **`Daily Contracts`** (dock: `Contracts`); `Charter Expansion` → **`Company Prestige`**; unified **`Research Tree`** (`Modes & Fleet | Research | Prestige`); **`Commuter Happiness`**; **`Staff`**; `Company HQ` → **`Settings & HQ`** with gear icon and inline company rename (`1–28` chars).
- **Save Schema v10:** `idle-transit.save.v10` migrates `v1–v9` saves cleanly (`prestigeCount` from max legacy `charterTier`, clamps legacy `lanes <= 3`, rebuilds surface stops with `roadSnapPos ?? pos`, initializes Daily Contracts and `achievementTiers`).

---

## 16. v10.1.0 Android APK, Inline Desktop Editor & Drone Collection While Editing

- **Drone Taps Always Work:** `WorldStage` checks drone hit-testing before `networkDraft` / `placementMode` / `routeEditLineId` in both `pointerdown` and `handleWorldTap`, so Courier & Golden Drones stay collectable while editing routes or stations.
- **Inline Desktop Line & Station Editor (`LineDetailsPanel.tsx`):** Extracted the expanded line details panel from `LinesModal` and embedded it right below `NetworkEditorTray` in the desktop sidebar (`>= 960px`, scrollable) with a **`{code} Details` | `Stations`** tab switch — no dead empty space on desktop, while mobile keeps its compact tray.
- **Capacitor 7 Android APK (`capacitor.config.ts`, `android/`):** Packaged `io.github.julianbrasse.idletransit` with custom `icon-512.png` adaptive/round launcher icons, dark `#070E18` window/splash theme, and `npm run android:sync` / `npm run android:apk` scripts.




---

## 17. v11.0.0 Solara Peninsula, Living Commuters, Mode Switching, Offline Vault Cap & Notifications

- **4th City — *Solara Peninsula* (`solara-peninsula`):** Volcanic headland & reef archipelago with 7 districts (2 starter + 5 unlockable), 6 landmarks (`>= 98px` clear of roads), car-free *Lighthouse Cay* (local lanes only), `no-elevated` *Suncrest Mesa*, and *Solara Intl Airport*.
- **Uniform District Backgrounds & Car-Free Roads:** Removed per-district `districtTints` and `elevationContours` fills so every island displays one cohesive land color. Downgraded all roads inside `car-free` districts (`Harbor Island`, `Rialto Isle`, `Chapel Islet`, `Lighthouse Cay`) to `tier: 'local'`, and filtered them out of `AmbientAgentSystem`'s `carAdj` graph so zero cars ever drive in car-free zones.
- **Sensible City-Specific Restrictions (Max 2/city):** Added `no-metro` (soft silt on *East Docks* & *Glassworks Isle*) and `no-elevated` (height limit on *Suncrest Mesa*), keeping `car-free` (no Bus) and `alpine-steep` (*Glacier Islet*, no Tram).
- **Uniform `1.9px` Living Commuters (`ambientAgents.ts`):** Removed oversized `2.3px`/`2.1px` building window circle dots and unified every resident, tourist, indoors occupant, and boarding particle to `PERSON_DOT_RADIUS = 1.9`. Implemented a full `indoors → to-curb → walking/driving → to-building → indoors` lifecycle driven by rush hour, workplaces, homes, airport/Gateway, landmarks, and stations.
- **Line Mode Conversion (`changeLineMode`):** Convert any line between unlocked modes inside `LineDetailsPanel` with full validation (tech unlock, dock compatibility, district restrictions, variant stop cap, automatic surface road snapping, waypoint/lane reset).
- **Offline Vault Cap Research (`offline-cap`):** New Research node expanding offline earnings cap from `2h → 6h → 12h → 24h → Unlimited`.
- **Opt-In Local Notifications (`@capacitor/local-notifications`):** Toggleable in **Settings & HQ** to schedule offline-earnings-ready and next 08:00 AM Daily Contracts reminders when backgrounded.
- **Streamlined Editor & Inspector:** Removed the 4 redundant `Add Stop`/`Move`/`Route`/`Bend` tool cards from `NetworkEditorTray` (all direct map gestures work simultaneously alongside `Snap: Road / Free`) and removed the duplicate Line Details button from `StationInspector`.
- **Save Schema v11:** `idle-transit.save.v11` migrates `v1–v10` saves cleanly, backfilling `solara-peninsula`, `offline-cap: 0`, and `notificationsEnabled: false`.

---

## 18. v12.0.0 Map Studio, Valenbrook Valley, Elevation, Depots & Dynamic Economy

- **5th Built-In City — Landlocked *Valenbrook Valley* (`valenbrook-valley`):** Full continuous `3600×2600` alpine valley (`terrainMode: 'landlocked'`) with a carved central lake (`lakes`), elevation zones rising to *Hochgrat Ridge* (`1250m`), 7 districts (2 starter + 5 unlockable), car-free *Timber Village* (local streets only), 6 landmarks (`>= 85px` clear of roads), and **Valenbrook Central Rail** with permanent tracks running out to the map edge (`x = 3600`).
- **Animated Gateway Edge Traffic (`WorldStage.renderGatewayTraffic`):** All 4 gateway types now animate arriving/departing traffic to the map edge — `euro-rail` 3-car trains (*Montclair* & *Valenbrook*), `cruise-port` ships with wake (*Aurelia*), `airport` jetliners with shadow (*Vespera* & *Solara*), and `highway-bridge` cars. Zero `Graphics.arc()` calls.
- **Standalone Map Studio (`map-builder.html`, `src/map-builder/MapStudioApp.tsx`):** Multi-page Vite build sharing `tokens.css`, `kit.css`, and `src/ui/kit/` components. Supports **Island** & **Landlocked** terrain, **Alpine Ski Resort / Landlocked Valley / Island** presets, interactive pan/zoom SVG canvas with `Hub`, `Gateway`, `Road`, `Bridge`, `Lake`, `Land`, `Elevation`, `District`, and `Landmark` tools, live `validateCustomCityDef`, save to `localStorage` (`idle-transit.custom-maps.v1`), JSON export/import, and automatic inclusion in `FoundingScreen` & `CitiesModal`.
- **Elevation, Toggleable Contours & Pause-Safe Panning:** `src/sim/elevation.ts` computes climb deltas (`effectiveDistancePx = horizontalPx + climbM * 1.4`). Fine nested altitude contour lines toggle via `company.showContours` in **Settings & HQ**. `WorldStage.render` takes a separate `frameDtSec` so camera panning/zooming & all editing actions remain buttery smooth while simulation is paused.
- **Dynamic Infrastructure & Shared Priority Lanes:** Corridor builds/moves price dynamically by `distance × elevation × mode infra rate`, with a visible **`-45%` shared-corridor discount** when overlapping existing same-mode tracks (`computeCorridorInfraCost`). Upgrading **Priority Lanes** syncs across all surface Bus/Tram lines via `city.sharedLaneLevel`. Mode switching (`changeLineMode`) and vehicle model switching (`setLineVariant`) charge fair dynamic deltas (`getVariantSwitchCost`: 75% of price delta × units, `$0` for equal/cheaper).
- **Mid-Game Depots, Service Schedules & Fair Upkeep:** Unlocks after Gateway Lv 1 or researching a 2nd mode (`isDepotsUnlocked`). Upgradeable **City Depots** (`Lv 0..6`) grant `+1 unit/line` every 2 levels, auto-repair stalled units, and cut upkeep `-8%/lv`. Per-line **Service Schedules** (`All-Day`, `Rush+`, `Eco`) tune speed vs. upkeep/wear. Active maintenance is strictly **revenue-capped at `<= 35%` of gross cash/s**, never pushes cash below `$0`, and is **`$0` offline**.
- **Unified Station Level & Reworked City Upgrades:** Merged separate Interchange Level & Platform Boost into one **Station Level** (`Lv 0..8`, `+16` cap/lv, automatic `+12%` transfer bonus on `2+` lines). Reworked City Upgrades compound meaningfully: **Platforms** (`+25%` cap & `+8%` fares/lv), **Speed** (`×1.12` speed & `-5%` dwell/lv, capped `-40%`), **Hub** (`+30%` clearing & `+5%` transfer/lv).
- **Rebalanced 24 Vehicle Models & Effective Capacity Bars:** Distinct, non-dominated roles with higher realistic capacities; `WorldStage.drawVehicle` renders load bars against `getLineEffectiveCapacity` instead of raw base capacity.
- **Terminus Turnaround & Headway Distribution Fixes:** Fixed double-dwell/stuck vehicles at route termini (direction flips on the same tick even when `hitStop` matches) and added `rebalanceLineVehicles` so purchasing multiple vehicles spaces them evenly along the route.
- **Collapsible Research & Unified `<UpgradeRow>`:** Transit modes in **Research Tree** collapse cleanly (locked modes collapsed by default); Research nodes, vehicle Mk upgrades, Station Level, and City Depots all share the unified `<UpgradeRow>` component.
- **Save Schema v12:** `idle-transit.save.v12` migrates `v1–v11` saves cleanly, backfilling `valenbrook-valley` + custom maps, `showContours: true`, `depotLevel: 0`, merging legacy `interchangeLevel` into `localBoostLevel`, and syncing `sharedLaneLevel`.

---

## 19. v13.0.0 & v13.1.0 Physical Off-Road Depots, Time-of-Day Schedules, Rivers & River Ferries, Infinite-Edge Maps & Unified Fleet Cards

- **Physical Fleet Depots (Strictly Off-Road):** Replaced abstract `depotLevel` with buildable, upgradeable (`Lv 1–5`), renameable, movable **Physical Depots** (`DepotState[]`) rendered directly on the map (`DepotInspector`). Starter Depots, `placeDepot`, `moveDepot`, and save migrations strictly avoid roads, bridges, lakes, rivers, and stations via `isPointOnRoad` / `canPlaceDepotAt` / `findOffRoadDepotSpot` — **zero road snapping** on depots. Hover ghost tints cyan/red in real time. Lv 1 grants **6 fleet bays** (`+2` per level + **+2** per *Fleet Dispatch Slots* Research); Lv 2+ auto-repairs stalled vehicles. New specialist **Henrik Lind (*Depot Chief*)** provides instant fleet-wide repair.
- **5-Preset + 4-Period Time-of-Day Schedule Matrix & Live `$/m`:** Replaced passive cash upkeep taxes (strictly `$0` upkeep) with a **Time-of-Day Schedule Matrix** (`morning`, `midday`, `evening`, `night`) and 5 presets (*Balanced*, *Commuter Peak*, *Night Owl*, *Midday Express*, *Off-Peak Eco*) per line, plus live rolling `line.cashPerMin` earnings telemetry.
- **Flat Vehicle Pricing & Unified `VehicleModelCard`:** Removed escalating deployment cost curve so every vehicle costs its transparent flat unit price. Extracted a single reusable **`VehicleModelCard`** shared between **Lines & Fleet** and **Research → Modes & Fleet**, showing stats, `Mk I–VI` progress, unlock/equip/upgrade actions, and switch delta cost.
- **Rivers, River Ferries & Seamless River–Lake Visual Merge (`v13.1.0`):** Rebuilt *Valenbrook Valley* (`4400×3200`) with two winding rivers (*Valenbrook River* & *Hochgrat Brook*) feeding a central glacial lake, organic curved ring roads, and zero district overlaps across all 5 built-in cities. Updated `snapToShoreline` to snap ferry docks onto **ocean coasts, lake shores, AND riverbanks** (never map border rectangles on landlocked maps), and added `buildFerryLeg` so ferries visibly sail along winding river channels and seamlessly through river mouths into lakes. Unified **3-pass water rendering** (all shallow halos → all shore rims → all deep `pal.ocean` fills) across `WorldStage.ts`, `CityMapPreview.tsx`, and `MapStudioApp.tsx` eliminates shoreline seams at river–lake junctions.
- **Infinite-Edge Maps & Gateway Traffic:** Extended land/ocean aprons `±3200px` and edge-reaching roads/rivers/rail viaducts `3000px` past map bounds. Removed the Recenter button and switched to viewport-aware `clampCamera` with deeper `minZoom`. Animated gateway trains, cruise ships, jetliners, and highway cars continue `+450px` past the visible viewport edge.
- **C2 Adjacency District Charters & Elevation Removal:** Outer districts unlock via **`adjacentDistrictIds`** expansion (`DistrictCharterCard`) instead of arbitrary jumps. Removed `elevation.ts`, `CityMiniMap.tsx`, and contour settings completely for cleaner gameplay and leaner bundle size. Added **River** drawing tool to standalone **Map Studio**.
- **Save Schema v13:** `idle-transit.save.v13` migrates `v1–v12` saves cleanly, stripping legacy elevation fields, converting `depotLevel` into physical off-road `depots[]` (rescuing any depot sitting on a road), initializing `scheduleMatrix`, backfilling *Henrik Lind*, and rescuing legacy `3600×2600` *Valenbrook* hub positions onto `4400×3200`.

---

## 20. v0.8.0 (Pre-release) Versioning Reset, Deterministic APK Signing, Lean Backups & Cloud Sync, Per-Mode Depots, Streamlined Line View & Reworked Hubs

- **Versioning Reset (`0.8.0`) & Reliable In-Place Android Updates:** Reset versioning from `13.1.0` to **`0.8.0`** (pre-release channel until 1.0 polish). `android/app/build.gradle` now parses `versionName` and `versionCode` (`800`) directly from `package.json` and signs debug releases deterministically with the committed `android/community-debug.keystore` so future APK releases install in-place without signature conflicts.
- **Lean Backups, Auto-Backup & Optional GitHub Gist Sync (`src/sim/backups.ts`):** Replaced broken WebView `<a download>` exports with `@capacitor/filesystem` + `@capacitor/share` (Android) and File System Access API picker / fallback (Web). Added `serializeLeanBackup()` (strips recomputable geometry & transient buffers), rolling **Auto-Backup** snapshots (`Off | Daily | Weekly | Monthly`), and optional zero-server **GitHub Gist Cloud Sync**.
- **Per-Mode Depots, Condition, Auto-Recall & Track Maintenance:** Depots are now per-mode (`bus`, `tram`, `ferry`, `cable`, `metro`, `elevated`), unlock mode scheduling & bay slots, snap strictly off-road beside roads with short driveway stubs (`ferry` *Marine Drydock* on riverbanks/coasts/lakes), and can be built/relocated directly inside the unified Build mode (`NetworkEditorTray` `Depot` pill + `DepotInspector` `Move`). Added soft bay cap (`1.5×` faster wear over bays), manual `Send to Depot`, Auto-Recall threshold (`Off | 25% | 40% | 55%`), low-condition slowdown (`0.82×` `< 35%`), line `trackCondition` wear + `Service Track`, and Lv 3+ depot auto-track maintenance.
- **Time-of-Day Scheduling & Night Fare Surcharge:** Active fleet fraction (`35% / 65% / 85% / 100%`) dynamically parks & rapidly recovers idle units in mode Depot bays. Added **Night Fare Surcharge** (`0% | +25% | +50% | +75%`), Rush Hour under-scheduled morale drag, and live Schedule Forecast.
- **UI/UX System & Streamlined Line View:** Added `--sp-1..sp-6` and `--text-xs..xl` design tokens plus `<Stack>`/`<Cluster>` primitives. Collapsed Line cards now enforce strictly **2 crisp rows + slim load bar**, and expanded `LineDetailsPanel` uses **3 focused tabs (`Fleet | Schedule | Route`)** with permanent upgrades moved to **Research** (`unit-capacity`, `line-fleet-cap`, `dedicated-lanes`, Vehicle `Mk I–VI`).
- **Valenbrook Valley Rebuild, Edge Roads, Locked Borders, Landmarks, Hubs & Studio Templates:** Rebuilt Valenbrook Valley's roads & 5 bridges (zero floating bridges, connected *Timber Village*, highways reaching all 4 outer edges `0 / 4400 / 3200`). Raised `extendIfEdge` threshold to `140` with extended lane dividers & highway edge markings. Added crisp dashed perimeter borders on locked districts (amber/gold adjacent unlockable, steel distant). Removed surrounding circles from landmarks, removed duplicate static moored cruise ship from `cruise-port`, reworked all 4 International Hub footprints & multi-phase animations, and added all **5 built-in cities** as cloneable templates in **Map Studio**.
- **Save Schema v14:** `idle-transit.save.v14` migrates `v1–v13` saves seamlessly, backfilling `depot.mode`, `line.trackCondition`, `line.autoRecallPct`, `line.nightFareSurchargePct`, `vehicle.serviceState`, `company.autoBackupCadence`, and `masterplanRanks['unit-capacity']`.

