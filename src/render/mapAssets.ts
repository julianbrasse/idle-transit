import type {
  InternationalGatewayDef,
  LandmarkDef,
  ThemeMode,
  TransitMode,
  Vec2,
} from '../sim/types';

export interface VehicleDrawOptions {
  loadRatio: number;
  broken: boolean;
  surge: boolean;
  variantId: string;
  animTime: number;
  bodyColor: number;
  plateColor: number;
}

/**
 * Pure PixiJS v8 top-down vector silhouettes for all 6 transit modes.
 * Never uses Graphics.arc() to prevent WebGL triangulation artifacts.
 */
export function drawVehicleAsset(
  g: import('pixi.js').Graphics,
  mode: TransitMode,
  pos: Vec2,
  angle: number,
  colorHex: number,
  opts: VehicleDrawOptions
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const xf = (lx: number, ly: number): [number, number] => [
    pos.x + lx * cos - ly * sin,
    pos.y + lx * sin + ly * cos,
  ];
  const poly = (pts: Array<[number, number]>, close = true) => {
    const flat: number[] = [];
    for (const [lx, ly] of pts) {
      const p = xf(lx, ly);
      flat.push(p[0], p[1]);
    }
    g.beginPath();
    g.poly(flat, close);
  };

  const { broken, surge, loadRatio, variantId, animTime, bodyColor, plateColor } = opts;
  const strokeCol = broken ? 0xef4444 : colorHex;
  const fillBody = broken ? 0x3b151a : bodyColor;
  const flash = Math.sin(animTime * 11) > 0;

  if (mode === 'ferry') {
    // Water wake foam
    if (!broken) {
      g.beginPath();
      g.moveTo(...xf(-15, -3)).lineTo(...xf(-40, -15));
      g.moveTo(...xf(-15, 3)).lineTo(...xf(-40, 15));
      g.stroke({ width: 2.6, color: 0x99f6e4, alpha: 0.42, cap: 'round' });
      g.beginPath();
      g.moveTo(...xf(-16, 0)).lineTo(...xf(-30, 0));
      g.stroke({ width: 2.0, color: 0xe0f2fe, alpha: 0.3, cap: 'round' });
    }
    // Soft shadow under hull
    poly([
      [-17, -7.5],
      [9, -7.5],
      [22, 2],
      [9, 11.5],
      [-17, 11.5],
    ]);
    g.fill({ color: 0x02060c, alpha: 0.32 });
    // Twin-hull catamaran body
    poly([
      [-18, -9.5],
      [9, -9.5],
      [22, 0],
      [9, 9.5],
      [-18, 9.5],
      [-14, 0],
    ]);
    g.fill(broken ? 0x3b151a : 0xf8fafc);
    g.stroke({ width: 2.6, color: strokeCol });
    // Upper passenger deck & livery roof
    poly([
      [-13, -6],
      [6, -6],
      [12, 0],
      [6, 6],
      [-13, 6],
    ]);
    g.fill(strokeCol);
    // Bridge windshield
    poly([
      [5, -4.5],
      [10.5, -2.5],
      [10.5, 2.5],
      [5, 4.5],
    ]);
    g.fill(0x0f172a);
    // Deck load bar
    const deckW = Math.max(3, 15 * loadRatio);
    poly([
      [-11, -2.2],
      [-11 + deckW, -2.2],
      [-11 + deckW, 2.2],
      [-11, 2.2],
    ]);
    g.fill(0xfef08a);
  } else if (mode === 'cable') {
    // Ground drop shadow offset below cabin
    poly([
      [-10, -4],
      [14, -4],
      [14, 14],
      [-10, 14],
    ]);
    g.fill({ color: 0x02060c, alpha: 0.28 });
    // Panoramic rounded glass gondola cabin
    poly([
      [-12, -9],
      [12, -9],
      [13.5, -5.5],
      [13.5, 5.5],
      [12, 9],
      [-12, 9],
      [-13.5, 5.5],
      [-13.5, -5.5],
    ]);
    g.fill(broken ? 0x3b151a : plateColor);
    g.stroke({ width: 2.8, color: strokeCol });
    // Tinted panoramic glass roof panels
    poly([
      [-9, -6],
      [9, -6],
      [9, 6],
      [-9, 6],
    ]);
    g.fill(0x0ea5e9);
    // Diagonal roof brace + hanger clamp arm
    g.beginPath();
    g.moveTo(...xf(-9, -6)).lineTo(...xf(9, 6));
    g.moveTo(...xf(-9, 6)).lineTo(...xf(9, -6));
    g.stroke({ width: 1.5, color: plateColor, alpha: 0.85 });
    g.beginPath();
    g.circle(pos.x, pos.y, 4.2);
    g.fill(strokeCol);
    g.stroke({ width: 1.5, color: 0x0f172a });
  } else if (mode === 'elevated') {
    const isMaglev = variantId === 'jr-l0-maglev';
    const isBullet = variantId === 'shinkansen-n700s' || isMaglev;
    if (isBullet) {
      if (!broken) {
        if (isMaglev) {
          poly([
            [-32, -11],
            [32, -11],
            [40, 0],
            [32, 11],
            [-32, 11],
          ]);
          g.fill({ color: colorHex, alpha: surge ? 0.34 : 0.2 });
        }
        // Headlight cone
        poly([
          [29, 0],
          [66, -15],
          [66, 15],
        ]);
        g.fill({ color: isMaglev ? 0xf5d0fe : 0xe0f2fe, alpha: surge ? 0.3 : 0.2 });
      }
      // Drop shadow
      poly([
        [-27, -5],
        [19, -5],
        [34, 2.5],
        [19, 10],
        [-27, 10],
      ]);
      g.fill({ color: 0x02060c, alpha: 0.34 });
      // Aerodynamic bullet nose fuselage
      poly([
        [-27, -7.8],
        [18, -7.8],
        [34, 0],
        [18, 7.8],
        [-27, 7.8],
      ]);
      g.fill(broken ? 0x3b151a : 0xf8fafc);
      g.stroke({ width: 2.6, color: strokeCol });
      // Center stripe + roof vents
      g.beginPath();
      g.moveTo(...xf(-23, -3.5)).lineTo(...xf(19, -3.5));
      g.moveTo(...xf(-23, 3.5)).lineTo(...xf(19, 3.5));
      g.stroke({ width: 2.2, color: strokeCol });
      // Articulation seam
      g.beginPath();
      g.moveTo(...xf(-4, -7.4)).lineTo(...xf(-4, 7.4));
      g.stroke({ width: 2, color: 0x64748b });
      // Curved cockpit windshield
      poly([
        [12, -4.5],
        [24.5, -2.5],
        [24.5, 2.5],
        [12, 4.5],
      ]);
      g.fill(0x0f172a);
      // Warm twin headlights + rear taillights
      g.beginPath();
      g.circle(...xf(28, -2.8), 1.7);
      g.circle(...xf(28, 2.8), 1.7);
      g.fill(0xfef08a);
      g.beginPath();
      g.circle(...xf(-26, -4.6), 1.6);
      g.circle(...xf(-26, 4.6), 1.6);
      g.fill(0xef4444);
    } else {
      // 3-car sleek elevated regional EMU (Stadler FLIRT/KISS)
      if (!broken) {
        poly([
          [29, 0],
          [56, -12],
          [56, 12],
        ]);
        g.fill({ color: 0xe0f2fe, alpha: 0.18 });
      }
      for (const off of [-20, 0, 20]) {
        poly([
          [off - 9.2, -5.5],
          [off + 9.2, -5.5],
          [off + 9.2, 10.2],
          [off - 9.2, 10.2],
        ]);
        g.fill({ color: 0x02060c, alpha: 0.3 });
        poly([
          [off - 9, -7.8],
          [off + 9, -7.8],
          [off + 9, 7.8],
          [off - 9, 7.8],
        ]);
        g.fill(fillBody);
        g.stroke({ width: 2.3, color: strokeCol });
        // Roof AC pod
        poly([
          [off - 4, -3.5],
          [off + 4, -3.5],
          [off + 4, 3.5],
          [off - 4, 3.5],
        ]);
        g.fill(0x475569);
      }
      // Front cab glass & headlights
      poly([
        [22, -4.8],
        [28.5, -3.2],
        [28.5, 3.2],
        [22, 4.8],
      ]);
      g.fill(0x0f172a);
      g.beginPath();
      g.circle(...xf(29, -4.2), 1.6);
      g.circle(...xf(29, 4.2), 1.6);
      g.fill(0xfef08a);
      g.beginPath();
      g.circle(...xf(-29, -4.2), 1.6);
      g.circle(...xf(-29, 4.2), 1.6);
      g.fill(0xef4444);
    }
  } else if (mode === 'metro') {
    // 3-car stainless steel metro EMU
    for (const off of [-16, 0, 16]) {
      poly([
        [off - 7, -7.2],
        [off + 7, -7.2],
        [off + 7, 7.2],
        [off - 7, 7.2],
      ]);
      g.fill(broken ? 0x3b151a : 0xcbd5e1);
      g.stroke({ width: 2.2, color: strokeCol });
      // Roof livery stripe
      g.beginPath();
      g.moveTo(...xf(off - 5.5, 0)).lineTo(...xf(off + 5.5, 0));
      g.stroke({ width: 3.0, color: strokeCol });
    }
    // Front windshield & lights
    poly([
      [18.5, -4.5],
      [22.5, -3.5],
      [22.5, 3.5],
      [18.5, 4.5],
    ]);
    g.fill(0x0f172a);
    g.beginPath();
    g.circle(...xf(23, -3.8), 1.4);
    g.circle(...xf(23, 3.8), 1.4);
    g.fill(0xfef08a);
    g.beginPath();
    g.circle(...xf(-23, -3.8), 1.4);
    g.circle(...xf(-23, 3.8), 1.4);
    g.fill(0xef4444);
  } else if (mode === 'tram') {
    // 2-car articulated streetcar with center bellows & roof pantograph
    if (!broken) {
      poly([
        [21, 0],
        [46, -11],
        [46, 11],
      ]);
      g.fill({ color: 0xfff4d6, alpha: surge ? 0.28 : 0.18 });
    }
    // Drop shadow
    poly([
      [-21, -5],
      [21, -5],
      [21, 9.6],
      [-21, 9.6],
    ]);
    g.fill({ color: 0x02060c, alpha: 0.3 });
    for (const off of [-11.5, 11.5]) {
      poly([
        [off - 9.2, -7.2],
        [off + 9.2, -7.2],
        [off + 9.2, 7.2],
        [off - 9.2, 7.2],
      ]);
      g.fill(fillBody);
      g.stroke({ width: 2.5, color: strokeCol });
    }
    // Center bellows accordion
    poly([
      [-2.8, -5.2],
      [2.8, -5.2],
      [2.8, 5.2],
      [-2.8, 5.2],
    ]);
    g.fill(0x334155);
    // Diamond pantograph frame on front car roof
    g.beginPath();
    g.moveTo(...xf(6, 0)).lineTo(...xf(11, -4.5)).lineTo(...xf(15, 0)).lineTo(...xf(11, 4.5)).closePath();
    g.stroke({ width: 1.5, color: 0xe2e8f0, alpha: 0.85 });
    // Windshield + twin headlights + red taillights
    poly([
      [16.5, -4.6],
      [20.5, -3.8],
      [20.5, 3.8],
      [16.5, 4.6],
    ]);
    g.fill(0x0f172a);
    g.beginPath();
    g.circle(...xf(21, -4.2), 1.5);
    g.circle(...xf(21, 4.2), 1.5);
    g.fill(0xfef08a);
    g.beginPath();
    g.circle(...xf(-21, -4.2), 1.5);
    g.circle(...xf(-21, 4.2), 1.5);
    g.fill(0xef4444);
  } else {
    // Low-floor city Bus (standard, articulated, or bi-articulated)
    const isBiArtic = variantId === 'hess-lightram-25';
    const isArtic = variantId === 'mercedes-citaro-g' || isBiArtic;
    const halfL = isBiArtic ? 19.5 : isArtic ? 16.5 : 13;
    if (!broken) {
      poly([
        [halfL + 1, 0],
        [halfL + 26, -10],
        [halfL + 26, 10],
      ]);
      g.fill({ color: 0xfff4d6, alpha: surge ? 0.28 : 0.18 });
    }
    // Shadow
    poly([
      [-halfL + 1, -5.2],
      [halfL + 1, -5.2],
      [halfL + 1, 9.8],
      [-halfL + 1, 9.8],
    ]);
    g.fill({ color: 0x02060c, alpha: 0.3 });
    // Body hull
    poly([
      [-halfL, -7.8],
      [halfL - 2, -7.8],
      [halfL, -5.5],
      [halfL, 5.5],
      [halfL - 2, 7.8],
      [-halfL, 7.8],
    ]);
    g.fill(fillBody);
    g.stroke({ width: 2.5, color: strokeCol });
    if (isArtic) {
      g.beginPath();
      g.moveTo(...xf(isBiArtic ? -6 : 0, -6.8)).lineTo(...xf(isBiArtic ? -6 : 0, 6.8));
      if (isBiArtic) {
        g.moveTo(...xf(6, -6.8)).lineTo(...xf(6, 6.8));
      }
      g.stroke({ width: 2.6, color: 0x334155 });
    }
    // Load bar on roof + AC pod
    const innerSpan = halfL * 2 - 10;
    const fillLen = Math.max(4, innerSpan * loadRatio);
    poly([
      [-halfL + 3, -3.5],
      [-halfL + 3 + fillLen, -3.5],
      [-halfL + 3 + fillLen, 3.5],
      [-halfL + 3, 3.5],
    ]);
    g.fill(broken ? 0xef4444 : colorHex);
    // AC pod
    poly([
      [-halfL + 4, -2.5],
      [-halfL + 9, -2.5],
      [-halfL + 9, 2.5],
      [-halfL + 4, 2.5],
    ]);
    g.fill({ color: 0x94a3b8, alpha: 0.55 });
    // Front windshield
    poly([
      [halfL - 5.5, -5.2],
      [halfL - 1.2, -4.4],
      [halfL - 1.2, 4.4],
      [halfL - 5.5, 5.2],
    ]);
    g.fill(0x0f172a);
    // Headlights + rear taillights
    g.beginPath();
    g.circle(...xf(halfL + 0.4, -4.4), 1.5);
    g.circle(...xf(halfL + 0.4, 4.4), 1.5);
    g.fill(0xfef08a);
    g.beginPath();
    g.circle(...xf(-halfL - 0.3, -4.4), 1.4);
    g.circle(...xf(-halfL - 0.3, 4.4), 1.4);
    g.fill(0xef4444);
  }

  // Hazard flashers & alert ring if broken down
  if (broken) {
    g.beginPath();
    g.circle(pos.x, pos.y, flash ? 23 : 15);
    g.fill({ color: 0xef4444, alpha: flash ? 0.34 : 0.14 });
    g.stroke({ width: 2.6, color: 0xfb7185, alpha: 0.94 });
    // Amber hazard corner dots
    if (flash) {
      g.beginPath();
      g.circle(...xf(11, -7.5), 2.3);
      g.circle(...xf(11, 7.5), 2.3);
      g.circle(...xf(-11, -7.5), 2.3);
      g.circle(...xf(-11, 7.5), 2.3);
      g.fill(0xfbbf24);
    }
  }
}

