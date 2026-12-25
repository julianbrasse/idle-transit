import type { Graphics } from 'pixi.js';
import { getRushPhaseInfo } from '../sim/engine';
import { dist, findDistrictAt, isPointInRiver, pointInPolygon } from '../sim/placement';
import { getCityRoadGraph, type RoadGraph } from '../sim/roadGraph';
import type { CityDef, CityState, DistrictDef, ThemeMode, Vec2 } from '../sim/types';

export interface BuildingLot {
  pos: Vec2;
  curbPos: Vec2;
  districtKind: DistrictDef['kind'];
  isCarFree: boolean;
}

export interface AmbientCarAgent {
  fromNode: number;
  toNode: number;
  t: number;
  speed: number;
  warm: boolean;
}

type PersonState = 'indoors' | 'to-curb' | 'walking' | 'driving' | 'to-building';

export interface AmbientPersonAgent {
  kind: 'resident' | 'tourist';
  state: PersonState;
  stateTimer: number;
  homeIdx: number;
  curBuildingIdx: number;
  targetBuildingIdx: number | null;
  targetPos: Vec2;
  fromNode: number;
  toNode: number;
  stepsRemaining: number;
  t: number;
  side: 1 | -1;
  walkSpeed: number;
  carSpeed: number;
  carWarm: boolean;
  pos: Vec2;
}

export interface AmbientBoatAgent {
  path: Vec2[];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
}

/** Single uniform dot radius for every person (indoors, walking, entering/exiting buildings). */
export const PERSON_DOT_RADIUS = 1.9;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isOnAnyLand(def: CityDef, pt: Vec2): boolean {
  if (isPointInRiver(def, pt, 12)) return false;
  if (def.lakes?.some((lake) => lake.length >= 3 && pointInPolygon(pt, lake))) {
    return false;
  }
  if (def.terrainMode === 'landlocked') {
    return pt.x >= 0 && pt.x <= def.worldWidth && pt.y >= 0 && pt.y <= def.worldHeight;
  }
  for (const poly of def.landPolygons) {
    if (pointInPolygon(pt, poly)) return true;
  }
  return false;
}

function isCarFreePoint(def: CityDef, pt: Vec2): boolean {
  return findDistrictAt(def, pt)?.modeRestriction === 'car-free';
}

export class AmbientAgentSystem {
  private cars: AmbientCarAgent[] = [];
  private people: AmbientPersonAgent[] = [];
  private boats: AmbientBoatAgent[] = [];
  private buildings: BuildingLot[] = [];
  private homeIndices: number[] = [];
  private workIndices: number[] = [];
  private rand: () => number = seededRand(1337);
  private cityDef: CityDef | null = null;
  private graph: RoadGraph | null = null;
  private carAdj: Array<Array<{ to: number; isBridge?: boolean }>> = [];
  private carNodes: number[] = [];
  private walkNodes: number[] = [];

