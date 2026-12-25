# Custom Maps & Modding

Idle Transit maps are pure JSON data structures (`CityDef`), and starting in **v12.0.0** you can design, validate, save, and share them visually using the standalone **[Map Studio](https://julianbrasse.github.io/idle_transit_game/map-builder.html)**.

## Using Map Studio

Open **Map Studio** from the Founding screen, **Settings & HQ → Custom Maps**, **Cities → Open Map Studio**, or directly at `./map-builder.html`:

1. **Choose a Preset:**
   - **Ski Resort Preset (*Silverpine Ski Resort*):** Landlocked alpine mountain resort rising from `450m` village terrace to `2400m` glacier summit with lake, car-free mid-station, and Euro-Rail tunnel portal.
   - **Landlocked Valley:** Continental valley map with a central lake and rail terminus.
   - **Island Preset:** Coastal archipelago with airport gateway.
2. **Edit with Interactive Tools:**
   - `Pan`, `Hub`, `Gateway` (auto-routes edge corridor to nearest map border), `Road` (`highway`/`arterial`/`avenue`/`local`), `Bridge`, `Lake` (carves water out of landlocked maps), `Land` (adds island polygons), `Elevation` (stamps altitude contour zones), `District` (supports `car-free` / `alpine-steep`), and `Landmark`.
3. **Live Validation:** Shows green **Valid map** status via the exact same `validateCustomCityDef()` engine check used on import.
4. **Save or Share:**
   - **Save Map to Idle Transit:** Saves directly to browser `localStorage` (`idle-transit.custom-maps.v1`) so it appears immediately on the Founding screen and inside **Cities**.
   - **Export / Import `.json`:** Download `.idletransit-map.json` files to back up or share with friends, and import them anytime via **Settings & HQ → Import Map (.json)** or **Cities → Import Map (.json)**.

## `CityDef` Reference

| Field | Purpose |
| --- | --- |
| `id`, `name`, `regionLabel`, `subtitle` | Unique identifier (`a-z0-9-`) and display text |
| `terrainMode` | `'island'` (ocean + land polygons) or `'landlocked'` (continuous landmass + `lakes`) |
| `worldWidth`, `worldHeight` | Logical coordinate bounds (standard `3600×2600`) |
| `landPolygons` / `lakes` | Island coastlines or carved landlocked lakes |
| `elevationZones` | Nested altitude polygons (`elevationM`) affecting contour lines & climb distance |
| `districts` | Zone polygons with `kind`, `demandDensity`, `starterUnlocked`, `unlockCost`, and optional `modeRestriction` |
| `roads` & `bridges` | Connected polylines (`local`, `avenue`, `arterial`, `highway`) and bridge spans |
| `landmarks` | Attractions with proximity demand bonuses (keep `>= 85px` clear of roads) |
| `hubPos` & `gateway` | Central Interchange and International Gateway (`airport`, `cruise-port`, `euro-rail`, `highway-bridge`) + `edgeCorridor` |

Share your favorite custom maps in [GitHub Discussions](https://github.com/julianbrasse/idle_transit_game/discussions) or via the [Custom Map Issue Template](https://github.com/julianbrasse/idle_transit_game/issues/new?template=custom_map.yml)!