export function drawGatewayAsset(
  g: import('pixi.js').Graphics,
  kind: InternationalGatewayDef['kind'],
  pos: Vec2,
  theme: ThemeMode,
  coreGlow: number
): void {
  const { x, y } = pos;
  const dark = theme === 'dark';
  const gold = dark ? 0xfbbf24 : 0xd97706;

  if (kind === 'airport') {
    // Concrete apron pad with shadow
    g.beginPath();
    g.roundRect(x - 144, y - 92, 292, 192, 18);
    g.fill({ color: 0x02060c, alpha: dark ? 0.36 : 0.14 });
    g.beginPath();
    g.roundRect(x - 148, y - 96, 296, 192, 16);
    g.fill({ color: dark ? 0x1a2636 : 0xdbe4ee, alpha: 0.96 });
    g.stroke({ width: 2.6, color: gold, alpha: 0.65 });

    // Dual parallel runways with threshold piano keys & center dashes
    for (const ry of [-46, 50]) {
      g.beginPath();
      g.rect(x - 134, y + ry - 15, 268, 30);
      g.fill(dark ? 0x0f172a : 0x64748b);
      g.beginPath();
      for (let rx = -102; rx <= 102; rx += 30) {
        g.moveTo(x + rx, y + ry).lineTo(x + rx + 14, y + ry);
      }
      g.stroke({ width: 2.2, color: 0xf8fafc, alpha: 0.78 });
      // Threshold stripes
      g.beginPath();
      for (const tx of [-126, 118]) {
        for (const ty of [-9, -3, 3, 9]) {
          g.moveTo(x + tx, y + ry + ty).lineTo(x + tx + 8, y + ry + ty);
        }
      }
      g.stroke({ width: 2.0, color: 0xf8fafc, alpha: 0.85 });
    }
    // Concourse terminal wings + jetbridges
    g.beginPath();
    g.moveTo(x - 42, y - 16).lineTo(x - 62, y - 32);
    g.moveTo(x + 42, y - 16).lineTo(x + 62, y - 32);
    g.moveTo(x - 42, y + 16).lineTo(x - 62, y + 34);
    g.moveTo(x + 42, y + 16).lineTo(x + 62, y + 34);
    g.stroke({ width: 4.5, color: dark ? 0x475569 : 0x94a3b8 });
    g.beginPath();
    g.roundRect(x - 64, y - 18, 128, 36, 9);
    g.fill(dark ? 0x253b59 : 0xf8fafc);
    g.stroke({ width: 2.4, color: gold, alpha: 0.94 });
    // Control tower octagon
    g.beginPath();
    g.circle(x + 92, y, 11);
    g.fill(dark ? 0x334155 : 0xe2e8f0);
    g.stroke({ width: 2.2, color: 0x38bdf8 });
    g.beginPath();
    g.circle(x + 92, y, 4);
    g.fill(0xfef08a);
  } else if (kind === 'cruise-port') {
    // Concrete shoreline terminal quay on land
    g.beginPath();
    g.roundRect(x - 108, y - 50, 216, 74, 12);
    g.fill({ color: dark ? 0x332721 : 0xe8dccb, alpha: 0.96 });
    g.stroke({ width: 2.4, color: gold, alpha: 0.72 });
    // Terminal hall on quay with skylight ridge
    g.beginPath();
    g.roundRect(x - 62, y - 34, 124, 42, 8);
    g.fill(dark ? 0x4d3a2f : 0xfffaf2);
    g.stroke({ width: 2.4, color: gold, alpha: 0.92 });
    g.beginPath();
    g.moveTo(x - 48, y - 13).lineTo(x + 48, y - 13);
    g.stroke({ width: 2.4, color: 0x38bdf8, alpha: 0.65 });

    // Twin harbor finger piers extending south directly into open bay water
    for (const px of [-78, 78]) {
      g.beginPath();
      g.roundRect(x + px - 10, y + 18, 20, 88, 5);
      g.fill(dark ? 0x3a2f29 : 0xd6c7b4);
      g.stroke({ width: 2, color: dark ? 0x6b5648 : 0x9c8669 });
    }
    // Boarding gangway connecting quay to moored ship
    g.beginPath();
    g.moveTo(x - 16, y + 20).lineTo(x - 16, y + 58);
    g.moveTo(x + 16, y + 20).lineTo(x + 16, y + 58);
    g.stroke({ width: 4, color: gold, alpha: 0.85 });

    // Moored luxury cruise ship hull sitting directly in harbor water south of shore
    const sy = y + 78;
    // Water reflection shadow
    g.beginPath();
    g.poly([x - 104, sy - 14, x + 90, sy - 14, x + 126, sy + 6, x + 90, sy + 24, x - 104, sy + 24], true);
    g.fill({ color: 0x02060c, alpha: dark ? 0.42 : 0.18 });
    // White hull
    g.beginPath();
    g.poly([x - 106, sy - 18, x + 88, sy - 18, x + 124, sy, x + 88, sy + 18, x - 106, sy + 18], true);
    g.fill(0xf8fafc);
    g.stroke({ width: 2.4, color: gold, alpha: 0.92 });
    // Stepped upper decks
    g.beginPath();
    g.roundRect(x - 86, sy - 12, 152, 24, 5);
    g.fill(0xe2e8f0);
    // Pool deck turquoise patches
    g.beginPath();
    g.roundRect(x - 42, sy - 6.5, 28, 13, 3);
    g.roundRect(x + 4, sy - 6.5, 22, 13, 3);
    g.fill(dark ? 0x0d9488 : 0x14b8a6);
    // Twin navy funnels
    for (const fx of [-66, -48]) {
      g.beginPath();
      g.roundRect(x + fx, sy - 6, 12, 12, 2);
      g.fill(0x1e3a5f);
      g.stroke({ width: 1.5, color: gold });
    }
    // Navigation bridge glass at bow
    g.beginPath();
    g.roundRect(x + 56, sy - 9, 12, 18, 3);
    g.fill(0x0f172a);
  } else if (kind === 'highway-bridge') {
    // Highway Intercity Gate / Toll Plaza & Viaduct Approach
    g.beginPath();
    g.roundRect(x - 104, y - 56, 208, 112, 12);
    g.fill({ color: dark ? 0x1e2c3c : 0xdce6f0, alpha: 0.94 });
    g.stroke({ width: 2.4, color: gold, alpha: 0.72 });
    // Dual carriageway deck
    g.beginPath();
    g.roundRect(x - 118, y - 24, 236, 48, 6);
    g.fill(dark ? 0x263445 : 0x94a3b8);
    // Toll canopy gantry across lanes
    g.beginPath();
    g.roundRect(x - 24, y - 40, 48, 80, 6);
    g.fill(dark ? 0x334155 : 0xf8fafc);
    g.stroke({ width: 2.4, color: gold, alpha: 0.95 });
    g.beginPath();
    g.moveTo(x - 96, y).lineTo(x + 96, y);
    g.stroke({ width: 2.2, color: 0xfbbf24, alpha: 0.65 });
  } else {
    // Euro-Rail Terminus: grand arched glass train shed + track fan + forecourt
    g.beginPath();
    g.roundRect(x - 126, y - 70, 252, 140, 14);
    g.fill({ color: dark ? 0x1e2c3c : 0xdce6f0, alpha: 0.95 });
    g.stroke({ width: 2.6, color: gold, alpha: 0.72 });
    // Multi-track approach fan
    g.beginPath();
    for (const ty of [-44, -22, 0, 22, 44]) {
      g.moveTo(x - 122, y + ty).lineTo(x + 122, y + ty);
    }
    g.stroke({ width: 2.5, color: dark ? 0x64748b : 0x475569, alpha: 0.85 });
    // Forecourt plaza semicircle on south side
    g.beginPath();
    g.roundRect(x - 52, y + 48, 104, 24, 10);
    g.fill(dark ? 0x26384d : 0xf1f5f9);
    // Grand vaulted glass canopy with structural ribs
    g.beginPath();
    g.roundRect(x - 70, y - 52, 140, 100, 12);
    g.fill({ color: dark ? 0x27425c : 0xf1f5f9, alpha: 0.88 });
    g.stroke({ width: 2.8, color: gold, alpha: 0.94 });
    g.beginPath();
    for (let rx = -52; rx <= 52; rx += 26) {
      g.moveTo(x + rx, y - 50).lineTo(x + rx, y + 46);
    }
    g.stroke({ width: 2.0, color: coreGlow, alpha: 0.55 });
  }
}

