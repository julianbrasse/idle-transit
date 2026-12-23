import type { Graphics } from 'pixi.js';
import { dist, pointInPolygon } from '../sim/placement';
import { getRushPhaseInfo } from '../sim/engine';
import type { CityDef, CityState, ThemeMode, Vec2 } from '../sim/types';

export interface AmbientCarAgent {
  roadPoints: Vec2[];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  warm: boolean;
}

export interface AmbientPersonAgent {
  kind: 'resident' | 'tourist';
  x: number;
  y: number;
  homePos: Vec2;
  targetPos: Vec2;
  speed: number;
  waitSec: number;
}

export interface AmbientBoatAgent {
  path: Vec2[];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isOnAnyLand(def: CityDef, pt: Vec2): boolean {
  for (const poly of def.landPolygons) {
    if (pointInPolygon(pt, poly)) return true;
  }
  return false;
}

function pickRandomInDistrict(
  def: CityDef,
  kinds: string[],
  rand: () => number
): Vec2 {
  const pool = def.districts.filter((d) => kinds.includes(d.kind));
  const distDef = pool[Math.floor(rand() * pool.length)] ?? def.districts[0];
  const minX = Math.min(...distDef.polygon.map((p) => p.x));
  const maxX = Math.max(...distDef.polygon.map((p) => p.x));
  const minY = Math.min(...distDef.polygon.map((p) => p.y));
  const maxY = Math.max(...distDef.polygon.map((p) => p.y));
  for (let attempt = 0; attempt < 18; attempt++) {
    const candidate = {
      x: minX + rand() * (maxX - minX),
      y: minY + rand() * (maxY - minY),
    };
    if (isOnAnyLand(def, candidate)) return candidate;
  }
  return { ...distDef.labelPos };
}

export class AmbientAgentSystem {
  private cars: AmbientCarAgent[] = [];
  private people: AmbientPersonAgent[] = [];
  private boats: AmbientBoatAgent[] = [];
  private rand: () => number = seededRand(1337);
  private cityDef: CityDef | null = null;

