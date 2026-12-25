# Gameplay & Economy

## 1. Compounding City Upgrades (3-Stage Bottleneck)

Every city balances three coupled throughput rates (`riders/min`):

1. **Platforms (`concourseLevel`):** **`+25%` station queue capacity** and **`+8%` ticket fare yield** per level.
2. **Speed (`fleetLevel`):** Compounding **`×1.12` fleet speed** and **`-5%` station dwell time** per level (capped at `-40%`).
3. **Hub (`hubLevel`):** **`+30%` Central Hub clearing rate** and **`+5%` transfer bonus** per level on `2+` line stops.

The tightest stage is highlighted automatically as the **Bottleneck** in the Command Console.

## 2. Unified Station Level (`Lv 0–8`)

Separate Platform Boost and Interchange Level have been merged into a single **Station Level** (`Lv 0–8`):
- **`+16` platform capacity** per level.
- Automatic **`+12%` transfer bonus** per level whenever **2 or more lines** serve the station (plus `+5%` per City Hub level).

## 3. Dynamic Infrastructure & Shared Priority Lanes

- **Elevation & Distance Pricing:** New and moved corridors scale with `effectiveDistancePx = horizontalPx + climbM × 1.4` multiplied by each mode's infrastructure rate per `100px`.
- **Shared-Corridor Discount (`-45%`):** Overlapping an existing same-mode line's corridor (within `36px`) grants up to a **`45%` discount** on track construction.
- **Shared Priority Lanes (Bus & Tram):** Upgrading Priority Lanes on any surface line upgrades `city.sharedLaneLevel` across **all Bus & Tram lines** in the city:
  - `0` **Mixed Traffic** (`0%` delay cut)
  - `1` **Painted Transit Lane** (`-35%`)
  - `2` **Signal Priority** (`-70%`)
  - `3` **Separated Transitway** (`-100%` traffic-immune; requires **Dedicated Transitways** Research)
- **Dynamic Fleet & Mode Switching:** Switching a line's vehicle model charges `75%` of the positive unit price delta across its fleet (`$0` for equal/cheaper). Converting a line's mode charges the base + infrastructure + fleet delta.

## 4. Mid-Game City Depots, Schedules & Fair Upkeep

**City Depots & Maintenance** unlock after commissioning **Gateway Lv 1** or researching a **2nd transit mode**:

- **City Depot (`Lv 0–6`):** `+1` fleet unit cap per line every 2 levels, automatic repair of stalled units, and **`-8%` upkeep/lv**.
- **Per-Line Service Schedules:**
  - **All-Day:** `1.0×` speed & `1.0×` upkeep.
  - **Rush+:** `+22%` speed during Morning/Evening Rush, `+20%` upkeep.
  - **Eco:** `-28%` upkeep & gentler wear off-peak/night.
- **Fair Upkeep Guarantee:** Active maintenance is **capped at `<= 35%` of gross cash/s**, never drops `city.cash` below `$0`, and is strictly **`$0` offline**.

## 5. Exact Fare Accounting, Hold-to-Boost & Traffic

- Non-Hub stops pay fares immediately on alighting; Central Hub fares escrow into `hubPendingCash` and clear through the Hub gates.
- **Per-Mode Ticket Pricing:** Tune ticket prices per mode with demand elasticity and Happiness feedback.
- **Hold-to-Boost:** Holding Boost (or **`Space`**) ramps smoothly up to **`+100%`** base (higher with *Dispatch Overdrive*), boosting speed, Hub clearing, and fare income; sustains a **25% floor** when energy depletes.
- **Offline Progress & Pause-Safe Planning:** Monotonic UTC timestamps guard offline earnings (`2h → 6h → 12h → 24h → Unlimited` via *Offline Vault Cap* Research). Zero offline losses or upkeep. Pan, zoom, and draft freely even while **Paused**.

## 6. Staff, Gateways, Daily Contracts & Company Prestige

- **Staff:** 4 unhired specialists (*Marta Vance*, *Kenji Sato*, *Elena Rostova*, *Devon Brooks*), assignable to Hub or Line and promotable `Lv 1–5`.
- **International Gateways:** Upgrading to Lv 1 (`$2,500`) unlocks switching across all 5 built-in cities + custom maps and enables cash wires (`$3,000`–`$250,000` cap).
- **Daily Contracts:** 4 deterministic daily objectives (`Easy`, `Standard`, `Hard`, `Major`) + **Daily Sweep Bonus (`$3,500 · +4 BP`)**.
- **Whole-Company Prestige:** Requires 3+ cities with active Gateways (`Lv >= 1`) plus lifetime rider/cash thresholds; resets all cities for permanent Blueprints and **`+35%` global fares per Prestige**.
