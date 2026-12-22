import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { MIN_STATION_SPACING, getVariantById } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import { closestPointOnSegment, dist, pointInPolygon } from '../sim/placement';
import type {
  CityDef,
  CityId,
  CityState,
  GameState,
  PlacementEvaluation,
  StationState,
  Vec2,
  VehicleState,
} from '../sim/types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

interface AmbientCar {
  roadPoints: Vec2[];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  warm: boolean;
}

interface RippleEffect {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: number;
}

interface FloatingPopup {
  text: Text;
  vy: number;
  life: number;
  maxLife: number;
}

export interface WorldStageCallbacks {
  onStationTap: (stationId: string) => void;
  onDroneTap: (droneId: string) => void;
  onVehicleTap: (vehicleId: string) => void;
  onPlacementMove: (worldPos: Vec2) => void;
  onPlacementTap: (worldPos: Vec2) => void;
}

export class WorldStage {
  private container: HTMLElement;
  private app: Application;
  private worldRoot: Container;
  private cartoLayer: Container;
  private waterShimmerLayer: Graphics;
  private ambientLayer: Graphics;
  private linesLayer: Graphics;
  private placementLayer: Graphics;
  private effectsLayer: Graphics;
  private stationsLayer: Container;
  private vehiclesLayer: Graphics;
  private dronesLayer: Graphics;
  private popupLayer: Container;
  private stationBadges = new Map<string, { count: Text; label: Text }>();
  private districtLabels: Text[] = [];

  private callbacks: WorldStageCallbacks;
  private mounted = false;
  private destroyed = false;
  private builtCityId: CityId | null = null;
  private ambientCars: AmbientCar[] = [];
  private waterGlints: Array<{ x: number; y: number; len: number; phase: number; speed: number }> = [];
  private ripples: RippleEffect[] = [];
  private popups: FloatingPopup[] = [];
  private lastRippleTime = 0;

  // Camera state
  private camX = 600;
  private camY = 450;
  private zoom = 0.72;
  private targetZoom = 0.72;
  private targetCamX = 600;
  private targetCamY = 450;
  private viewWidth = 390;
  private viewHeight = 480;