  public reset(def: CityDef, seed = 9001): void {
    this.cityDef = def;
    this.rand = seededRand(seed);
    this.cars = [];
    this.people = [];
    this.boats = [];

    // 1. Pre-seed right-hand-lane car pool (up to 75 active depending on trafficIndex)
    const majorRoads = def.roads.filter((r) => r.tier === 'highway' || r.tier === 'arterial');
    const allCarRoads = def.roads.filter((r) => r.tier !== 'local');
    const carPool = [...majorRoads, ...majorRoads, ...allCarRoads];
    for (let i = 0; i < 75; i++) {
      const r = carPool[Math.floor(this.rand() * carPool.length)];
      if (!r || r.points.length < 2) continue;
      this.cars.push({
        roadPoints: r.points,
        segIdx: Math.floor(this.rand() * Math.max(1, r.points.length - 1)),
        t: this.rand(),
        dir: this.rand() < 0.5 ? 1 : -1,
        speed: 38 + this.rand() * 34,
        warm: this.rand() < 0.55,
      });
    }

    // 2. Pre-seed resident dot agents (blue, up to 95 scaling with population)
    for (let i = 0; i < 95; i++) {
      const home = pickRandomInDistrict(def, ['residential', 'campus', 'historic', 'market'], this.rand);
      const target = pickRandomInDistrict(def, ['core', 'market', 'campus'], this.rand);
      this.people.push({
        kind: 'resident',
        x: home.x,
        y: home.y,
        homePos: home,
        targetPos: target,
        speed: 18 + this.rand() * 14,
        waitSec: this.rand() * 2,
      });
    }

    // 3. Pre-seed tourist dot agents (yellow, up to 55 scaling with tourismIndex)
    for (let i = 0; i < 55; i++) {
      const start = this.pickTouristPoi(def, null);
      const next = this.pickTouristPoi(def, null);
      this.people.push({
        kind: 'tourist',
        x: start.x + (this.rand() - 0.5) * 40,
        y: start.y + (this.rand() - 0.5) * 40,
        homePos: start,
        targetPos: next,
        speed: 15 + this.rand() * 12,
        waitSec: this.rand() * 3,
      });
    }

    // 4. Harbor ambient boats on open water segments avoiding land polygons
    for (let attempt = 0; attempt < 36 && this.boats.length < 7; attempt++) {
      const x1 = 120 + this.rand() * (def.worldWidth - 240);
      const y1 = 120 + this.rand() * (def.worldHeight - 240);
      const ang = this.rand() * Math.PI * 2;
      const len = 260 + this.rand() * 360;
      const x2 = x1 + Math.cos(ang) * len;
      const y2 = y1 + Math.sin(ang) * len;
      let clear = true;
      for (let s = 0; s <= 10; s++) {
        const p = { x: x1 + (x2 - x1) * (s / 10), y: y1 + (y2 - y1) * (s / 10) };
        if (p.x < 40 || p.x > def.worldWidth - 40 || p.y < 40 || p.y > def.worldHeight - 40 || isOnAnyLand(def, p)) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      this.boats.push({
        path: [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ],
        segIdx: 0,
        t: this.rand(),
        dir: this.rand() < 0.5 ? 1 : -1,
        speed: 18 + this.rand() * 14,
      });
    }
  }

  private pickTouristPoi(def: CityDef, city: CityState | null): Vec2 {
    const pois: Vec2[] = [];
    if (def.gateway?.pos) {
      pois.push(def.gateway.pos, def.gateway.pos);
    }
    for (const lm of def.landmarks) pois.push(lm.pos, lm.pos);
    for (const pk of def.parks) {
      if (pk.polygon.length > 0) {
        const cx = pk.polygon.reduce((s, p) => s + p.x, 0) / pk.polygon.length;
        const cy = pk.polygon.reduce((s, p) => s + p.y, 0) / pk.polygon.length;
        pois.push({ x: cx, y: cy });
      }
    }
    if (city) {
      for (const st of city.stations) {
        if (st.isHub || st.isInternationalGateway) pois.push(st.pos);
      }
    }
    if (pois.length === 0) return { ...def.hubPos };
    const pick = pois[Math.floor(this.rand() * pois.length)];
    return {
      x: pick.x + (this.rand() - 0.5) * 44,
      y: pick.y + (this.rand() - 0.5) * 44,
    };
  }

  private pickResidentTarget(def: CityDef, city: CityState, homePos: Vec2): Vec2 {
    const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
    const r = this.rand();
    if (rush.phase === 'morning-rush') {
      if (r < 0.45 && city.stations.length > 0) {
        return { ...city.stations[Math.floor(this.rand() * city.stations.length)].pos };
      }
      if (r < 0.75) return pickRandomInDistrict(def, ['core', 'market'], this.rand);
      return { ...def.hubPos };
    }
    if (rush.phase === 'evening-rush') {
      if (r < 0.55) return { ...homePos };
      if (r < 0.8 && city.stations.length > 0) {
        return { ...city.stations[Math.floor(this.rand() * city.stations.length)].pos };
      }
      return pickRandomInDistrict(def, ['residential', 'historic'], this.rand);
    }
    // Midday / dawn / night: local drift near stations & districts
    if (r < 0.4 && city.stations.length > 0) {
      return { ...city.stations[Math.floor(this.rand() * city.stations.length)].pos };
    }
    return {
      x: homePos.x + (this.rand() - 0.5) * 260,
      y: homePos.y + (this.rand() - 0.5) * 260,
    };
  }

  public updateAndDraw(
    g: Graphics,
    city: CityState,
    dt: number,
    theme: ThemeMode,
    pal: { carWarm: number; carCool: number; roadDash: number }
  ): void {
    const def = this.cityDef;
    if (!def) return;
    g.clear();

    const traffic = Math.max(0, Math.min(100, city.trafficIndex ?? 45));
    const activeCars = Math.min(this.cars.length, Math.max(18, Math.round(18 + (traffic / 100) * 57)));

    const pop = city.population ?? 120000;
    const activeResidents = Math.min(95, Math.max(25, Math.round(25 + ((pop - 100000) / 350000) * 70)));

    const tourism = Math.max(0, Math.min(100, city.tourismIndex ?? 25));
    const gwLvl = city.gatewayLevel ?? 0;
    const activeTourists = Math.min(55, Math.max(8, Math.round(8 + (tourism / 100) * 32 + gwLvl * 3)));

    const isDark = theme === 'dark';

    // 1. Ambient harbor boats
    for (const boat of this.boats) {
      const a = boat.path[0];
      const b = boat.path[1];
      const len = Math.max(1, dist(a, b));
      boat.t += ((boat.speed * dt) / len) * boat.dir;
      if (boat.t >= 1) {
        boat.t = 1;
        boat.dir = -1;
      } else if (boat.t <= 0) {
        boat.t = 0;
        boat.dir = 1;
      }
      const x = a.x + (b.x - a.x) * boat.t;
      const y = a.y + (b.y - a.y) * boat.t;
      const ang = Math.atan2(b.y - a.y, b.x - a.x) + (boat.dir === -1 ? Math.PI : 0);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const xf = (lx: number, ly: number): [number, number] => [x + lx * cos - ly * sin, y + lx * sin + ly * cos];
      g.beginPath();
      g.moveTo(...xf(-6, 0)).lineTo(...xf(-18, -7));
      g.moveTo(...xf(-6, 0)).lineTo(...xf(-18, 7));
      g.stroke({ width: 1.5, color: 0xbae6fd, alpha: 0.35, cap: 'round' });
      g.beginPath();
      g.poly([...xf(-7, -3), ...xf(4, -3), ...xf(9, 0), ...xf(4, 3), ...xf(-7, 3)], true);
      g.fill(isDark ? 0xe2e8f0 : 0xffffff);
      g.stroke({ width: 1.2, color: 0x0284c7, alpha: 0.65 });
    }

    // 2. Right-hand-lane ambient cars (+3.8px right of road centerline)
    const speedFactor = traffic > 75 ? 0.65 : traffic > 55 ? 0.85 : 1.05;
    for (let i = 0; i < activeCars; i++) {
      const car = this.cars[i];
      if (car.roadPoints.length < 2) continue;
      const a = car.roadPoints[car.segIdx];
      const b = car.roadPoints[car.segIdx + 1];
      const segLen = Math.max(1, dist(a, b));
      car.t += ((car.speed * speedFactor * dt) / segLen) * car.dir;
      if (car.t >= 1) {
        if (car.segIdx + 1 < car.roadPoints.length - 1) {
          car.segIdx += 1;
          car.t -= 1;
        } else {
          car.t = 1;
          car.dir = -1;
        }
      } else if (car.t <= 0) {
        if (car.segIdx > 0) {
          car.segIdx -= 1;
          car.t += 1;
        } else {
          car.t = 0;
          car.dir = 1;
        }
      }
      const p0 = car.roadPoints[car.segIdx];
      const p1 = car.roadPoints[car.segIdx + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const tx = (dx / len) * car.dir;
      const ty = (dy / len) * car.dir;
      // Right-hand lane offset: (-ty, tx) * 3.8
      const cx = p0.x + dx * car.t - ty * 3.8;
      const cy = p0.y + dy * car.t + tx * 3.8;
      const cos = tx;
      const sin = ty;
      const xf = (lx: number, ly: number): [number, number] => [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos];

      // Car body silhouette
      g.beginPath();
      g.poly([...xf(-4.2, -2.2), ...xf(4.2, -2.2), ...xf(4.2, 2.2), ...xf(-4.2, 2.2)], true);
      g.fill(car.warm ? pal.carWarm : pal.carCool);
      // Windshield
      g.beginPath();
      g.poly([...xf(0.6, -1.6), ...xf(2.8, -1.5), ...xf(2.8, 1.5), ...xf(0.6, 1.6)], true);
      g.fill(0x0f172a);
      // Headlight & brake light dots
      g.beginPath();
      g.circle(...xf(4.4, -1.3), 1.0);
      g.circle(...xf(4.4, 1.3), 1.0);
      g.fill(isDark ? 0xfef08a : 0xffffff);
      g.beginPath();
      g.circle(...xf(-4.4, 0), 0.9);
      g.fill({ color: 0xef4444, alpha: isDark ? 0.72 : 0.45 });
    }

    // 3. Living resident (blue) & tourist (yellow) dot agents
    const resColor = isDark ? 0x38bdf8 : 0x2563eb;
    const tourColor = isDark ? 0xfacc15 : 0xd97706;
    let resCount = 0;
    let tourCount = 0;

    for (const p of this.people) {
      if (p.kind === 'resident') {
        if (resCount >= activeResidents) continue;
        resCount += 1;
      } else {
        if (tourCount >= activeTourists) continue;
        tourCount += 1;
      }

      if (p.waitSec > 0) {
        p.waitSec -= dt;
      } else {
        const dx = p.targetPos.x - p.x;
        const dy = p.targetPos.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 10) {
          p.waitSec = 0.8 + this.rand() * 2.4;
          p.targetPos =
            p.kind === 'resident'
              ? this.pickResidentTarget(def, city, p.homePos)
              : this.pickTouristPoi(def, city);
        } else {
          const step = Math.min(d, p.speed * dt);
          p.x += (dx / d) * step;
          p.y += (dy / d) * step;
        }
      }

      // People stay strictly as crisp readable dots
      g.beginPath();
      g.circle(p.x, p.y, p.kind === 'tourist' ? 3.2 : 2.7);
      g.fill({
        color: p.kind === 'tourist' ? tourColor : resColor,
        alpha: isDark ? 0.86 : 0.78,
      });
    }
  }
}