export function drawLandmarkAsset(
  g: import('pixi.js').Graphics,
  kind: LandmarkDef['kind'],
  pos: Vec2,
  radius: number,
  theme: ThemeMode,
  pal: {
    coreGlow: number;
    parkFill: number;
    parkStroke: number;
    roofHigh: number;
    roofStroke: number;
    bridgeLight: number;
  }
): void {
  const { x, y } = pos;
  const dark = theme === 'dark';
  const r = Math.min(58, Math.max(34, radius * 0.52));

  // Ground plaza halo
  g.beginPath();
  g.circle(x, y, r + 15);
  g.fill({ color: pal.coreGlow, alpha: dark ? 0.08 : 0.06 });
  g.stroke({ width: 1.5, color: pal.coreGlow, alpha: 0.34 });

  if (kind === 'stadium') {
    g.beginPath();
    g.ellipse(x + 4, y + 5, r * 1.18, r * 0.84);
    g.fill({ color: 0x02060c, alpha: dark ? 0.35 : 0.14 });
    g.beginPath();
    g.ellipse(x, y, r * 1.18, r * 0.84);
    g.fill(dark ? 0x2c3f58 : 0xe2e8f0);
    g.stroke({ width: 3.4, color: dark ? 0x60a5fa : 0x2563eb, alpha: 0.9 });
    // Inner pitch + center line + center circle
    g.beginPath();
    g.ellipse(x, y, r * 0.72, r * 0.48);
    g.fill(0x15803d);
    g.stroke({ width: 1.6, color: 0xf8fafc, alpha: 0.7 });
    g.beginPath();
    g.moveTo(x, y - r * 0.46).lineTo(x, y + r * 0.46);
    g.stroke({ width: 1.4, color: 0xf8fafc, alpha: 0.65 });
    g.beginPath();
    g.circle(x, y, r * 0.14);
    g.stroke({ width: 1.4, color: 0xf8fafc, alpha: 0.65 });
    // Floodlight pylons
    for (const [lx, ly] of [
      [-r * 0.92, -r * 0.6],
      [r * 0.92, -r * 0.6],
      [-r * 0.92, r * 0.6],
      [r * 0.92, r * 0.6],
    ]) {
      g.beginPath();
      g.circle(x + lx, y + ly, 4);
      g.fill(0xfef08a);
    }
  } else if (kind === 'cathedral') {
    // Cruciform nave with shadow & copper ribbed dome
    g.beginPath();
    g.rect(x - r * 0.88 + 4, y - r * 0.28 + 4, r * 1.76, r * 0.56);
    g.rect(x - r * 0.28 + 4, y - r * 0.88 + 4, r * 0.56, r * 1.76);
    g.fill({ color: 0x02060c, alpha: dark ? 0.35 : 0.14 });
    g.beginPath();
    g.rect(x - r * 0.92, y - r * 0.28, r * 1.84, r * 0.56);
    g.rect(x - r * 0.28, y - r * 0.92, r * 0.56, r * 1.84);
    g.fill(dark ? 0x453932 : 0xeae1d5);
    g.stroke({ width: 2.0, color: 0xd97706, alpha: 0.88 });
    g.beginPath();
    g.circle(x, y, r * 0.38);
    g.fill(dark ? 0x0f766e : 0x2dd4bf);
    g.stroke({ width: 2.2, color: 0xfbbf24, alpha: 0.92 });
    g.beginPath();
    g.circle(x, y, r * 0.14);
    g.fill(0xfde68a);
  } else if (kind === 'campus') {
    g.beginPath();
    g.roundRect(x - r * 0.88, y - r * 0.7, r * 1.76, r * 1.4, 7);
    g.fill(pal.parkFill);
    g.stroke({ width: 2.0, color: pal.parkStroke });
    // Quad lawn cross walkways
    g.beginPath();
    g.moveTo(x - r * 0.6, y).lineTo(x + r * 0.6, y);
    g.moveTo(x, y - r * 0.45).lineTo(x, y + r * 0.45);
    g.stroke({ width: 2.5, color: dark ? 0x334155 : 0xf1f5f9, alpha: 0.65 });
    // U-shaped academic wings
    g.beginPath();
    g.rect(x - r * 0.78, y - r * 0.6, r * 1.56, r * 0.24);
    g.rect(x - r * 0.78, y + r * 0.36, r * 1.56, r * 0.24);
    g.rect(x - r * 0.78, y - r * 0.6, r * 0.24, r * 1.2);
    g.fill(pal.roofHigh);
    g.stroke({ width: 1.5, color: pal.roofStroke });
  } else if (kind === 'lighthouse') {
    g.beginPath();
    g.circle(x, y, r * 0.56);
    g.fill(dark ? 0x334155 : 0xcbd5e1);
    g.stroke({ width: 2, color: dark ? 0x64748b : 0x94a3b8 });
    g.beginPath();
    g.circle(x, y, r * 0.36);
    g.fill(0xfef2f2);
    g.stroke({ width: 3.8, color: 0xef4444 });
    // Rotating light beam cones
    g.beginPath();
    g.poly([x, y, x + r * 1.4, y - r * 0.45, x + r * 1.4, y + r * 0.45], true);
    g.fill({ color: 0xfef08a, alpha: dark ? 0.14 : 0.1 });
    g.beginPath();
    g.circle(x, y, r * 0.15);
    g.fill(0xfbbf24);
  } else if (kind === 'citadel') {
    const pts: number[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? r * 0.96 : r * 0.64;
      pts.push(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
    }
    g.beginPath();
    g.poly(pts, true);
    g.fill(dark ? 0x334155 : 0xd6d3d1);
    g.stroke({ width: 2.6, color: pal.bridgeLight, alpha: 0.88 });
    g.beginPath();
    g.roundRect(x - r * 0.32, y - r * 0.32, r * 0.64, r * 0.64, 4);
    g.fill(pal.roofHigh);
    g.stroke({ width: 1.8, color: pal.roofStroke });
  } else if (kind === 'observatory') {
    g.beginPath();
    g.circle(x + 3, y + 4, r * 0.74);
    g.fill({ color: 0x02060c, alpha: dark ? 0.32 : 0.14 });
    g.beginPath();
    g.circle(x, y, r * 0.74);
    g.fill(dark ? 0xcbd5e1 : 0x94a3b8);
    g.stroke({ width: 2.6, color: 0x38bdf8 });
    g.beginPath();
    g.rect(x - 4.5, y - r * 0.74, 9, r * 0.82);
    g.fill(dark ? 0x0f172a : 0x334155);
    g.beginPath();
    g.circle(x, y, r * 0.16);
    g.fill(0x38bdf8);
  } else {
    // Vaulted market hall with colonnade ribs
    g.beginPath();
    g.roundRect(x - r * 0.98, y - r * 0.58, r * 1.96, r * 1.16, 9);
    g.fill(dark ? 0x453024 : 0xeaddcf);
    g.stroke({ width: 2.4, color: 0xf59e0b, alpha: 0.9 });
    g.beginPath();
    for (let rx = -r * 0.72; rx <= r * 0.72; rx += r * 0.36) {
      g.moveTo(x + rx, y - r * 0.54).lineTo(x + rx, y + r * 0.54);
    }
    g.stroke({ width: 1.5, color: 0xfde68a, alpha: 0.45 });
    g.beginPath();
    g.moveTo(x - r * 0.9, y).lineTo(x + r * 0.9, y);
    g.stroke({ width: 2.4, color: 0xfde68a, alpha: 0.75 });
  }
}