  // Interaction state
  private placementMode = false;
  private placementEval: PlacementEvaluation | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; camX: number; camY: number } | null = null;
  private movedBeyondTap = false;
  private lastPinchDist = 0;
  private latestState: GameState | null = null;
  private animTime = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: WorldStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.app = new Application();
    this.worldRoot = new Container();
    this.cartoLayer = new Container();
    this.waterShimmerLayer = new Graphics();
    this.ambientLayer = new Graphics();
    this.linesLayer = new Graphics();
    this.placementLayer = new Graphics();
    this.effectsLayer = new Graphics();
    this.stationsLayer = new Container();
    this.vehiclesLayer = new Graphics();
    this.dronesLayer = new Graphics();
    this.popupLayer = new Container();
  }

  async init(initialCityId: CityId): Promise<void> {
    const rect = this.container.getBoundingClientRect();
    this.viewWidth = Math.max(200, Math.round(rect.width || 390));
    this.viewHeight = Math.max(160, Math.round(rect.height || 480));

    await this.app.init({
      width: this.viewWidth,
      height: this.viewHeight,
      background: '#070E18',
      antialias: true,
      preference: 'webgl',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      powerPreference: 'high-performance',
    });

    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }

    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    this.app.canvas.style.display = 'block';
    this.app.canvas.style.touchAction = 'none';
    this.container.appendChild(this.app.canvas);

    this.worldRoot.addChild(
      this.cartoLayer,
      this.waterShimmerLayer,
      this.ambientLayer,
      this.linesLayer,
      this.effectsLayer,
      this.placementLayer,
      this.stationsLayer,
      this.vehiclesLayer,
      this.dronesLayer,
      this.popupLayer
    );
    this.app.stage.addChild(this.worldRoot);

    this.buildCity(initialCityId);
    this.fitCamera(initialCityId, true);
    this.bindEvents();
    this.mounted = true;

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private handleResize(): void {
    if (!this.mounted || this.destroyed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(160, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    if (Math.abs(w - this.viewWidth) < 2 && Math.abs(h - this.viewHeight) < 2) return;
    this.viewWidth = w;
    this.viewHeight = h;
    this.app.renderer.resize(w, h);
    if (this.builtCityId) {
      this.applyCameraTransform();
    }
  }

  public recenter(): void {
    if (this.builtCityId) {
      this.fitCamera(this.builtCityId, false);
    }
  }

  public adjustZoom(deltaFactor: number): void {
    this.targetZoom = Math.max(0.45, Math.min(2.35, this.targetZoom * deltaFactor));
  }

  public setPlacementMode(active: boolean, evaluation: PlacementEvaluation | null): void {
    const changed = this.placementMode !== active;
    this.placementMode = active;
    this.placementEval = evaluation;
    if (changed && this.builtCityId) {
      // Zoom out gently so the player sees more districts when picking a spot
      this.fitCamera(this.builtCityId, false);
    }
  }

  public spawnPopup(worldPos: Vec2, label: string, colorHex: string): void {
    if (!this.mounted || this.destroyed) return;
    const text = new Text({
      text: label,
      style: new TextStyle({
        fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
        fontSize: 15,
        fontWeight: '700',
        fill: colorHex,
        stroke: { color: '#060B13', width: 3.5 },
      }),
    });
    text.anchor.set(0.5);
    text.position.set(worldPos.x, worldPos.y - 16);
    this.popupLayer.addChild(text);
    this.popups.push({ text, vy: -32, life: 0, maxLife: 1.35 });
  }

  public spawnSurgeRipple(x: number, y: number, color = 0x22d3ee, maxR = 230): void {
    this.ripples.push({ x, y, r: 18, maxR, alpha: 0.72, color });
  }

  private fitCamera(cityId: CityId, instant: boolean): void {
    const def = getCityDef(cityId);
    const isNarrow = this.viewWidth < 500;
    const padX = isNarrow ? 1.02 : 0.92;
    const padY = this.placementMode ? 0.94 : 0.94;
    const scaleX = (this.viewWidth * padX) / (def.worldWidth * (isNarrow ? 0.78 : 0.88));
    const scaleY = (this.viewHeight * padY) / (def.worldHeight * (isNarrow ? 0.76 : 0.84));
    const fit = Math.max(0.38, Math.min(1.22, Math.min(scaleX, scaleY)));
    this.targetZoom = fit;
    this.targetCamX = def.worldWidth * (isNarrow ? 0.48 : 0.5);
    this.targetCamY = def.worldHeight * 0.49;
    if (instant) {
      this.zoom = fit;
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.applyCameraTransform();
    }
  }

  private applyCameraTransform(): void {
    this.worldRoot.scale.set(this.zoom);
    this.worldRoot.position.set(
      this.viewWidth * 0.5 - this.camX * this.zoom,
      this.viewHeight * 0.5 - this.camY * this.zoom
    );
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return {
      x: (sx - this.viewWidth * 0.5) / this.zoom + this.camX,
      y: (sy - this.viewHeight * 0.5) / this.zoom + this.camY,
    };
  }

  private bindEvents(): void {
    const canvas = this.app.canvas;

    const getLocalPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const pt = getLocalPos(e);
      this.activePointers.set(e.pointerId, pt);
      if (this.activePointers.size === 1) {
        this.dragStart = { x: pt.x, y: pt.y, camX: this.targetCamX, camY: this.targetCamY };
        this.movedBeyondTap = false;
        if (this.placementMode) {
          this.callbacks.onPlacementMove(this.screenToWorld(pt.x, pt.y));
        }
      } else if (this.activePointers.size === 2) {
        const pts = [...this.activePointers.values()];
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const pt = getLocalPos(e);
      if (this.placementMode && this.activePointers.size === 0) {
        this.callbacks.onPlacementMove(this.screenToWorld(pt.x, pt.y));
        return;
      }
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, pt);

      if (this.activePointers.size === 2) {
        const pts = [...this.activePointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 8) {
          const factor = d / this.lastPinchDist;
          this.targetZoom = Math.max(0.36, Math.min(2.35, this.targetZoom * factor));
        }
        this.lastPinchDist = d;
        this.movedBeyondTap = true;
        return;
      }

      if (this.dragStart) {
        const dx = pt.x - this.dragStart.x;
        const dy = pt.y - this.dragStart.y;
        if (Math.hypot(dx, dy) > 8) {
          this.movedBeyondTap = true;
        }
        if (this.movedBeyondTap) {
          this.targetCamX = Math.max(120, Math.min(1080, this.dragStart.camX - dx / this.zoom));
          this.targetCamY = Math.max(80, Math.min(820, this.dragStart.camY - dy / this.zoom));
        } else if (this.placementMode) {
          this.callbacks.onPlacementMove(this.screenToWorld(pt.x, pt.y));
        }
      }
    });

    const onPointerUp = (e: PointerEvent) => {
      const pt = getLocalPos(e);
      if (this.activePointers.size === 1 && !this.movedBeyondTap) {
        const worldPos = this.screenToWorld(pt.x, pt.y);
        this.handleWorldTap(worldPos);
      }
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) {
        this.dragStart = null;
        this.lastPinchDist = 0;
      }
    };

    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        this.targetZoom = Math.max(0.36, Math.min(2.35, this.targetZoom * factor));
      },
      { passive: false }
    );
  }

  private handleWorldTap(worldPos: Vec2): void {
    const state = this.latestState;
    if (!state) return;

    if (this.placementMode) {
      this.callbacks.onPlacementTap(worldPos);
      return;
    }

    const city = state.cities[state.activeCityId];

    // Check Drones first (generous tap radius!)
    for (const drone of city.drones) {
      if (dist(worldPos, drone.pos) < 38) {
        this.callbacks.onDroneTap(drone.id);
        return;
      }
    }

    // Check broken-down vehicles (quick tap repair)
    for (const v of city.vehicles) {
      if (v.brokenDown && dist(worldPos, v.pos) < 30) {
        this.callbacks.onVehicleTap(v.id);
        return;
      }
    }

    // Check stations
    for (const st of city.stations) {
      const hitR = st.isHub ? 36 : 28;
      if (dist(worldPos, st.pos) < hitR) {
        this.callbacks.onStationTap(st.id);
        return;
      }
    }
  }

  private buildCity(cityId: CityId): void {
    this.builtCityId = cityId;
    this.cartoLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.stationsLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.stationBadges.clear();
    this.districtLabels = [];
    this.ambientCars = [];
    this.waterGlints = [];
    this.ripples = [];

    const def = getCityDef(cityId);
    const rand = seededRand(def.seed);

    const g = new Graphics();

    // 1. Deep ocean background plate (extends outside logical bounds for smooth pan)
    g.rect(-600, -500, def.worldWidth + 1200, def.worldHeight + 1000);
    g.fill(0x070e18);

    // Subtle deep-water latitude/longitude hydrographic grid
    for (let x = -400; x <= def.worldWidth + 400; x += 120) {
      g.moveTo(x, -400).lineTo(x, def.worldHeight + 400);
    }
    for (let y = -400; y <= def.worldHeight + 400; y += 120) {
      g.moveTo(-400, y).lineTo(def.worldWidth + 400, y);
    }
    g.stroke({ width: 1, color: 0x0e1d30, alpha: 0.45 });

    // 2. Bathymetric coastal shelf contours
    for (const poly of def.waterShallowPolygons) {
      g.poly(poly.flatMap((p) => [p.x, p.y]), true);
      g.fill({ color: 0x0b1829, alpha: 0.95 });
      g.stroke({ width: 2, color: 0x152e4a, alpha: 0.55 });
    }

    // 3. Navigation channel decor lines
    for (const path of def.waterDecorPaths) {
      if (path.length < 2) continue;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const segLen = dist(a, b);
        const dashes = Math.floor(segLen / 34);
        for (let d = 0; d < dashes; d += 2) {
          const t0 = d / dashes;
          const t1 = Math.min(1, (d + 0.9) / dashes);
          g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
          g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
        }
      }
    }
    g.stroke({ width: 1.5, color: 0x1b3a5c, alpha: 0.45 });

    // 4. Industrial piers / docks extending into water
    if (def.pierRects) {
      for (const pier of def.pierRects) {
        g.poly(
          [
            pier.x,
            pier.y,
            pier.x + pier.w,
            pier.y + pier.h * 0.1 * pier.angle * 10,
            pier.x + pier.w,
            pier.y + pier.h,
            pier.x,
            pier.y + pier.h,
          ],
          true
        );
        g.fill(0x162436);
        g.stroke({ width: 1, color: 0x2c4566, alpha: 0.8 });
      }
    }

    // 5. Landmass drop shadow & main terrain fill
    for (const poly of def.landPolygons) {
      g.poly(poly.flatMap((p) => [p.x + 6, p.y + 8]), true);
      g.fill({ color: 0x03070d, alpha: 0.65 });
    }
    for (const poly of def.landPolygons) {
      g.poly(poly.flatMap((p) => [p.x, p.y]), true);
      g.fill(0x111c2b);
      g.stroke({ width: 2.5, color: 0x264060, alpha: 0.95 });
    }

    // 6. District terrain elevation shading
    const districtTint: Record<string, { fill: number; alpha: number }> = {
      core: { fill: 0x19283e, alpha: 0.72 },
      market: { fill: 0x162438, alpha: 0.52 },
      historic: { fill: 0x18253a, alpha: 0.65 },
      industrial: { fill: 0x141f2f, alpha: 0.58 },
      residential: { fill: 0x132030, alpha: 0.42 },
      campus: { fill: 0x12252b, alpha: 0.45 },
    };

    for (const d of def.districts) {
      const tint = districtTint[d.kind] ?? districtTint.residential;
      g.poly(d.polygon.flatMap((p) => [p.x, p.y]), true);
      g.fill({ color: tint.fill, alpha: tint.alpha });
    }

    // 7. Park greenbelts & canopy dots
    for (const park of def.parks) {
      g.poly(park.polygon.flatMap((p) => [p.x, p.y]), true);
      g.fill({ color: 0x112a24, alpha: 0.92 });
      g.stroke({ width: 1.5, color: 0x1f493d, alpha: 0.75 });

      const xs = park.polygon.map((p) => p.x);
      const ys = park.polygon.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      for (let i = 0; i < 24; i++) {
        const tx = minX + rand() * (maxX - minX);
        const ty = minY + rand() * (maxY - minY);
        if (pointInPolygon({ x: tx, y: ty }, park.polygon)) {
          g.circle(tx, ty, 3.5 + rand() * 5.5);
          g.fill({ color: i % 2 === 0 ? 0x183c33 : 0x204d40, alpha: 0.72 });
        }
      }
    }

    // 8. Architectural city blocks with lit micro window flecks
    this.drawCityBlocks(g, def, rand);

    // 9. Road grid (local -> avenue -> arterial)
    const drawRoads = (tier: 'local' | 'avenue' | 'arterial', width: number, color: number, alpha: number) => {
      for (const road of def.roads) {
        if (road.tier !== tier) continue;
        g.moveTo(road.points[0].x, road.points[0].y);
        for (let i = 1; i < road.points.length; i++) {
          g.lineTo(road.points[i].x, road.points[i].y);
        }
      }
      g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    };

    drawRoads('local', 4.5, 0x1a293f, 0.9);
    drawRoads('avenue', 6.5, 0x223652, 0.95);
    drawRoads('arterial', 9.5, 0x2a4366, 0.98);
    // Crisp dashed lane centerline on arterials
    for (const road of def.roads) {
      if (road.tier !== 'arterial') continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const len = dist(a, b);
        const steps = Math.max(2, Math.floor(len / 18));
        for (let s = 0; s < steps; s += 2) {
          const t0 = s / steps;
          const t1 = Math.min(1, (s + 0.85) / steps);
          g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
          g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
        }
      }
    }
    g.stroke({ width: 1, color: 0x456794, alpha: 0.4 });

    // 10. Physical bridges (shadows, deck spans, steel side rails, pylon lights)
    for (const br of def.bridges) {
      const dx = br.to.x - br.from.x;
      const dy = br.to.y - br.from.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = (-dy / len) * (br.width * 0.5);
      const ny = (dx / len) * (br.width * 0.5);

      // Bridge water shadow
      g.moveTo(br.from.x + 4, br.from.y + 7);
      g.lineTo(br.to.x + 4, br.to.y + 7);
      g.stroke({ width: br.width + 4, color: 0x02050a, alpha: 0.65, cap: 'butt' });

      // Main deck
      g.moveTo(br.from.x, br.from.y);
      g.lineTo(br.to.x, br.to.y);
      g.stroke({ width: br.width, color: 0x24364e, alpha: 1, cap: 'butt' });

      // Side steel girders
      g.moveTo(br.from.x + nx, br.from.y + ny);
      g.lineTo(br.to.x + nx, br.to.y + ny);
      g.moveTo(br.from.x - nx, br.from.y - ny);
      g.lineTo(br.to.x - nx, br.to.y - ny);
      g.stroke({ width: 2.5, color: 0x4d6f99, alpha: 0.95 });

      // Pylon towers at 30% and 70%
      for (const t of [0.28, 0.72]) {
        const px = br.from.x + dx * t;
        const py = br.from.y + dy * t;
        g.circle(px + nx * 0.92, py + ny * 0.92, 3.2);
        g.fill(0xfbbf24);
        g.circle(px - nx * 0.92, py - ny * 0.92, 3.2);
        g.fill(0xfbbf24);
      }
    }

    this.cartoLayer.addChild(g);

    // Subtle district labels
    for (const d of def.districts) {
      const label = new Text({
        text: d.name.toUpperCase(),
        style: new TextStyle({
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
          fontSize: 15,
          fontWeight: '700',
          letterSpacing: 1.9,
          fill: '#7F9AB9',
          stroke: { color: '#09111D', width: 3.5 },
        }),
      });
      label.anchor.set(0.5);
      label.position.set(d.labelPos.x, d.labelPos.y);
      label.alpha = 0.72;
      this.cartoLayer.addChild(label);
      this.districtLabels.push(label);
    }

    // Seed ambient traffic cars along avenues & arterials
    const activeRoads = def.roads.filter((r) => r.tier !== 'local');
    for (let i = 0; i < 40; i++) {
      const r = activeRoads[i % activeRoads.length];
      this.ambientCars.push({
        roadPoints: r.points,
        segIdx: Math.floor(rand() * Math.max(1, r.points.length - 1)),
        t: rand(),
        dir: rand() < 0.5 ? 1 : -1,
        speed: 0.24 + rand() * 0.22,
        warm: rand() < 0.68,
      });
    }

    // Seed subtle water glints strictly inside open water
    for (let i = 0; i < 36; i++) {
      let wx = rand() * def.worldWidth;
      let wy = rand() * def.worldHeight;
      let tries = 0;
      while (tries < 12 && def.landPolygons.some((poly) => pointInPolygon({ x: wx, y: wy }, poly))) {
        wx = rand() * def.worldWidth;
        wy = rand() * def.worldHeight;
        tries += 1;
      }
      if (tries < 12) {
        this.waterGlints.push({
          x: wx,
          y: wy,
          len: 14 + rand() * 26,
          phase: rand() * Math.PI * 2,
          speed: 0.6 + rand() * 0.6,
        });
      }
    }
  }

  private drawCityBlocks(g: Graphics, def: CityDef, rand: () => number): void {
    const step = 28;
    for (let x = 22; x < def.worldWidth - 22; x += step) {
      for (let y = 22; y < def.worldHeight - 22; y += step) {
        const pt = { x: x + 10, y: y + 10 };
        if (!def.landPolygons.some((poly) => pointInPolygon(pt, poly))) continue;
        if (def.parks.some((pk) => pointInPolygon(pt, pk.polygon))) continue;

        // Avoid blocking roads
        let nearRoad = false;
        for (const r of def.roads) {
          for (let i = 0; i < r.points.length - 1; i++) {
            const proj = closestPointOnSegment(pt, r.points[i], r.points[i + 1]);
            if (dist(pt, proj) < (r.tier === 'arterial' ? 15 : 11)) {
              nearRoad = true;
              break;
            }
          }
          if (nearRoad) break;
        }
        if (nearRoad) continue;

        const d = def.districts.find((distDef) => pointInPolygon(pt, distDef.polygon));
        const density = d?.blockDensity ?? 0.45;
        if (rand() > density) continue;

        const w = 11 + rand() * 11;
        const h = 10 + rand() * 11;
        const ox = x + rand() * 5;
        const oy = y + rand() * 5;
        const heightBoost = d?.baseHeight ?? 0.5;

        // Footprint shadow + building roof
        g.rect(ox + 2, oy + 2.5, w, h);
        g.fill({ color: 0x060b12, alpha: 0.5 });

        const roofTone =
          heightBoost > 0.8 ? 0x1f314b : heightBoost > 0.6 ? 0x1a2a40 : 0x162438;
        g.rect(ox, oy, w, h);
        g.fill({ color: roofTone, alpha: 0.92 });
        g.stroke({ width: 0.9, color: 0x2c4364, alpha: 0.65 });

        // Warm amber / cool cyan micro window glow specks
        const litRoll = rand();
        if (litRoll < heightBoost * 0.58) {
          const litColor = rand() < 0.62 ? 0xf5c87a : 0x7dd3fc;
          g.rect(ox + 2, oy + 2, 2.2, 2.2);
          g.fill({ color: litColor, alpha: 0.55 + rand() * 0.35 });
          if (heightBoost > 0.72 && rand() < 0.6) {
            g.rect(ox + w - 4.2, oy + h - 4.2, 2, 2);
            g.fill({ color: litColor, alpha: 0.48 });
          }
        }
      }
    }
  }

  public render(state: GameState, dtSec: number): void {
    if (!this.mounted || this.destroyed) return;
    this.latestState = state;
    this.animTime += dtSec;

    if (this.builtCityId !== state.activeCityId) {
      this.buildCity(state.activeCityId);
      this.fitCamera(state.activeCityId, true);
    }

    // Smooth camera lerp
    const lerp = Math.min(1, dtSec * 8.5);
    this.camX += (this.targetCamX - this.camX) * lerp;
    this.camY += (this.targetCamY - this.camY) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;
    this.applyCameraTransform();

    // Scale district labels slightly with zoom for clean LOD
    const labelAlpha = this.placementMode ? 0.9 : Math.max(0.45, Math.min(0.82, this.zoom * 0.9));
    for (const lbl of this.districtLabels) {
      lbl.alpha = labelAlpha;
    }

    const city = state.cities[state.activeCityId];

    // Trigger surge ripples from Hub while holding
    if (city.surgeHolding && city.surgeEnergy > 2 && this.animTime - this.lastRippleTime > 0.36) {
      this.lastRippleTime = this.animTime;
      const hub = city.stations.find((s) => s.isHub);
      if (hub) {
        this.spawnSurgeRipple(hub.pos.x, hub.pos.y, 0x22d3ee, 250);
      }
    }

    this.renderWaterShimmer();
    this.renderAmbientTraffic(dtSec);
    this.renderCorridors(city);
    this.renderEffects(dtSec);
    this.renderPlacementOverlay(city);
    this.renderStations(city);
    this.renderVehicles(city);
    this.renderDrones(city);
    this.renderPopups(dtSec);
  }

  private renderWaterShimmer(): void {
    const g = this.waterShimmerLayer;
    g.clear();
    for (const gl of this.waterGlints) {
      const wave = Math.sin(this.animTime * gl.speed + gl.phase);
      const alpha = 0.08 + (wave * 0.5 + 0.5) * 0.14;
      const dx = Math.cos(this.animTime * 0.3 + gl.phase) * 8;
      g.moveTo(gl.x + dx, gl.y);
      g.lineTo(gl.x + dx + gl.len, gl.y + 1.5);
      g.stroke({ width: 1.5, color: 0x3b73a8, alpha, cap: 'round' });
    }
  }

  private renderAmbientTraffic(dt: number): void {
    const g = this.ambientLayer;
    g.clear();
    for (const car of this.ambientCars) {
      const pts = car.roadPoints;
      if (pts.length < 2) continue;
      const a = pts[car.segIdx];
      const b = pts[car.segIdx + 1];
      const segLen = Math.max(10, dist(a, b));
      car.t += ((car.speed * 100) / segLen) * dt * car.dir;

      if (car.t >= 1) {
        if (car.segIdx < pts.length - 2) {
          car.segIdx += 1;
          car.t = 0;
        } else {
          car.t = 1;
          car.dir = -1;
        }
      } else if (car.t <= 0) {
        if (car.segIdx > 0) {
          car.segIdx -= 1;
          car.t = 1;
        } else {
          car.t = 0;
          car.dir = 1;
        }
      }

      const x = a.x + (b.x - a.x) * car.t;
      const y = a.y + (b.y - a.y) * car.t;
      const angle = Math.atan2(b.y - a.y, b.x - a.x) + (car.dir === -1 ? Math.PI : 0);
      const tx = Math.cos(angle) * 4.5;
      const ty = Math.sin(angle) * 4.5;
      // Soft faint headlight streak
      g.moveTo(x - tx, y - ty);
      g.lineTo(x + tx, y + ty);
      g.stroke({
        width: 2,
        color: car.warm ? 0xfcd38d : 0x7dd3fc,
        alpha: 0.42,
        cap: 'round',
      });
    }
  }

  private renderCorridors(city: CityState): void {
    const g = this.linesLayer;
    g.clear();
    for (const line of city.lines) {
      if (line.polyline.length < 2) continue;
      const col = hexToNum(line.color);
      const congestedPulse = line.congested ? 0.55 + Math.sin(this.animTime * 8) * 0.25 : 0;

      // Wide ambient corridor glow
      g.moveTo(line.polyline[0].x, line.polyline[0].y);
      for (let i = 1; i < line.polyline.length; i++) {
        g.lineTo(line.polyline[i].x, line.polyline[i].y);
      }
      g.stroke({
        width: line.congested ? 18 : 14,
        color: line.congested ? 0xef4444 : col,
        alpha: line.congested ? 0.24 + congestedPulse * 0.14 : 0.18,
        cap: 'round',
        join: 'round',
      });

      // Crisp dark casing for contrast over bridges & arterials
      g.moveTo(line.polyline[0].x, line.polyline[0].y);
      for (let i = 1; i < line.polyline.length; i++) {
        g.lineTo(line.polyline[i].x, line.polyline[i].y);
      }
      g.stroke({ width: 7.5, color: 0x070e18, alpha: 0.85, cap: 'round', join: 'round' });

      // Main vibrant line core
      g.moveTo(line.polyline[0].x, line.polyline[0].y);
      for (let i = 1; i < line.polyline.length; i++) {
        g.lineTo(line.polyline[i].x, line.polyline[i].y);
      }
      g.stroke({
        width: line.mode === 'tram' ? 5 : 4.2,
        color: col,
        alpha: 0.96,
        cap: 'round',
        join: 'round',
      });

      // Tram double-rail sleeper ticks
      if (line.mode === 'tram') {
        for (let i = 0; i < line.polyline.length - 1; i++) {
          const a = line.polyline[i];
          const b = line.polyline[i + 1];
          const len = dist(a, b);
          if (len < 12) continue;
          const nx = (-(b.y - a.y) / len) * 3.8;
          const ny = ((b.x - a.x) / len) * 3.8;
          const steps = Math.floor(len / 18);
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            g.moveTo(px - nx, py - ny).lineTo(px + nx, py + ny);
          }
        }
        g.stroke({ width: 1.2, color: 0xfff0cc, alpha: 0.48 });
      }
    }
  }

  private renderPlacementOverlay(city: CityState): void {
    const g = this.placementLayer;
    g.clear();
    if (!this.placementMode) return;

    // Show no-build halos around existing stations
    for (const st of city.stations) {
      g.circle(st.pos.x, st.pos.y, MIN_STATION_SPACING);
      g.fill({ color: 0xef4444, alpha: 0.05 });
      g.stroke({ width: 1.2, color: 0xfb7185, alpha: 0.35 });
    }

    const ev = this.placementEval;
    if (!ev) return;

    const accent = ev.valid ? 0x22d3ee : 0xef4444;

    // Preview curved route
    if (ev.previewPolyline.length >= 2) {
      g.moveTo(ev.previewPolyline[0].x, ev.previewPolyline[0].y);
      for (let i = 1; i < ev.previewPolyline.length; i++) {
        g.lineTo(ev.previewPolyline[i].x, ev.previewPolyline[i].y);
      }
      g.stroke({ width: 3.5, color: accent, alpha: 0.55, cap: 'round', join: 'round' });
    }

    // Catchment radius glow
    g.circle(ev.snappedPos.x, ev.snappedPos.y, ev.catchmentRadius);
    g.fill({ color: accent, alpha: 0.1 });
    g.stroke({ width: 2, color: accent, alpha: 0.72 });

    // Ghost station ring
    const pulse = 1 + Math.sin(this.animTime * 6) * 0.12;
    g.circle(ev.snappedPos.x, ev.snappedPos.y, 18 * pulse);
    g.fill({ color: 0x0b131f, alpha: 0.9 });
    g.stroke({ width: 3.5, color: accent, alpha: 1 });
    g.circle(ev.snappedPos.x, ev.snappedPos.y, 6);
    g.fill(accent);
  }

  private renderStations(city: CityState): void {
    // Rebuild graphic layer cleanly per frame (tiny node count: 3..15 stations)
    const oldG = this.stationsLayer.getChildByName('stations-gfx') as Graphics | null;
    const g = oldG ?? new Graphics();
    if (!oldG) {
      g.name = 'stations-gfx';
      this.stationsLayer.addChildAt(g, 0);
    }
    g.clear();

    const activeIds = new Set<string>();
    const pulse = 0.5 + Math.sin(this.animTime * 7) * 0.5;

    for (const st of city.stations) {
      activeIds.add(st.id);
      this.drawStation(g, city, st, pulse);
    }

    // Cleanup removed badges
    for (const [id, pair] of this.stationBadges.entries()) {
      if (!activeIds.has(id)) {
        pair.count.destroy();
        pair.label.destroy();
        this.stationBadges.delete(id);
      }
    }
  }

  private drawStation(g: Graphics, city: CityState, st: StationState, pulse: number): void {
    const r = st.isHub ? 24 : 18;
    const fillPct = st.isHub
      ? Math.min(1, city.hubQueue / Math.max(1, city.hubCapacity))
      : Math.min(1, st.queue / Math.max(1, st.capacity));

    let ringColor = 0x22d3ee;
    if (st.alertLevel === 'congested') ringColor = 0xf59e0b;
    if (st.alertLevel === 'critical') ringColor = 0xfb7185;
    if (st.alertLevel === 'crisis') ringColor = 0xef4444;

    if (st.isHub) {
      // Soft hub halo
      g.circle(st.pos.x, st.pos.y, r + 15 + pulse * 4);
      g.fill({ color: 0x22d3ee, alpha: 0.09 });
      g.circle(st.pos.x, st.pos.y, r + 7);
      g.stroke({ width: 1.5, color: 0x355075, alpha: 0.9 });
    } else if (st.crisisActive) {
      // Additive red warning spill across city blocks!
      g.circle(st.pos.x, st.pos.y, r + 32 + pulse * 14);
      g.fill({ color: 0xef4444, alpha: 0.16 + pulse * 0.14 });
    } else if (st.alertLevel === 'critical') {
      g.circle(st.pos.x, st.pos.y, r + 20 + pulse * 8);
      g.fill({ color: 0xfb7185, alpha: 0.12 });
    }

    // Main circular plate
    g.beginPath();
    g.circle(st.pos.x, st.pos.y, r);
    g.fill(0x09121e);
    g.stroke({ width: 3.5, color: 0x1e3049, alpha: 0.95 });

    // Concentric capacity fill arc (beginPath + moveTo avoids Pixi v8 connecting from (0,0))
    if (fillPct > 0.02) {
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + Math.PI * 2 * fillPct;
      g.beginPath();
      g.moveTo(st.pos.x + Math.cos(startAngle) * r, st.pos.y + Math.sin(startAngle) * r);
      g.arc(st.pos.x, st.pos.y, r, startAngle, endAngle);
      g.stroke({ width: st.isHub ? 5 : 4.2, color: ringColor, alpha: 1, cap: 'round' });
    }

    // Critical 12s countdown arc inside plate edge
    if (st.alertLevel === 'critical' && st.crisisTimer > 0) {
      const gracePct = Math.min(1, st.crisisTimer / 12);
      const cr = r - 5;
      const startAngle = -Math.PI * 0.5;
      g.beginPath();
      g.moveTo(st.pos.x + Math.cos(startAngle) * cr, st.pos.y + Math.sin(startAngle) * cr);
      g.arc(st.pos.x, st.pos.y, cr, startAngle, startAngle + Math.PI * 2 * gracePct);
      g.stroke({ width: 2.5, color: 0xef4444, alpha: 0.95 });
    }

    // Commuter pips clustered neatly on outer rim
    const pipCount = st.isHub ? Math.min(12, Math.floor(city.hubQueue / 4)) : Math.min(10, Math.floor(st.queue / 3.5));
    for (let i = 0; i < pipCount; i++) {
      const a = -Math.PI * 0.5 + (i / 10) * Math.PI * 2;
      const px = st.pos.x + Math.cos(a) * (r + 7.5);
      const py = st.pos.y + Math.sin(a) * (r + 7.5);
      g.circle(px, py, 2.5);
      g.fill(st.crisisActive ? 0xfb7185 : 0xe6eef7);
    }

    // Ensure crisp text badge
    let pair = this.stationBadges.get(st.id);
    if (!pair) {
      const count = new Text({
        text: '0',
        style: new TextStyle({
          fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
          fontSize: st.isHub ? 18 : 16,
          fontWeight: '700',
          fill: '#E6EEF7',
        }),
      });
      count.anchor.set(0.5);

      const label = new Text({
        text: st.name,
        style: new TextStyle({
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
          fontSize: 15,
          fontWeight: st.isHub ? '700' : '600',
          fill: st.isHub ? '#22D3EE' : '#C8D8EC',
          stroke: { color: '#070E18', width: 4 },
        }),
      });
      label.anchor.set(0.5, 0);

      this.stationsLayer.addChild(count, label);
      pair = { count, label };
      this.stationBadges.set(st.id, pair);
    }

    pair.count.text = st.isHub
      ? `${Math.round(city.hubQueue)}`
      : `${Math.round(st.queue)}`;
    pair.count.style.fill = st.crisisActive ? '#FCA5A5' : '#E6EEF7';
    pair.count.position.set(st.pos.x, st.pos.y);

    pair.label.text = st.name;
    pair.label.position.set(st.pos.x, st.pos.y + r + 10);
  }

  private renderVehicles(city: CityState): void {
    const g = this.vehiclesLayer;
    g.clear();

    for (const v of city.vehicles) {
      this.drawVehicle(g, city, v);
    }
  }

  private drawVehicle(g: Graphics, city: CityState, v: VehicleState): void {
    const line = city.lines.find((l) => l.id === v.lineId);
    const col = line ? hexToNum(line.color) : 0x22d3ee;
    const variant = getVariantById(v.variantId);
    const loadPct = Math.min(1, v.passengers / Math.max(1, variant.capacity));

    const cos = Math.cos(v.angle);
    const sin = Math.sin(v.angle);
    const xform = (lx: number, ly: number): [number, number] => [
      v.pos.x + lx * cos - ly * sin,
      v.pos.y + lx * sin + ly * cos,
    ];

    // Forward headlight cone
    if (!v.brokenDown) {
      const hFront = v.mode === 'tram' ? 14 : 9;
      const p0 = xform(hFront, 0);
      const p1 = xform(hFront + 18, -7);
      const p2 = xform(hFront + 18, 7);
      g.poly([...p0, ...p1, ...p2], true);
      g.fill({ color: 0xfff4d6, alpha: 0.16 });
    }

    if (v.mode === 'tram') {
      // Twin-car articulated Tram silhouette
      for (const offset of [-7.5, 7.5]) {
        const corners = [
          ...xform(offset - 6.2, -4.4),
          ...xform(offset + 6.2, -4.4),
          ...xform(offset + 6.2, 4.4),
          ...xform(offset - 6.2, 4.4),
        ];
        g.poly(corners, true);
        g.fill(v.brokenDown ? 0x3b151a : 0x0f1a29);
        g.stroke({ width: 2, color: v.brokenDown ? 0xef4444 : col, alpha: 1 });
      }
      // Joint bellows
      const joint = [
        ...xform(-2, -2.8),
        ...xform(2, -2.8),
        ...xform(2, 2.8),
        ...xform(-2, 2.8),
      ];
      g.poly(joint, true);
      g.fill(0x283e5c);
    } else {
      // Sleek Bus silhouette (length scaled slightly by variant!)
      const halfL = v.variantId === 'metrolink-artic' ? 10.5 : 8;
      const body = [
        ...xform(-halfL, -4.6),
        ...xform(halfL, -4.6),
        ...xform(halfL, 4.6),
        ...xform(-halfL, 4.6),
      ];
      g.poly(body, true);
      g.fill(v.brokenDown ? 0x3b151a : 0x0f1a29);
      g.stroke({ width: 2, color: v.brokenDown ? 0xef4444 : col, alpha: 1 });

      // Load-factor roof bar
      const fillLen = Math.max(2, (halfL * 2 - 4) * loadPct);
      const bar = [
        ...xform(-halfL + 2, -2),
        ...xform(-halfL + 2 + fillLen, -2),
        ...xform(-halfL + 2 + fillLen, 2),
        ...xform(-halfL + 2, 2),
      ];
      g.poly(bar, true);
      g.fill(v.brokenDown ? 0xef4444 : col);
    }

    // Broken-down flashing crimson beacon
    if (v.brokenDown) {
      const flash = Math.sin(this.animTime * 11) > 0;
      g.circle(v.pos.x, v.pos.y, flash ? 14 : 9);
      g.fill({ color: 0xef4444, alpha: flash ? 0.35 : 0.14 });
      g.stroke({ width: 2, color: 0xfb7185, alpha: 0.95 });
    }
  }

  private renderDrones(city: CityState): void {
    const g = this.dronesLayer;
    g.clear();
    const pulse = 0.5 + Math.sin(this.animTime * 9) * 0.5;

    for (const d of city.drones) {
      const isGold = d.kind === 'golden';
      const color = isGold ? 0xfbbf24 : 0x38bdf8;

      // Ground cast shadow (offset down-right for crisp altitude feel!)
      g.ellipse(d.pos.x + 12, d.pos.y + 18, 12, 6);
      g.fill({ color: 0x02060c, alpha: 0.52 });

      // Pulsing halo ring
      g.circle(d.pos.x, d.pos.y, 18 + pulse * 8);
      g.fill({ color, alpha: isGold ? 0.22 : 0.14 });
      g.stroke({ width: 1.8, color, alpha: 0.85 });

      // Quad-rotor chassis
      g.moveTo(d.pos.x - 10, d.pos.y - 10).lineTo(d.pos.x + 10, d.pos.y + 10);
      g.moveTo(d.pos.x - 10, d.pos.y + 10).lineTo(d.pos.x + 10, d.pos.y - 10);
      g.stroke({ width: 2.5, color: 0xe6eef7, alpha: 0.95 });
      for (const [ox, oy] of [
        [-10, -10],
        [10, -10],
        [-10, 10],
        [10, 10],
      ]) {
        g.circle(d.pos.x + ox, d.pos.y + oy, 3.8);
        g.fill(color);
      }
      g.circle(d.pos.x, d.pos.y, 5);
      g.fill(0x0b131f);
      g.stroke({ width: 2, color });
    }
  }

  private renderEffects(dt: number): void {
    const g = this.effectsLayer;
    g.clear();
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 195;
      rp.alpha = Math.max(0, 0.65 * (1 - rp.r / rp.maxR));
      if (rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
        continue;
      }
      g.circle(rp.x, rp.y, rp.r);
      g.stroke({ width: 3, color: rp.color, alpha: rp.alpha });
    }
  }

  private renderPopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life += dt;
      p.text.y += p.vy * dt;
      p.text.alpha = Math.max(0, 1 - p.life / p.maxLife);
      if (p.life >= p.maxLife) {
        p.text.destroy();
        this.popups.splice(i, 1);
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    if (this.mounted) {
      this.app.destroy(true, { children: true });
    }
  }
}
