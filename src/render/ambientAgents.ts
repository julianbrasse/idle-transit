import type { Graphics } from 'pixi.js';
import { getRushPhaseInfo } from '../sim/engine';
import { dist, findDistrictAt, pointInPolygon } from '../sim/placement';
import { getCityRoadGraph, type RoadGraph } from '../sim/roadGraph';
import type { CityDef, CityState, ThemeMode, Vec2 } from '../sim/types';

export interface AmbientCarAgent {
  fromNode: number;
  toNode: number;
  t: number;
  speed: number;
  warm: boolean;
}

export interface AmbientPersonAgent {
  kind: 'resident' | 'tourist';
  fromNode: number;
  toNode: number;
  t: number;
  side: 1 | -1;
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

function nodeDemandWeight(def: CityDef, nodePos: Vec2, city: CityState | null): number {
  const d = findDistrictAt(def, nodePos);
  let w = d ? d.demandDensity * d.demandDensity : 0.7;
  for (const lm of def.landmarks) {
    if (dist(nodePos, lm.pos) <= lm.radius * 1.15) w += 0.9;
  }
  if (dist(nodePos, def.gateway.pos) < 260) w += 1.2;
  if (dist(nodePos, def.hubPos) < 260) w += 1.1;
  if (city) {
    for (const st of city.stations) {
      const anchor = st.roadSnapPos ?? st.pos;
      if (dist(nodePos, anchor) < 160) {
        w += 0.8 + (st.queue / Math.max(1, st.capacity)) * 1.1;
      }
    }
  }
  return w;
}

export class AmbientAgentSystem {
  private cars: AmbientCarAgent[] = [];
  private people: AmbientPersonAgent[] = [];
  private boats: AmbientBoatAgent[] = [];
  private rand: () => number = seededRand(1337);
  private cityDef: CityDef | null = null;
  private graph: RoadGraph | null = null;
  private weightedNodes: Array<{ id: number; cumWeight: number }> = [];
  private totalNodeWeight = 0;

  private pickWeightedNode(rand: () => number): number {
    if (!this.graph || this.weightedNodes.length === 0) return 0;
    const r = rand() * this.totalNodeWeight;
    for (const entry of this.weightedNodes) {
      if (r <= entry.cumWeight) return entry.id;
    }
    return this.weightedNodes[this.weightedNodes.length - 1].id;
  }

  private pickNextEdge(fromNode: number, prevNode: number, preferPos?: Vec2 | null): number {
    if (!this.graph) return fromNode;
    const edges = this.graph.adj[fromNode];
    if (!edges || edges.length === 0) return fromNode;
    const candidates = edges.length > 1 ? edges.filter((e) => e.to !== prevNode) : edges;
    if (preferPos && candidates.length > 1 && this.rand() < 0.72) {
      const curNode = this.graph.nodes[fromNode];
      const curD = Math.hypot(preferPos.x - curNode.x, preferPos.y - curNode.y);
      let best = candidates[0].to;
      let bestScore = Infinity;
      for (const e of candidates) {
        const n = this.graph.nodes[e.to];
        const nd = Math.hypot(preferPos.x - n.x, preferPos.y - n.y);
        const jitter = (this.rand() - 0.5) * 90;
        if (nd + jitter < bestScore && nd <= curD + 220) {
          bestScore = nd + jitter;
          best = e.to;
        }
      }
      return best;
    }
    return candidates[Math.floor(this.rand() * candidates.length)].to;
  }

