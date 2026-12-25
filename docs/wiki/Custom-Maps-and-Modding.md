# Custom Maps & Modding

Idle Transit maps are pure JSON data structures (`CityDef`), and you can design, validate, save, and share them visually using the standalone **[Map Studio](https://julianbrasse.github.io/idle_transit_game/map-builder.html)**.

## Using Map Studio

Open **Map Studio** from the Founding screen, **Settings & HQ → Custom Maps**, **Cities → Open Map Studio**, or directly at `./map-builder.html`:

1. **Choose a Preset or Built-in Template (`v0.8.0`):**
   - **Clone any of the 5 built-in cities** (*Vespera Bay*, *Aurelia Crossing*, *Montclair Basin*, *Solara Peninsula*, *Valenbrook Valley*) as an editable `(Remix)` map!
   - **Silverpine Valley (`4000×2800` Landlocked):** Winding rivers feeding a central glacial lake, forested banks, car-free *Chalet Terrace*, and an eastern Euro-Rail corridor.
   - **Landlocked Valley:** Continental valley map with a central lake and rail terminus.
   - **Island Preset:** Coastal archipelago with airport gateway.
2. **Edit with Interactive Tools:**
   - `Pan`, `Hub`, `Gateway` (auto-routes edge corridor to nearest map border), `Road` (`highway`/`arterial`/`avenue`/`local`), `Bridge`, `River` (carves winding navigable waterways that seamlessly merge with lakes!), `Lake` (carves water out of landlocked maps), `Land` (adds island polygons), `District` (supports `car-free` / `alpine-steep` / `no-metro` / `no-elevated`), and `Landmark`.
3. **Live Validation:** Shows green **Valid map** status via the exact same `validateCustomCityDef()` engine check used on import.
4. **Save or Share:**
   - **Save Map to Idle Transit:** Saves directly to browser `localStorage` (`idle-transit.custom-maps.v1`) so it appears immediately on the Founding screen and inside **Cities**.
   - **Export / Import `.json`:** Download `.idletransit-map.json` files to back up or share with friends, and import them anytime via **Settings & HQ → Import Map (.json)** or **Cities → Import Map (.json)**.

## `CityDef` Reference

| Field | Purpose |
| --- | --- |
| `id`, `name`, `regionLabel`, `subtitle` | Unique identifier (`a-z0-9-`) and display text |
| `terrainMode` | `'island'` (ocean + land polygons) or `'landlocked'` (continuous landmass + `lakes` & `rivers`) |
| `worldWidth`, `worldHeight` | Logical coordinate bounds (e.g. `3600×2600` or `4400×3200`) |
| `landPolygons` / `lakes` | Island coastlines or carved landlocked lakes |
| `rivers` | Winding navigable river polylines (`id`, `name`, `width`, `points`, optional `extendsPastEdges`) — merge seamlessly with overlapping lakes and support **river ferries** |
| `districts` | Non-overlapping zone polygons with `kind`, `demandDensity`, `starterUnlocked`, `unlockCost`, `adjacentDistrictIds`, and optional `modeRestriction` |
| `roads` & `bridges` | Connected polylines (`local`, `avenue`, `arterial`, `highway`) and bridge spans |
| `landmarks` | Attractions with proximity demand bonuses (keep `>= 85px` clear of roads) |
| `hubPos` & `gateway` | Central Interchange and International Gateway (`airport`, `cruise-port`, `euro-rail`, `highway-bridge`) + `edgeCorridor` |

Share your favorite custom maps in [GitHub Discussions](https://github.com/julianbrasse/idle_transit_game/discussions) or via the [Custom Map Issue Template](https://github.com/julianbrasse/idle_transit_game/issues/new?template=custom_map.yml)!
