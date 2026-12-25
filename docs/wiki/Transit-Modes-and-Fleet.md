# Transit Modes & Fleet

Idle Transit features **6 grounded transit modes** and **24 rebalanced real-world vehicle models** (v12.0.0). In the **Research Tree → Modes & Fleet**, locked modes stay collapsed by default and can be expanded or unlocked permanently with Blueprints + local cash. Every model supports permanent **`Mk I–VI`** upgrades across all cities.

## Transit Modes

| Mode | Infra / `100px` | Upkeep / `100px` | Research Unlock | Default Fare | Traffic |
| --- | ---: | ---: | --- | ---: | :---: |
| **Bus** | `$40` | `$1.5/min` | Starter | `$4` | Surface (Shared Priority Lanes) |
| **Tram** | `$75` | `$3.2/min` | `1 BP + $1,000` | `$6` | Surface (Shared Priority Lanes) |
| **Ferry** | `$45` | `$3.0/min` | `2 BP + $2,000` | `$8` | Immune (water corridors) |
| **Cable Car** | `$95` | `$4.5/min` | `2 BP + $2,500` | `$8` | Immune (aerial / alpine ridges) |
| **Metro** | `$185` | `$8.5/min` | `4 BP + $5,000` | `$10` | Immune (underground) |
| **Elevated Rail** | `$140` | `$6.0/min` | `6 BP + $10,000` | `$15` | Immune (viaduct express) |

## Fleet Balancing & Dynamic Switch Pricing (v12)

- All 24 vehicle variants were rebalanced with **higher realistic capacities** and distinct, non-dominated trade-offs across **Capacity**, **Speed**, **Max Stops**, and **Reliability**.
- **Load bars on the live map** reflect each line's **effective capacity** (including Unit Capacity upgrades & `Mk` ranks), not raw base capacity.
- **Dynamic Switch Pricing:** Equipping a pricier vehicle model on an existing line charges `75%` of the price delta × number of units on that line; switching to an equal or cheaper model is **Free**.
- **Equal Headway Distribution:** Buying multiple units automatically spaces them evenly along the route, and terminus turnaround bugs are fixed so vehicles never stall at `0`/`1`.

## Research Tree Branches

- **Operations & Engineering:** *Deep Platforms*, *Signal Priority*, *Dedicated Transitways* (unlocks Tier 3 Shared Priority Lanes), *Contactless Gates*, *Fleet Dispatch Slots*, *Dispatch Overdrive*, *Seamless Transfers*, *Express Viaducts*, *Night-Shift Crews*, and ***Offline Vault Cap*** (`2h → 6h → 12h → 24h → Unlimited`).
- **Civic & Global Network:** *Civic Charter*, *Airspace Radar*, *Tourism Promotion*, *Inter-City Clearing*, and *Charter Expansion Yield*.

Every upgrade across Research, Vehicle `Mk` ranks, City Depots, and Station Level uses one consistent `<UpgradeRow>` layout displaying level progress, exact `Current → Next` delta, and clear cost.
