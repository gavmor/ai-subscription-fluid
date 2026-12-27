export const FLOW_MAT_FLUID = 0;
export const FLOW_MAT_STONE = 1;
/** Backwards-compatible alias for medium masonry stone. */
export const FLOW_MAT_CASTLE = FLOW_MAT_STONE;
export const FLOW_MAT_SLUDGE = 2;
export const FLOW_MAT_SPENT = 3;
export const FLOW_MAT_GAS = 4;
/** Soft sandstone / plaster exterior cladding and battlements (erodes quickly). */
export const FLOW_MAT_PLASTER = 5;
/** Hard iron-granite internal skeleton ("bones" — resists corrosion). */
export const FLOW_MAT_BONE = 6;

export const FLOW_SOLID_MATERIALS = [FLOW_MAT_PLASTER, FLOW_MAT_STONE, FLOW_MAT_BONE] as const;

export type ObstacleMaterialCode = 'S' | '#' | 'B';

export interface ObstacleMaterialSpec {
  id: number;
  code: ObstacleMaterialCode;
  label: string;
  /** Relative corrosion rate multiplier (>1 softer, <1 harder). */
  wearMultiplier: number;
  /** Stoichiometric neutralization factor (higher = neutralizes acid faster). */
  stoich: number;
  gasChance: number;
  fizzImpulse: number;
  density: number;
  viscosity: number;
  springStiffness: number;
  springBreakCharge: number;
  intactRgb: readonly [number, number, number];
  pittedRgb: readonly [number, number, number];
  swatchHex: string;
}

export const OBSTACLE_MATERIALS: readonly ObstacleMaterialSpec[] = [
  {
    id: FLOW_MAT_PLASTER,
    code: 'S',
    label: 'Sandstone (soft)',
    wearMultiplier: 2.6,
    stoich: 0.55,
    gasChance: 0.36,
    fizzImpulse: 0.032,
    density: 1.25,
    viscosity: 0.9,
    springStiffness: 0.22,
    springBreakCharge: 0.5,
    intactRgb: [204, 184, 148],
    pittedRgb: [122, 96, 66],
    swatchHex: '#ccb894',
  },
  {
    id: FLOW_MAT_STONE,
    code: '#',
    label: 'Cut stone',
    wearMultiplier: 1.0,
    stoich: 1.05,
    gasChance: 0.26,
    fizzImpulse: 0.025,
    density: 1.35,
    viscosity: 0.94,
    springStiffness: 0.35,
    springBreakCharge: 0.35,
    intactRgb: [142, 149, 158],
    pittedRgb: [73, 54, 43],
    swatchHex: '#8e959e',
  },
  {
    id: FLOW_MAT_BONE,
    code: 'B',
    label: 'Iron-granite bones (hard)',
    wearMultiplier: 0.08,
    stoich: 3.0,
    gasChance: 0.12,
    fizzImpulse: 0.014,
    density: 1.5,
    viscosity: 0.98,
    springStiffness: 0.55,
    springBreakCharge: 0.2,
    intactRgb: [78, 88, 102],
    pittedRgb: [98, 56, 44],
    swatchHex: '#4e5866',
  },
];

export const OBSTACLE_IDS = ['castle', 'vault', 'baffles', 'bridge', 'geode', 'reef'] as const;
export type ObstacleId = (typeof OBSTACLE_IDS)[number];

export const COMPOSITION_IDS = ['native', 'soft', 'stone', 'armored', 'inverted'] as const;
export type CompositionId = (typeof COMPOSITION_IDS)[number];

export interface CompositionPreset {
  id: CompositionId;
  label: string;
  description: string;
  remap: (code: ObstacleMaterialCode) => number;
}