  private findNearestNode(pos: Vec2, allowCarOnly = false): number {
    const g = this.graph;
    if (!g) return 0;
    const pool = allowCarOnly ? this.carNodes : this.walkNodes;
    if (pool.length === 0) return 0;
    let best = pool[0];
    let bestD = Infinity;
    for (const id of pool) {
      const n = g.nodes[id];
      const d = Math.hypot(n.x - pos.x, n.y - pos.y);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  private pickNextEdge(
    fromNode: number,
    prevNode: number,
    preferPos: Vec2 | null,
    useCarAdj: boolean
  ): number {
    const g = this.graph;
    if (!g) return fromNode;
    const list = useCarAdj ? this.carAdj[fromNode] : g.adj[fromNode];
    if (!list || list.length === 0) return fromNode;
    const candidates = list.length > 1 ? list.filter((e) => e.to !== prevNode) : list;
    if (preferPos && candidates.length > 1 && this.rand() < 0.78) {
      const curNode = g.nodes[fromNode];
      const curD = Math.hypot(preferPos.x - curNode.x, preferPos.y - curNode.y);
      let best = candidates[0].to;
      let bestScore = Infinity;
      for (const e of candidates) {
        const n = g.nodes[e.to];
        const nd = Math.hypot(preferPos.x - n.x, preferPos.y - n.y);
        const jitter = (this.rand() - 0.5) * 85;
        if (nd + jitter < bestScore && nd <= curD + 240) {
          bestScore = nd + jitter;
          best = e.to;
        }
      }
      return best;
    }
    return candidates[Math.floor(this.rand() * candidates.length)].to;
  }

  public reset(def: CityDef, seed = 9001, buildings: BuildingLot[] = []): void {
    this.cityDef = def;
    this.graph = getCityRoadGraph(def);
    this.rand = seededRand(seed);
    this.cars = [];
    this.people = [];
    this.boats = [];
    this.buildings = buildings;
    this.homeIndices = [];
    this.workIndices = [];
    this.carAdj = [];
    this.carNodes = [];
    this.walkNodes = [];

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.districtKind === 'residential' || b.districtKind === 'historic') {
        this.homeIndices.push(i);
      }
      if (b.districtKind === 'core' || b.districtKind === 'market' || b.districtKind === 'campus' || b.districtKind === 'industrial') {
        this.workIndices.push(i);
      }
    }
    if (this.homeIndices.length === 0) {
      this.homeIndices = buildings.map((_, i) => i);
    }
    if (this.workIndices.length === 0) {
      this.workIndices = buildings.map((_, i) => i);
    }

    const g = this.graph;
    for (let i = 0; i < g.nodes.length; i++) {
      const edges = g.adj[i] ?? [];
      if (edges.length > 0) this.walkNodes.push(i);
      const a = g.nodes[i];
      const allowed = edges.filter((e) => {
        const b = g.nodes[e.to];
        if (!b) return false;
        const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
        return !isCarFreePoint(def, a) && !isCarFreePoint(def, b) && !isCarFreePoint(def, mid);
      });
      this.carAdj.push(allowed);
      if (allowed.length > 0) this.carNodes.push(i);
    }

    // 1. Background through-traffic cars (strictly excluded from car-free districts!)
    if (this.carNodes.length > 0) {
      for (let i = 0; i < 62; i++) {
        const fromNode = this.carNodes[Math.floor(this.rand() * this.carNodes.length)];
        const edges = this.carAdj[fromNode];
        const toNode = edges[Math.floor(this.rand() * edges.length)].to;
        this.cars.push({
          fromNode,
          toNode,
          t: this.rand(),
          speed: 38 + this.rand() * 34,
          warm: this.rand() < 0.55,
        });
      }
    }

    // 2. Commuters & Tourists with real home <-> work <-> airport <-> car <-> indoors lifecycle
    if (this.walkNodes.length > 0) {
      const spawnPerson = (kind: 'resident' | 'tourist'): AmbientPersonAgent => {
        const homeIdx =
          this.buildings.length > 0
            ? this.homeIndices[Math.floor(this.rand() * this.homeIndices.length)]
            : -1;
        const homeB = homeIdx >= 0 ? this.buildings[homeIdx] : null;
        const startNode = homeB
          ? this.findNearestNode(homeB.curbPos, false)
          : this.walkNodes[Math.floor(this.rand() * this.walkNodes.length)];
        const edges = g.adj[startNode];
        const toNode = edges[Math.floor(this.rand() * edges.length)].to;
        const startState: PersonState =
          homeB && this.rand() < 0.32 ? 'indoors' : 'walking';
        const nodePos = g.nodes[startNode];
        return {
          kind,
          state: startState,
          stateTimer: startState === 'indoors' ? this.rand() * 6 : 0,
          homeIdx,
          curBuildingIdx: homeIdx,
          targetBuildingIdx: null,
          targetPos: def.hubPos,
          fromNode: startNode,
          toNode,
          stepsRemaining: 2 + Math.floor(this.rand() * 6),
          t: this.rand(),
          side: this.rand() < 0.5 ? 1 : -1,
          walkSpeed: kind === 'tourist' ? 16 + this.rand() * 10 : 19 + this.rand() * 13,
          carSpeed: 40 + this.rand() * 26,
          carWarm: this.rand() < 0.55,
          pos: startState === 'indoors' && homeB ? { ...homeB.pos } : { ...nodePos },
        };
      };

      for (let i = 0; i < 120; i++) {
        this.people.push(spawnPerson('resident'));
      }
      for (let i = 0; i < 65; i++) {
        this.people.push(spawnPerson('tourist'));
      }
    }

    // 3. Harbor ambient boats on open water segments avoiding land polygons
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
        if (
          p.x < 40 ||
          p.x > def.worldWidth - 40 ||
          p.y < 40 ||
          p.y > def.worldHeight - 40 ||
          isOnAnyLand(def, p)
        ) {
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

  private chooseDestination(
    p: AmbientPersonAgent,
    def: CityDef,
    city: CityState
  ): { targetPos: Vec2; targetBuildingIdx: number | null; useCar: boolean } {
    const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
    const curB = p.curBuildingIdx >= 0 ? this.buildings[p.curBuildingIdx] : null;
    const isAtHome = p.curBuildingIdx === p.homeIdx;

    if (p.kind === 'tourist') {
      // Tourists circulate between Airport/Gateway, Landmarks, and Stations
      const roll = this.rand();
      let dest: Vec2 = def.gateway.pos;
      let bIdx: number | null = null;
      if (roll < 0.3) {
        dest = def.gateway.pos;
      } else if (roll < 0.68 && def.landmarks.length > 0) {
        dest = def.landmarks[Math.floor(this.rand() * def.landmarks.length)].pos;
      } else if (city.stations.length > 0 && roll < 0.88) {
        const st = city.stations[Math.floor(this.rand() * city.stations.length)];
        dest = st.roadSnapPos ?? st.pos;
      } else if (this.workIndices.length > 0) {
        bIdx = this.workIndices[Math.floor(this.rand() * this.workIndices.length)];
        dest = this.buildings[bIdx].curbPos;
      }
      const inCarFree = curB ? curB.isCarFree : isCarFreePoint(def, p.pos);
      const destCarFree = isCarFreePoint(def, dest);
      const useCar = !inCarFree && !destCarFree && this.carNodes.length > 0 && this.rand() < 0.25;
      return { targetPos: dest, targetBuildingIdx: bIdx, useCar };
    }

    // Resident schedule: morning rush -> work/station; evening rush -> home; else mix
    let bIdx: number | null = null;
    let dest: Vec2 = def.hubPos;
    if (rush.phase === 'morning-rush' || (rush.phase === 'midday' && isAtHome)) {
      if (city.stations.length > 0 && this.rand() < 0.38) {
        const st = city.stations[Math.floor(this.rand() * city.stations.length)];
        dest = st.roadSnapPos ?? st.pos;
      } else if (this.workIndices.length > 0) {
        bIdx = this.workIndices[Math.floor(this.rand() * this.workIndices.length)];
        dest = this.buildings[bIdx].curbPos;
      }
    } else if (rush.phase === 'evening-rush' || rush.phase === 'night') {
      if (p.homeIdx >= 0 && this.buildings[p.homeIdx]) {
        bIdx = p.homeIdx;
        dest = this.buildings[p.homeIdx].curbPos;
      }
    } else if (this.buildings.length > 0) {
      bIdx = Math.floor(this.rand() * this.buildings.length);
      dest = this.buildings[bIdx].curbPos;
    }

    const inCarFree = curB ? curB.isCarFree : isCarFreePoint(def, p.pos);
    const destCarFree = isCarFreePoint(def, dest);
    const distMeters = Math.hypot(dest.x - p.pos.x, dest.y - p.pos.y);
    const useCar =
      !inCarFree &&
      !destCarFree &&
      distMeters > 260 &&
      this.carNodes.length > 0 &&
      this.rand() < 0.35;
    return { targetPos: dest, targetBuildingIdx: bIdx, useCar };
  }

  private drawCarShape(
    g: Graphics,
    cx: number,
    cy: number,
    tx: number,
    ty: number,
    warm: boolean,
    isDark: boolean,
    pal: { carWarm: number; carCool: number }
  ): void {
    const xf = (lx: number, ly: number): [number, number] => [cx + lx * tx - ly * ty, cy + lx * ty + ly * tx];
    g.beginPath();
    g.poly([...xf(-4.2, -2.2), ...xf(4.2, -2.2), ...xf(4.2, 2.2), ...xf(-4.2, 2.2)], true);
    g.fill(warm ? pal.carWarm : pal.carCool);
    g.beginPath();
    g.poly([...xf(0.6, -1.6), ...xf(2.8, -1.5), ...xf(2.8, 1.5), ...xf(0.6, 1.6)], true);
    g.fill(0x0f172a);
    g.beginPath();
    g.circle(...xf(4.4, -1.3), 1.0);
    g.circle(...xf(4.4, 1.3), 1.0);
    g.fill(isDark ? 0xfef08a : 0xffffff);
    g.beginPath();
    g.circle(...xf(-4.4, 0), 0.9);
    g.fill({ color: 0xef4444, alpha: isDark ? 0.72 : 0.45 });
  }

  public updateAndDraw(
    g: Graphics,
    city: CityState,
    dt: number,
    theme: ThemeMode,
    pal: { carWarm: number; carCool: number; roadDash: number }
  ): void {
    const def = this.cityDef;
    const graph = this.graph;
    if (!def || !graph) return;
    g.clear();

    const traffic = Math.max(0, Math.min(100, city.trafficIndex ?? 45));
    const activeCars = Math.min(this.cars.length, Math.max(12, Math.round(12 + (traffic / 100) * 50)));

    const pop = city.population ?? 120000;
    const activeResidents = Math.min(120, Math.max(36, Math.round(36 + ((pop - 100000) / 350000) * 84)));

    const tourism = Math.max(0, Math.min(100, city.tourismIndex ?? 25));
    const gwLvl = city.gatewayLevel ?? 0;
    const activeTourists = Math.min(65, Math.max(12, Math.round(12 + (tourism / 100) * 38 + gwLvl * 4)));

    const isDark = theme === 'dark';
    const speedFactor = traffic > 75 ? 0.65 : traffic > 55 ? 0.85 : 1.05;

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

    // 2. Background through-traffic cars (strictly excluded from car-free districts)
    for (let i = 0; i < activeCars; i++) {
      const car = this.cars[i];
      const a = graph.nodes[car.fromNode];
      const b = graph.nodes[car.toNode];
      if (!a || !b) continue;
      const segLen = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      car.t += (car.speed * speedFactor * dt) / segLen;
      if (car.t >= 1) {
        const next = this.pickNextEdge(car.toNode, car.fromNode, null, true);
        car.fromNode = car.toNode;
        car.toNode = next;
        car.t = car.t - Math.floor(car.t);
      }
      const p0 = graph.nodes[car.fromNode];
      const p1 = graph.nodes[car.toNode];
      if (!p0 || !p1) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const tx = dx / len;
      const ty = dy / len;
      const cx = p0.x + dx * car.t - ty * 3.8;
      const cy = p0.y + dy * car.t + tx * 3.8;
      this.drawCarShape(g, cx, cy, tx, ty, car.warm, isDark, pal);
    }

    // 3. Living Residents & Tourists (uniform PERSON_DOT_RADIUS everywhere: indoors, walking, entering/exiting!)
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

      if (p.state === 'indoors') {
        p.stateTimer -= dt;
        const curB = p.curBuildingIdx >= 0 ? this.buildings[p.curBuildingIdx] : null;
        if (curB) {
          p.pos = curB.pos;
          g.beginPath();
          g.circle(curB.pos.x, curB.pos.y, PERSON_DOT_RADIUS);
          g.fill({
            color: p.kind === 'tourist' ? tourColor : resColor,
            alpha: isDark ? 0.62 : 0.48,
          });
        }
        if (p.stateTimer <= 0) {
          const dest = this.chooseDestination(p, def, city);
          p.targetPos = dest.targetPos;
          p.targetBuildingIdx = dest.targetBuildingIdx;
          if (curB) {
            p.state = 'to-curb';
            p.t = 0;
            // Temporarily store intended car mode inside stepsRemaining negative flag? Simpler: check after arriving at curb.
          } else {
            p.state = dest.useCar ? 'driving' : 'walking';
            p.stepsRemaining = 3 + Math.floor(this.rand() * 5);
            const node = this.findNearestNode(p.pos, dest.useCar);
            p.fromNode = node;
            p.toNode = this.pickNextEdge(node, node, p.targetPos, dest.useCar);
            p.t = 0;
          }
        }
        continue;
      }

      if (p.state === 'to-curb') {
        const curB = p.curBuildingIdx >= 0 ? this.buildings[p.curBuildingIdx] : null;
        if (!curB) {
          p.state = 'walking';
          continue;
        }
        const d = Math.max(1, dist(curB.pos, curB.curbPos));
        p.t += (p.walkSpeed * dt) / d;
        const f = Math.min(1, p.t);
        p.pos = {
          x: curB.pos.x + (curB.curbPos.x - curB.pos.x) * f,
          y: curB.pos.y + (curB.curbPos.y - curB.pos.y) * f,
        };
        if (p.t >= 1) {
          const inCarFree = curB.isCarFree;
          const destCarFree = isCarFreePoint(def, p.targetPos);
          const tripDist = dist(p.pos, p.targetPos);
          const useCar =
            !inCarFree &&
            !destCarFree &&
            tripDist > 260 &&
            this.carNodes.length > 0 &&
            this.rand() < (p.kind === 'resident' ? 0.36 : 0.22);
          p.state = useCar ? 'driving' : 'walking';
          p.fromNode = this.findNearestNode(curB.curbPos, useCar);
          p.toNode = this.pickNextEdge(p.fromNode, p.fromNode, p.targetPos, useCar);
          p.stepsRemaining = 3 + Math.floor(this.rand() * 6);
          p.t = 0;
        }
        g.beginPath();
        g.circle(p.pos.x, p.pos.y, PERSON_DOT_RADIUS);
        g.fill({ color: p.kind === 'tourist' ? tourColor : resColor, alpha: isDark ? 0.9 : 0.84 });
        continue;
      }

      if (p.state === 'to-building') {
        const tb = p.targetBuildingIdx !== null ? this.buildings[p.targetBuildingIdx] : null;
        if (!tb) {
          p.state = 'walking';
          continue;
        }
        const d = Math.max(1, dist(tb.curbPos, tb.pos));
        p.t += (p.walkSpeed * dt) / d;
        const f = Math.min(1, p.t);
        p.pos = {
          x: tb.curbPos.x + (tb.pos.x - tb.curbPos.x) * f,
          y: tb.curbPos.y + (tb.pos.y - tb.curbPos.y) * f,
        };
        if (p.t >= 1) {
          p.curBuildingIdx = p.targetBuildingIdx ?? -1;
          p.state = 'indoors';
          p.stateTimer = 3.5 + this.rand() * 7.5;
          p.t = 0;
        }
        g.beginPath();
        g.circle(p.pos.x, p.pos.y, PERSON_DOT_RADIUS);
        g.fill({ color: p.kind === 'tourist' ? tourColor : resColor, alpha: isDark ? 0.9 : 0.84 });
        continue;
      }

      const isDriving = p.state === 'driving';
      const a = graph.nodes[p.fromNode];
      const b = graph.nodes[p.toNode];
      if (!a || !b) {
        p.state = 'walking';
        p.fromNode = this.findNearestNode(p.pos, false);
        p.toNode = this.pickNextEdge(p.fromNode, p.fromNode, p.targetPos, false);
        p.t = 0;
        continue;
      }
      const segLen = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      p.t += ((isDriving ? p.carSpeed * speedFactor : p.walkSpeed) * dt) / segLen;
      if (p.t >= 1) {
        p.stepsRemaining -= 1;
        const reachedTarget =
          p.stepsRemaining <= 0 || dist(b, p.targetPos) < 120;
        if (reachedTarget) {
          if (p.targetBuildingIdx !== null && this.buildings[p.targetBuildingIdx]) {
            p.state = 'to-building';
            p.t = 0;
            p.pos = { ...this.buildings[p.targetBuildingIdx].curbPos };
            continue;
          }
          // Arrived at Airport / Landmark / Station — pick a new destination immediately
          const nextDest = this.chooseDestination(p, def, city);
          p.targetPos = nextDest.targetPos;
          p.targetBuildingIdx = nextDest.targetBuildingIdx;
          p.state = nextDest.useCar && !isCarFreePoint(def, b) ? 'driving' : 'walking';
          p.stepsRemaining = 3 + Math.floor(this.rand() * 5);
        }
        const stillCar = p.state === 'driving';
        const next = this.pickNextEdge(p.toNode, p.fromNode, p.targetPos, stillCar);
        if (stillCar && next === p.toNode) {
          // Dead end on car graph (e.g., border of car-free zone) -> park & continue on foot!
          p.state = 'walking';
          const walkNext = this.pickNextEdge(p.toNode, p.fromNode, p.targetPos, false);
          p.fromNode = p.toNode;
          p.toNode = walkNext;
        } else {
          p.fromNode = p.toNode;
          p.toNode = next;
        }
        p.t = 0;
      }

      const p0 = graph.nodes[p.fromNode];
      const p1 = graph.nodes[p.toNode];
      if (!p0 || !p1) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const tx = dx / len;
      const ty = dy / len;

      if (p.state === 'driving') {
        const cx = p0.x + dx * p.t - ty * 3.8;
        const cy = p0.y + dy * p.t + tx * 3.8;
        p.pos = { x: cx, y: cy };
        this.drawCarShape(g, cx, cy, tx, ty, p.carWarm, isDark, pal);
      } else {
        const nx = -ty;
        const ny = tx;
        const px = p0.x + dx * p.t + nx * 11 * p.side;
        const py = p0.y + dy * p.t + ny * 11 * p.side;
        const isBridgeEdge = graph.adj[p.fromNode]?.some((e) => e.to === p.toNode && e.isBridge);
        const drawX = isBridgeEdge || isOnAnyLand(def, { x: px, y: py }) ? px : p0.x + dx * p.t;
        const drawY = isBridgeEdge || isOnAnyLand(def, { x: px, y: py }) ? py : p0.y + dy * p.t;
        p.pos = { x: drawX, y: drawY };
        g.beginPath();
        g.circle(drawX, drawY, PERSON_DOT_RADIUS);
        g.fill({
          color: p.kind === 'tourist' ? tourColor : resColor,
          alpha: isDark ? 0.9 : 0.84,
        });
      }
    }
  }
}
