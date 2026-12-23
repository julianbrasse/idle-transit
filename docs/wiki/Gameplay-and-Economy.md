# Gameplay & Economy

## 1. Three-Stage Bottleneck Balancing

Every city balances three coupled throughput rates (`riders/min`):

1. **Concourses:** Station demand generation and platform queue capacity across all non-Hub stops.
2. **Fleet Haulage:** Active vehicles × effective capacity × speed factor (including traffic & Priority Lanes) × dwell efficiency.
3. **Hub Clearing:** Central Interchange fare-gate processing rate.

The tightest stage is highlighted automatically as the **Bottleneck** in the Command Console.

## 2. Exact Fare Accounting & Hub Escrow

- Non-Hub stops pay fares **immediately when riders alight** (termini, Interchanges, or active International Gateways).
- Riders unloaded at the **Central Hub** place their fares into **Hub Escrow** (`hubPendingCash`), which pays out as riders clear the Hub fare gates.
- The **Fares & Finance** panel (tap Treasury or press `F`) compares **Actual (15s rolling)** `$/s` against **Projected** fleet capacity `$/s`.

## 3. Per-Mode Ticket Pricing & Demand Elasticity

Players tune ticket prices per transit mode (e.g., Bus `$0–$6`, Tram `$0–$10`, Ferry/Cable Car `$0–$12`, Metro `$0–$15`, Elevated Rail `$0–$22`).
- Lower fares boost ridership demand and city Happiness.
- Higher fares raise revenue per ticket but reduce rider demand via elasticity.

## 4. Hold-to-Boost

- Brief taps (`< 180ms`) yield **`+0%`** — only holding boosts.
- Holding the **Hold to Boost** bar (or **`Space`** on desktop) ramps smoothly up to **`+100%`** base (higher with **Dispatch Overdrive** R&D), boosting both **fare yield** and **fleet/Hub speed**.
- When boost energy runs out while still held, output settles at a **25% sustained floor** rather than dropping to zero.

## 5. Traffic & Priority Lanes

- Dynamic **Traffic Index** (`15–95`) rises during Morning/Evening Rush Hours and shrinks with network coverage and **Dedicated Lanes** R&D.
- Surface modes (**Bus** and **Tram**) slow down by up to `40%` in heavy traffic.
- Grade-separated modes (**Ferry**, **Cable Car**, **Metro**, **Elevated Rail**) are **100% immune** to street traffic.
- Upgrading **Priority Lanes** on a Bus or Tram line cuts traffic slowdown by `25%` per level (Lv 1–2 immediately available; Lv 3–4 unlocked by **Dedicated Lanes** R&D).

## 6. Crew Managers

All 4 specialists start unhired and can be assigned to the **Central Hub** or any **Line**, plus promoted Lv `1–5` (`+15%` passive power, `-10%` cooldown per level):

| Name | Title | Hire Cost | Base Passive | Active Ability (Cooldown) |
| --- | --- | ---: | --- | --- |
| **Marta Vance** | Corridor Chief | `$600` | Line: `+20%` speed · `-15%` dwell | `+80%` fleet speed & `-50%` dwell for `25s` (`70s`) |
| **Kenji Sato** | Hub Director | `$1,200` | Hub: `+30%` clear & `+25%` cap · Line: `+25%` transfer | `+100%` Hub clearing & freezes overcrowding for `20s` (`75s`) |
| **Elena Rostova** | Fleet Engineer | `$1,800` | Line: `-50%` wear & auto-repair | Repairs all stalled units + zero breakdowns for `35s` (`80s`) |
| **Devon Brooks** | Revenue Director | `$2,500` | Line: `+25%` fares · Hub: `+20%` transfer bonus | `+60%` fare yield & `2x` Interchange transfer bonus for `25s` (`85s`) |

## 7. International Gateways, Transfers & Prestige

Each city features an undeletable **International Gateway** (*Airport*, *Cruise Port*, or *Euro-Rail*). Commissioning **Lv 1** (`$2,500`) unlocks switching across all 3 cities and enables inter-city cash wires:

| Gateway Level | Upgrade Cost | Wire Transfer Limit |
| --- | ---: | ---: |
| Lv 1 | `$2,500` | `$3,000` |
| Lv 2 | `$7,500` | `$10,000` |
| Lv 3 | `$20,000` | `$30,000` |
| Lv 4 | `$60,000` | `$90,000` |
| Lv 5 | `$150,000` | `$250,000` |

**Charter Prestige** resets only the active city in exchange for permanent **Blueprints** and a permanent **`+25%` city fare tier multiplier**, while keeping all other cities, unlocked modes, vehicle models, Blueprints, R&D, and achievements.

## 8. Offline Earnings & Anti-Soft-Lock Rules

- Offline progress uses **UTC epoch timestamps** (`Date.now() - lastSavedAtMs`), capped at **12 hours**.
- **Zero offline losses:** never inflicts crisis fines, overdraft debt, Happiness drops, population/tourism loss, or breakdowns.
- Active crisis overdraft floors at **`-$5,000`**, with **`$0` Emergency Relief** and **`$0` Emergency Tow** when cash `<= $0`.