export const COMPOSITION_PRESETS: readonly CompositionPreset[] = [
  {
    id: 'native',
    label: 'Native blueprint',
    description: 'Each shape uses its signature soft/medium/hard anatomy.',
    remap: (c) => (c === 'S' ? FLOW_MAT_PLASTER : c === 'B' ? FLOW_MAT_BONE : FLOW_MAT_STONE),
  },
  {
    id: 'soft',
    label: 'All sandstone (soft)',
    description: 'Uniform 2.6× wear sandstone — pure volume and uptime race.',
    remap: () => FLOW_MAT_PLASTER,
  },
  {
    id: 'stone',
    label: 'Uniform cut stone',
    description: 'Homogeneous 1.0× stone with no soft skin or hard bones.',
    remap: () => FLOW_MAT_STONE,
  },
  {
    id: 'armored',
    label: 'Reinforced armor',
    description: 'Upgrades sandstone to stone and stone to hard iron-granite.',
    remap: (c) => (c === 'S' ? FLOW_MAT_STONE : FLOW_MAT_BONE),
  },
  {
    id: 'inverted',
    label: 'Inverted (soft ↔ hard)',
    description: 'Swaps soft sandstone and hard iron-granite bones.',
    remap: (c) => (c === 'S' ? FLOW_MAT_BONE : c === 'B' ? FLOW_MAT_PLASTER : FLOW_MAT_STONE),
  },
];

export interface ObstaclePreset {
  id: ObstacleId;
  label: string;
  tagline: string;
  /** 42 rows × 32 cols of '.', 'S' (sandstone), '#' (stone), 'B' (iron-granite). */
  grid: readonly string[];
}

// 1. Composite castle (original silhouette with spire, window, doorway, and internal bones).
const CASTLE_GRID = [
  '...............S................',
  '...............SS...............',
  '..............SSSS..............',
  '..............S##S..............',
  '.............S#BB#S.............',
  '............S##BB##S............',
  '............S##BB##S............',
  '...........SS##BB##S............',
  '............S##BB#S.............',
  '............S#BBB#S.............',
  '............SBBBBBS.............',
  '............BB#..BB.............',
  '............BB...BB.............',
  '............BB...BB.............',
  '............BB...BB.............',
  '............SBBBBBS.............',
  '............S##BB#S.............',
  '............S##BB#S.............',
  '......SS....S##BB###S...S.......',
  '......SS..SS###BB###S..SSS......',
  '......SS#######BB#######SS......',
  '......SS#######BB#######SS......',
  '......SSBBBBBBBBBBBBBBBBSS......',
  '......SS#B#####BB#####B#SS......',
  '.SSS.SSS#B#####BB#####B#SSS..SS.',
  '.SSS.SSS#B#####BB#####B#SSS.SSS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BBBBBBBBBBBBBBBBBBBB###SS.',
  '.SS###BBBBBBBBBBBBBBBBBBBB###SS.',
  'SSS###BB####BBBBBBBB####BB###SSS',
  'SSS###BB####BB....BB####BB###SSS',
  'SSS###BB####BB....BB####BB###SSS',
  'SSS###BB####BB....BB####BB###SSS',
  'SSS###BB###BB.....BB####BB###SSS',
  'SSS###BBBBBBB.....BBBBBBBB###SSS',
  '.SSBBBBBBBBBB......BBBBBBBBSS...',
] as const;

// 2. Armored vault: thick iron-granite shell with a narrow stone roof plug guarding a huge soft sandstone treasury.
const VAULT_GRID = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '............BBBBBBBB............',
  '.........BBBB##SS##BBBB.........',
  '.......BBBB###SSSS###BBBB.......',
  '......BBB####SSSSSS####BBB......',
  '.....BBB###SSSSSSSSSS###BBB.....',
  '....BBB##SSSSSSSSSSSSSS##BBB....',
  '...BBB##SSSSSSSSSSSSSSSS##BBB...',
  '...BB##SSSSSSSSSSSSSSSSSS##BB...',
  '..BBB#SSSSSS########SSSSSS#BBB..',
  '..BB##SSSSS##SSSSSS##SSSSS##BB..',
  '..BB##SSSS#SSSSSSSSSS#SSSS##BB..',
  '..BB##SSSS#SSSSSSSSSS#SSSS##BB..',
  '..BB##SSSS#SSSS..SSSS#SSSS##BB..',
  '..BB##SSSS#SSS....SSS#SSSS##BB..',
  '..BB##SSSS#SSS....SSS#SSSS##BB..',
  '..BB##SSSS#SSSS..SSSS#SSSS##BB..',
  '..BB##SSSS#SSSSSSSSSS#SSSS##BB..',
  '..BB##SSSS##SSSSSSSS##SSSS##BB..',
  '..BB##SSSSSS########SSSSSS##BB..',
  '..BB##SSSSSSSSSSSSSSSSSSSS##BB..',
  '..BB##SSSSSSSSSSSSSSSSSSSS##BB..',
  '..BB##SSSSSSSSSSSSSSSSSSSS##BB..',
  '..BB##SSSSSSSSSSSSSSSSSSSS##BB..',
  '..BB###SSSSSSSSSSSSSSSSSS###BB..',
  '..BB####SSSSSSSSSSSSSSSS####BB..',
  '..BBB####SSSSSSSSSSSSSS####BBB..',
  '..BBB#####SSSSSSSSSSSS#####BBB..',
  '..BBBB######SSSSSSSS######BBBB..',
  '..BBBB####################BBBB..',
  '..BBBBBBBB####....####BBBBBBBB..',
  '..BBBBBBBB###......###BBBBBBBB..',
  '..BBBBBBBB###......###BBBBBBBB..',
  '..BBBBBBBBBB........BBBBBBBBBB..',
  '..BBBBBBBBBB........BBBBBBBBBB..',
] as const;

