# Cities & Maps

Idle Transit includes **5 built-in `3600×2600` persistent cities** (4 coastal islands + 1 landlocked alpine valley) plus full support for **custom player-built maps** created in the standalone [Map Studio](https://julianbrasse.github.io/idle_transit_game/map-builder.html).

Every built-in city features **7 larger districts** (2 starter unlocked + 5 charter-unlockable priced `$600`–`$9,500`), **6 landmarks** placed `>= 85px` clear of roads, and an undeletable **International Gateway** with **animated vehicles traveling all the way to the map edge**.

## 1. Vespera Bay (Island)
- **Biome:** Oceanic Coastal Estuary
- **International Gateway:** **Vespera Intl Airport** (`airport`, `$2,500` Lv 1) — animated jetliner takeoff/approach corridor eastward.
- **Terrain Restrictions:** *West Botanic* (`alpine-steep` · No Tram), *Harbor Isle* (`car-free` · No Bus, local lanes only).

## 2. Aurelia Crossing (Island)
- **Biome:** Grand Canal Lagoon (Venetian sandstone & terracotta)
- **International Gateway:** **Aurelia Cruise Port** (`cruise-port`, `$2,500` Lv 1) — animated cruise ship sailing to/from the southern sea edge with wake.
- **Terrain Restrictions:** *Delta Quarter* (`car-free` · No Bus), *University Hill* (`alpine-steep` · No Tram).

## 3. Montclair Basin (Island)
- **Biome:** Swiss Alpine Horseshoe Lake (glacial sapphire lake & conifer slopes)
- **International Gateway:** **Montclair Euro-Rail** (`euro-rail`, `$2,500` Lv 1) — permanent viaduct & animated 3-car express train running to the eastern map edge.
- **Terrain Restrictions:** *Chapel Islet* (`car-free` · No Bus), *Glacier Ridge* (`alpine-steep` · No Tram).

## 4. Solara Peninsula (Island)
- **Biome:** Volcanic Headland & Reef Archipelago
- **International Gateway:** **Solara Intl Airport** (`airport`, `$2,500` Lv 1) — animated jetliner corridor eastward.
- **Terrain Restrictions:** *Lighthouse Cay* (`car-free` · No Bus), *Suncrest Mesa* (`no-elevated` · No Elevated Rail).

## 5. Valenbrook Valley (Landlocked — New in v12!)
- **Biome:** Continuous Continental Alpine Valley (`terrainMode: 'landlocked'`) with a carved central lake (`VB_VALLEY_LAKE`) and nested elevation contours rising to *Hochgrat Ridge* (`1250m`).
- **International Gateway:** **Valenbrook Central Rail** (`euro-rail`, `$2,500` Lv 1) — permanent rail line & animated 3-car train exiting to `x = 3600`.
- **Terrain Restrictions:** *Timber Village* (`car-free` · No Bus, local roads only), *Hochgrat Ridge* (`alpine-steep` · No Tram, steep elevation climb favors Cable Car).

## Elevation & Contours
- Toggle fine nested altitude contour lines anytime inside **Settings & HQ → Contours On/Off**.
- Climbing between elevation zones adds `climbM × 1.4 px` equivalent effective distance to routes — making steep corridors slower and more expensive to build unless served by Cable Cars or well-planned valley switchbacks.