  public reset(def: CityDef, seed = 9001): void {
    this.cityDef = def;
    this.graph = getCityRoadGraph(def);
    this.rand = seededRand(seed);
    this.cars = [];
    this.people = [];
    this.boats = [];
    this.weightedNodes = [];
    this.totalNodeWeight = 0;

    const g = this.graph;
    const connectedNodes: number[] = [];
    for (let i = 0; i < g.nodes.length; i++) {
      if ((g.adj[i]?.length ?? 0) > 0) {
        connectedNodes.push(i);
        const w = nodeDemandWeight(def, g.nodes[i], null);
        this.totalNodeWeight += w;
        this.weightedNodes.push({ id: i, cumWeight: this.totalNodeWeight });
      }
    }

    // 1. Pre-seed RoadGraph cars (traverse entire network + bridges, turning smoothly at intersections)
    if (connectedNodes.length > 0) {
      for (let i = 0; i < 82; i++) {
        const fromNode = connectedNodes[Math.floor(this.rand() * connectedNodes.length)];
        const edges = g.adj[fromNode];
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

    // 2. Pre-seed RoadGraph sidewalk residents (weighted by district density, landmarks & hub)
    if (this.weightedNodes.length > 0) {
      for (let i = 0; i < 120; i++) {
        const fromNode = this.pickWeightedNode(this.rand);
        const edges = g.adj[fromNode];
        if (!edges || edges.length === 0) continue;
        const toNode = edges[Math.floor(this.rand() * edges.length)].to;
        this.people.push({
          kind: 'resident',
          fromNode,
          toNode,
          t: this.rand(),
          side: this.rand() < 0.5 ? 1 : -1,
          speed: 18 + this.rand() * 14,
          waitSec: this.rand() * 1.5,
        });
      }

      // 3. Pre-seed tourist sidewalk walkers biased toward Gateway, landmarks & parks
      for (let i = 0; i < 65; i++) {
        const poi = this.pickTouristPoi(def, null);
        let bestId = this.pickWeightedNode(this.rand);
        if (this.rand() < 0.72) {
          let bestD = Infinity;
          for (const nid of connectedNodes) {
            const n = g.nodes[nid];
            const d = Math.hypot(n.x - poi.x, n.y - poi.y);
            if (d < bestD) {
              bestD = d;
              bestId = nid;
            }
          }
        }
        const edges = g.adj[bestId];
        if (!edges || edges.length === 0) continue;
        const toNode = edges[Math.floor(this.rand() * edges.length)].to;
        this.people.push({
          kind: 'tourist',
          fromNode: bestId,
          toNode,
          t: this.rand(),
          side: this.rand() < 0.5 ? 1 : -1,
          speed: 15 + this.rand() * 11,
          waitSec: this.rand() * 2,
        });
      }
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
    if (city) {
      for (const st of city.stations) {
        if (st.isHub || st.isInternationalGateway) pois.push(st.roadSnapPos ?? st.pos);
      }
    }
    if (pois.length === 0) return { ...def.hubPos };
    return pois[Math.floor(this.rand() * pois.length)];
  }

  private pickResidentBias(def: CityDef, city: CityState): Vec2 | null {
    const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
    if (city.stations.length > 0 && (rush.phase === 'morning-rush' || rush.phase === 'evening-rush')) {
      const crowded = [...city.stations].sort(
        (a, b) => b.queue / Math.max(1, b.capacity) - a.queue / Math.max(1, a.capacity)
      );
      const pick = crowded[Math.floor(this.rand() * Math.min(3, crowded.length))];
      return pick.roadSnapPos ?? pick.pos;
    }
    if (this.rand() < 0.4 && city.stations.length > 0) {
      const pick = city.stations[Math.floor(this.rand() * city.stations.length)];
      return pick.roadSnapPos ?? pick.pos;
    }
    return def.hubPos;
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
    const activeCars = Math.min(this.cars.length, Math.max(20, Math.round(20 + (traffic / 100) * 62)));

    const pop = city.population ?? 120000;
    const activeResidents = Math.min(120, Math.max(36, Math.round(36 + ((pop - 100000) / 350000) * 84)));

    const tourism = Math.max(0, Math.min(100, city.tourismIndex ?? 25));
    const gwLvl = city.gatewayLevel ?? 0;
    const activeTourists = Math.min(65, Math.max(12, Math.round(12 + (tourism / 100) * 38 + gwLvl * 4)));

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

    // 2. Full-network RoadGraph cars (+3.8px right-hand lane, turning cleanly at intersections)
    const speedFactor = traffic > 75 ? 0.65 : traffic > 55 ? 0.85 : 1.05;
    for (let i = 0; i < activeCars; i++) {
      const car = this.cars[i];
      const a = graph.nodes[car.fromNode];
      const b = graph.nodes[car.toNode];
      if (!a || !b) continue;
      const segLen = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      car.t += (car.speed * speedFactor * dt) / segLen;
      if (car.t >= 1) {
        const next = this.pickNextEdge(car.toNode, car.fromNode);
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
      // Right-hand lane offset: (-ty, tx) * 3.8
      const cx = p0.x + dx * car.t - ty * 3.8;
      const cy = p0.y + dy * car.t + tx * 3.8;
      const xf = (lx: number, ly: number): [number, number] => [cx + lx * tx - ly * ty, cy + lx * ty + ly * tx];

      g.beginPath();
      g.poly([...xf(-4.2, -2.2), ...xf(4.2, -2.2), ...xf(4.2, 2.2), ...xf(-4.2, 2.2)], true);
      g.fill(car.warm ? pal.carWarm : pal.carCool);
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

    // 3. RoadGraph sidewalk pedestrians (r = 1.6px residents / 1.7px tourists; zero water/house clipping!)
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
        const a = graph.nodes[p.fromNode];
        const b = graph.nodes[p.toNode];
        if (!a || !b) continue;
        const segLen = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        p.t += (p.speed * dt) / segLen;
        if (p.t >= 1) {
          const bias =
            p.kind === 'tourist'
              ? this.pickTouristPoi(def, city)
              : this.pickResidentBias(def, city);
          const next = this.pickNextEdge(p.toNode, p.fromNode, bias);
          p.fromNode = p.toNode;
          p.toNode = next;
          p.t = 0;
          if (this.rand() < 0.22) p.waitSec = 0.5 + this.rand() * 1.4;
        }
      }

      const p0 = graph.nodes[p.fromNode];
      const p1 = graph.nodes[p.toNode];
      if (!p0 || !p1) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const sidewalkOffset = 11 * p.side;
      const px = p0.x + dx * p.t + nx * sidewalkOffset;
      const py = p0.y + dy * p.t + ny * sidewalkOffset;

      // Stay strictly on road sidewalks (allow bridges since road graph bridges connect islands)
      const isBridgeEdge = graph.adj[p.fromNode]?.some((e) => e.to === p.toNode && e.isBridge);
      const drawX = isBridgeEdge || isOnAnyLand(def, { x: px, y: py }) ? px : p0.x + dx * p.t;
      const drawY = isBridgeEdge || isOnAnyLand(def, { x: px, y: py }) ? py : p0.y + dy * p.t;

      g.beginPath();
      g.circle(drawX, drawY, p.kind === 'tourist' ? 1.7 : 1.6);
      g.fill({
        color: p.kind === 'tourist' ? tourColor : resColor,
        alpha: isDark ? 0.88 : 0.82,
      });
    }
  }
}