// 3. Cascade baffles: staggered pooling catch-trays so trapped acid keeps reacting even during cooldowns.
const BAFFLES_GRID = [
  '................................',
  '................................',
  '................................',
  '.......#................#.......',
  '.......#S..............S#.......',
  '.......#SSSSSSSSSSSSSSSS#.......',
  '.......##################.......',
  '........#####SSSSSS#####........',
  '................................',
  '................................',
  '................................',
  '................................',
  '............#.................B.',
  '............##...............BB.',
  '............###SSSSSS#######BBB.',
  '............###SSSSSS########BB.',
  '............BBBB####BBBBBBBBBBB.',
  '.............BB......BBBBBBBBB..',
  '................................',
  '................................',
  '................................',
  '................................',
  '.B.................#............',
  '.BB...............##............',
  '.BBB#######SSSSSS###............',
  '.BB########SSSSSS###............',
  '.BBBBBBBBBBB####BBBB............',
  '..BBBBBBBBB......BB.............',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '....B......................B....',
  '....BB....................BB....',
  '....BB#..................#BB....',
  '....BB###SSSSSS##SSSSSS###BB....',
  '....BBB##################BBB....',
  '....BBBBBBBB###..###BBBBBBBB....',
  '.....BBBBBBB........BBBBBBB.....',
  '.....BBBBBBBB......BBBBBBBB.....',
  '......BBBBBBB......BBBBBBB......',
] as const;

// 4. Truss arch bridge: sandstone roadway over cut-stone spandrels and twin curved iron-granite arch ribs.
const BRIDGE_GRID = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.SS..SS..SS..SS..SS..SS..SS..SS.',
  'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
  'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
  '################################',
  '################################',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BB###BBBBBB####BB####BBBBBB###BB',
  'BB##BB####BB##BBBB##BB####BB##BB',
  'BB#BB######BBBB##BBBB######BB#BB',
  'BBBB##SSSS##BB####BB##SSSS##BBBB',
  'BBB##SSSSSS##B####B##SSSSSS##BBB',
  'BBB#SS####SS#B####B#SS####SS#BBB',
  'BB##S##BB##S#BB##BB#S##BB##S##BB',
  'BB####BBBB###BB##BB###BBBB####BB',
  'BB###BB..BB##BB##BB##BB..BB###BB',
  'BB##BB....BB#BB##BB#BB....BB##BB',
  'BB##B......BBBB##BBBB......B##BB',
  'BB#BB.......BBB##BBB.......BB#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#B.........BB##BB.........B#BB',
  'BB#BB.......BBB##BBB.......BB#BB',
  'BB##B.......BBB##BBB.......B##BB',
  'BBBBBB.....BBBBBBBBBB.....BBBBBB',
  'BBBBBBB....BBBBBBBBBB....BBBBBBB',
  'BBBBBBB....BBBBBBBBBB....BBBBBBB',
] as const;

