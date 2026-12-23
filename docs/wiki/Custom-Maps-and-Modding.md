# Custom Maps & Modding

Idle Transit maps are already pure data structures (`CityDef` in `src/sim/cities.ts`), making player-designed maps a natural fit for our *Mindustry*-inspired open-source roadmap.

## `CityDef` Structure Overview

| Field | Purpose |
| --- | --- |
| `id`, `name`, `subtitle` | Unique map identifier and display text |
| `worldWidth`, `worldHeight` | Logical coordinate bounds (standard `3600×2600`) |
| `landPolygons` | Closed polygons defining islands & coastlines |
| `waterShallowPolygons` | Coastal shelf depth contours |
| `parks` | Greenbelts and forest polygons |
| `districts` | Zone polygons with `kind`, `demandDensity`, `starterUnlocked`, and `unlockCost` |
| `roads` | Connected road polylines (`local`, `avenue`, `arterial`, `highway`) |
| `bridges` | Crossings connecting two land points (`suspension`, `cable-stayed`, `arch`, `viaduct`) |
| `landmarks` | Civic attractions with proximity demand bonuses |
| `hubPos` & `gateway` | Central Interchange location and International Gateway definition |
| `starterStops`, `ferryStarterStops`, `metroStarterStop`, `elevatedStarterStop` | Default line anchor points |

## Roadmap for Player-Designed Maps

1. **Custom Map JSON Import/Export:** Load validated `.json` maps directly in-game without editing code.
2. **In-Game Visual Map Editor:** Draw islands, smooth spline roads, bridges, unlockable districts, landmarks, and waterfront gateways, with live validation for road connectivity and land placement.
3. **Community Sharing:** Share exported maps via [GitHub Discussions](https://github.com/julianbrasse/idle_transit_game/discussions) or the [Custom Map Issue Template](https://github.com/julianbrasse/idle_transit_game/issues/new?template=custom_map.yml).
