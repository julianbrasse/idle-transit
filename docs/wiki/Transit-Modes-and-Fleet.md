# Transit Modes & Fleet

Idle Transit features **6 grounded transit modes** and **24 real-world vehicle models** (v13.1.0). Both **Research Tree → Modes & Fleet** and **Lines & Fleet** share the unified **`VehicleModelCard`** showing `Mk I–VI` progress, exact stat deltas, flat unit cost, unlock/equip actions, and switch delta pricing. Locked modes stay collapsed by default in Research.

## Transit Modes

| Mode | Infra / `100px` | Research Unlock | Default Fare | Routing & Traffic |
| --- | ---: | --- | ---: | --- |
| **Bus** | `$40` | Starter | `$4` | Road graph (Shared Priority Lanes) |
| **Tram** | `$75` | `1 BP + $1,000` | `$6` | Road graph (Shared Priority Lanes) |
| **Ferry** | `$45` | `2 BP + $2,000` | `$8` | Ocean coasts, lakes **& winding rivers** (traffic-immune) |
| **Cable Car** | `$95` | `2 BP + $2,500` | `$8` | Direct aerial span (traffic-immune) |
| **Metro** | `$185` | `4 BP + $5,000` | `$10` | Direct underground tunnel (traffic-immune) |
| **Elevated Rail** | `$140` | `6 BP + $10,000` | `$15` | Curved viaduct express (traffic-immune) |

> **Zero passive upkeep:** Operating vehicles never drains recurring cash maintenance taxes.

## Fleet Pricing & Flow

- **Flat Vehicle Pricing:** Every vehicle unit deploys at its flat listed cost (no escalating price curve per unit bought), bounded by your city's **physical Depot bay capacity** and per-line caps.
- **River & Lake Ferries (`v13.1.0`):** Ferry docks snap to **ocean coasts, lake shorelines, and riverbanks**. Ferries automatically follow winding river channels and transition seamlessly across river mouths into connected lakes.
- **Load Bars:** Live map load bars reflect each line's **effective capacity** (including Unit Capacity upgrades & `Mk` ranks).
- **Dynamic Switch Pricing:** Equipping a pricier vehicle model on an existing line charges `75%` of the price delta × number of units on that line; switching to an equal or cheaper model is **Free**.
- **Equal Headway Distribution:** Buying multiple units automatically spaces them evenly along the route, and terminus turnaround keeps vehicles moving continuously.

## Research Tree Branches

- **Operations & Engineering:** *Deep Platforms*, *Signal Priority*, *Dedicated Transitways* (unlocks Tier 3 Shared Priority Lanes), *Contactless Gates*, *Fleet Dispatch Slots* (`+2` bays/depot/lv), *Dispatch Overdrive*, *Seamless Transfers*, *Express Viaducts*, *Night-Shift Crews*, and ***Offline Vault Cap*** (`2h → 6h → 12h → 24h → Unlimited`).
- **Civic & Global Network:** *Civic Charter*, *Airspace Radar*, *Tourism Promotion*, *Inter-City Clearing*, and *Charter Expansion Yield*.

Every upgrade across Research, Vehicle `Mk` ranks, Station Level, and physical Depots uses one consistent `<UpgradeRow>` layout displaying level progress, exact `Current → Next` delta, and clear cost.