// 5. Concentric geode: alternating sandstone/stone/iron-granite onion rings on a stone cradle.
const GEODE_GRID: readonly string[] = (() => {
  const rows: string[] = [];
  const cx = 15.5;
  const cy = 20.5;
  const rx = 13.5;
  const ry = 14.2;
  for (let y = 0; y < 42; y++) {
    let row = '';
    for (let x = 0; x < 32; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const r = Math.hypot(nx, ny);
      if (r <= 1.0) {
        if (r > 0.82) row += 'S';
        else if (r > 0.64) row += '#';
        else if (r > 0.48) row += 'B';
        else if (r > 0.24) row += 'S';
        else row += 'B';
      } else if (y >= 34 && y <= 41) {
        const distX = Math.abs(x - cx);
        if (y >= 39 && distX >= 3 && distX <= 12.5) row += 'B';
        else if (distX >= 4 && distX <= 11.5) row += distX > 9.5 ? 'B' : '#';
        else row += '.';
      } else {
        row += '.';
      }
    }
    rows.push(row);
  }
  return rows;
})();

// 6. Porous sandstone reef: high-porosity karst monolith dominated by soft sandstone with thin iron-granite mineral veins.
const REEF_GRID = [
  '................................',
  '................................',
  '................................',
  '................................',
  '........SSS..........SS.........',
  '.......SSSSS........SSSS........',
  '......SSSSSSS..SS..SSSSSS.......',
  '.....SSSSSSSS.SSSS.SSSSSSS......',
  '....SSSS#SSSS.SSSS.SSSS#SSS.....',
  '....SSS###SSSSSSSSSSSS###SS.....',
  '...SSSSS#SS...SSSS...SS#SSSS....',
  '...SSSSSSSS...SSSS...SSSSSSS....',
  '...SS#SSSSSS.SSBBSS.SSSSS#SS....',
  '...SS##SSSSSSSSBBSSSSSSS##SS....',
  '...SSSSS...SSSS##SSSS...SSSS....',
  '...SSSSS...SSSSSSSSSS...SSSS....',
  '...SSSSSS.SSSSS..SSSSS.SSSSS....',
  '...SSSSBBSSSSSS..SSSSSSBBSSS....',
  '...SSSSBBSSSSS....SSSSSBBSSS....',
  '...SSSS##SSSSSSSSSSSSSS##SSS....',
  '...SS...SSSSSSS##SSSSSSS..SS....',
  '...SS...SSSSSS####SSSSSS..SS....',
  '...SSSS.SSSSSS#SS#SSSSSS.SSS....',
  '...SSSSSS....SSSSSS....SSSSS....',
  '...SSSSSS....SSSSSS....SSSSS....',
  '...SSSS##SSS.SSBBSS.SSS##SSS....',
  '...SSS###SSSSSSBBSSSSSS###SS....',
  '...SSSS#SS...SSSSSS...SS#SSS....',
  '...SSSSSSS...SSSSSS...SSSSSS....',
  '...SSSSSS.SSSSS##SSSSS.SSSSS....',
  '...SSBBSS.SSSS####SSSS.SSBBS....',
  '...SSBBSSSSSSSS##SSSSSSSSBBS....',
  '...SS##SSSSS........SSSSS##S....',
  '...SSSSSSSSS........SSSSSSSS....',
  '...SSSS#SSSSS.SSSS.SSSSS#SSS....',
  '...SSS###SSSS.SSSS.SSSS###SS....',
  '...SSSS#SSSSSSSSSSSSSSSS#SSS....',
  '...SSSSSS####SS..SS####SSSSS....',
  '...SSSS###BBBB....BBBB###SSS....',
  '...SSS###BBBBB....BBBBB###SS....',
  '...###BBBBBBBB....BBBBBBBB##....',
  '...##BBBBBBBBB....BBBBBBBBB#....',
] as const;

export const OBSTACLE_PRESETS: readonly ObstaclePreset[] = [
  {
    id: 'castle',
    label: 'Composite castle',
    tagline: 'Soft sandstone cladding over cut stone and internal iron-granite bones.',
    grid: CASTLE_GRID,
  },
  {
    id: 'vault',
    label: 'Armored vault',
    tagline: 'Hard iron-granite dome with a narrow roof plug shielding a soft sandstone core.',
    grid: VAULT_GRID,
  },
  {
    id: 'baffles',
    label: 'Cascade baffles',
    tagline: 'Staggered pooling trays where trapped fluid keeps reacting during cooldowns.',
    grid: BAFFLES_GRID,
  },
  {
    id: 'bridge',
    label: 'Truss arch bridge',
    tagline: 'Sandstone roadbed and stone spandrels supported by curved iron-granite arch ribs.',
    grid: BRIDGE_GRID,
  },
  {
    id: 'geode',
    label: 'Concentric geode',
    tagline: 'Alternating soft, medium, and hard onion rings over a dense iron-granite core.',
    grid: GEODE_GRID,
  },
  {
    id: 'reef',
    label: 'Porous sandstone reef',
    tagline: 'Soft karst caverns threaded with thin iron-granite mineral veins—a volume race.',
    grid: REEF_GRID,
  },
];

export const OBSTACLE_BY_ID: Record<ObstacleId, ObstaclePreset> = Object.fromEntries(
  OBSTACLE_PRESETS.map((p) => [p.id, p]),
) as Record<ObstacleId, ObstaclePreset>;

export const COMPOSITION_BY_ID: Record<CompositionId, CompositionPreset> = Object.fromEntries(
  COMPOSITION_PRESETS.map((p) => [p.id, p]),
) as Record<CompositionId, CompositionPreset>;

export type ObstacleRect = readonly [number, number, number, number, number];

const RECT_CACHE = new Map<string, readonly ObstacleRect[]>();

/** Compiles an obstacle blueprint + material composition into vertically merged [x1, y1, x2, y2, matId] rects. */
export function buildObstacleRects(
  obstacleId: ObstacleId = 'castle',
  compositionId: CompositionId = 'native',
): readonly ObstacleRect[] {
  const key = `${obstacleId}:${compositionId}`;
  const cached = RECT_CACHE.get(key);
  if (cached) return cached;

  const preset = OBSTACLE_BY_ID[obstacleId] ?? OBSTACLE_BY_ID.castle;
  const composition = COMPOSITION_BY_ID[compositionId] ?? COMPOSITION_BY_ID.native;
  const rects: [number, number, number, number, number][] = [];

  preset.grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch !== 'S' && ch !== '#' && ch !== 'B') {
        x++;
        continue;
      }
      const mat = composition.remap(ch);
      let end = x + 1;
      while (end < row.length) {
        const next = row[end];
        if ((next !== 'S' && next !== '#' && next !== 'B') || composition.remap(next) !== mat) break;
        end++;
      }
      const x1 = 300 + x * 5;
      const x2 = 300 + end * 5;
      const y1 = 180 + y * 5;
      const previous = rects.find((r) => r[0] === x1 && r[2] === x2 && r[3] === y1 && r[4] === mat);
      if (previous) previous[3] += 5;
      else rects.push([x1, y1, x2, y1 + 5, mat]);
      x = end;
    }
  });

  RECT_CACHE.set(key, rects);
  return rects;
}

/** Exact cell-area share [0, 1] of each solid material for the selected obstacle + composition. */
export function obstacleMaterialShares(
  obstacleId: ObstacleId,
  compositionId: CompositionId,
): Record<number, number> {
  const preset = OBSTACLE_BY_ID[obstacleId] ?? OBSTACLE_BY_ID.castle;
  const composition = COMPOSITION_BY_ID[compositionId] ?? COMPOSITION_BY_ID.native;
  const counts: Record<number, number> = {
    [FLOW_MAT_PLASTER]: 0,
    [FLOW_MAT_STONE]: 0,
    [FLOW_MAT_BONE]: 0,
  };
  let total = 0;
  for (const row of preset.grid) {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === 'S' || ch === '#' || ch === 'B') {
        counts[composition.remap(ch)] += 1;
        total += 1;
      }
    }
  }
  if (total === 0) return counts;
  return {
    [FLOW_MAT_PLASTER]: counts[FLOW_MAT_PLASTER] / total,
    [FLOW_MAT_STONE]: counts[FLOW_MAT_STONE] / total,
    [FLOW_MAT_BONE]: counts[FLOW_MAT_BONE] / total,
  };
}
