/** A house blueprint: a sparse voxel map keyed by "x,y,z". */
export interface Blueprint {
  id: string;
  name: string;
  width: number;
  depth: number;
  height: number;
  blocks: Record<string, string>;
}

export const key = (x: number, y: number, z: number): string => `${x},${y},${z}`;

export const parseKey = (k: string): [number, number, number] => {
  const [x, y, z] = k.split(",").map(Number);
  return [x, y, z];
};

/** A block value with orientation properties, e.g. "spruce_stairs" or "spruce_stairs?facing=east". */
export interface BlockValue {
  id: string;
  props: Record<string, string>;
}

/** Stairs: facing (direction of ascent) + half; slabs: type; ladders: facing (away from the wall). */
export const withProps = (id: string, props?: Record<string, string>): string =>
  props && Object.keys(props).length
    ? `${id}?${Object.entries(props)
        .map(([k, v]) => `${k}=${v}`)
        .join("&")}`
    : id;

export const parseBlockValue = (v: string): BlockValue => {
  const [id, query] = v.split("?");
  const props: Record<string, string> = {};
  if (query) {
    for (const kv of query.split("&")) {
      const eq = kv.indexOf("=");
      if (eq > 0) props[kv.slice(0, eq)] = kv.slice(eq + 1);
    }
  }
  return { id, props };
};

/** Default orientation for a freshly painted orientable block. */
export const DEFAULT_PROPS: Record<string, Record<string, string>> = {
  stairs: { facing: "east", half: "bottom" },
  slab: { type: "bottom" },
  ladder: { facing: "south" },
};

export const slugify = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "house";

/** Villager build order: bottom-up, then row by row in a snake pattern so it looks natural. */
export function buildOrder(bp: Blueprint): Array<[number, number, number, string]> {
  return Object.entries(bp.blocks)
    .map(([k, id]) => [...parseKey(k), id] as [number, number, number, string])
    .sort((a, b) => {
      if (a[1] !== b[1]) return a[1] - b[1];
      if (a[2] !== b[2]) return a[2] - b[2];
      return a[2] % 2 === 0 ? a[0] - b[0] : b[0] - a[0];
    });
}

function box(
  blocks: Record<string, string>,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  id: string,
  hollow = false,
): void {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) {
        const edge = x === x0 || x === x1 || z === z0 || z === z1;
        if (!hollow || edge) blocks[key(x, y, z)] = id;
      }
}

function cottage(): Blueprint {
  const b: Record<string, string> = {};
  const W = 7, D = 7;
  box(b, 0, 0, 0, W - 1, 0, D - 1, "cobblestone");
  box(b, 0, 1, 0, W - 1, 3, D - 1, "oak_planks", true);
  for (const [x, z] of [[0, 0], [W - 1, 0], [0, D - 1], [W - 1, D - 1]]) box(b, x, 1, z, x, 3, z, "oak_log");
  b[key(3, 1, 0)] = "oak_door";
  delete b[key(3, 2, 0)];
  for (const [x, z] of [[1, 0], [5, 0], [0, 3], [6, 3], [3, 6]]) b[key(x, 2, z)] = "glass";
  for (let i = 0; i < 3; i++) box(b, i, 4 + i, i, W - 1 - i, 4 + i, D - 1 - i, i === 2 ? "dark_oak_planks" : "spruce_planks", i < 2);
  b[key(1, 1, 5)] = "crafting_table";
  b[key(5, 1, 5)] = "bookshelf";
  b[key(3, 3, 5)] = "torch";
  return { id: "cottage", name: "Oak Cottage", width: 9, depth: 9, height: 8, blocks: b };
}

function tower(): Blueprint {
  const b: Record<string, string> = {};
  box(b, 0, 0, 0, 4, 0, 4, "stone_bricks");
  box(b, 0, 1, 0, 4, 7, 4, "cobblestone", true);
  b[key(2, 1, 0)] = "oak_door";
  delete b[key(2, 2, 0)];
  for (const y of [3, 6]) for (const [x, z] of [[2, 0], [0, 2], [4, 2], [2, 4]]) if (!(y === 3 && x === 2 && z === 0)) b[key(x, y, z)] = "glass";
  box(b, 0, 8, 0, 4, 8, 4, "stone_bricks");
  for (const [x, z] of [[0, 0], [4, 0], [0, 4], [4, 4], [2, 0], [0, 2], [4, 2], [2, 4]]) b[key(x, 9, z)] = "stone_bricks";
  b[key(2, 9, 2)] = "lantern";
  return { id: "watchtower", name: "Watchtower", width: 7, depth: 7, height: 11, blocks: b };
}

function farmhouse(): Blueprint {
  const b: Record<string, string> = {};
  box(b, 0, 0, 0, 8, 0, 5, "oak_planks");
  box(b, 0, 1, 0, 8, 3, 5, "white_wool", true);
  for (const x of [0, 4, 8]) for (const z of [0, 5]) box(b, x, 1, z, x, 3, z, "dark_oak_planks");
  b[key(2, 1, 0)] = "oak_door";
  delete b[key(2, 2, 0)];
  for (const x of [6]) b[key(x, 2, 0)] = "glass";
  b[key(0, 2, 2)] = "glass"; b[key(0, 2, 3)] = "glass";
  b[key(8, 2, 2)] = "glass"; b[key(8, 2, 3)] = "glass";
  box(b, 0, 4, 0, 8, 4, 5, "terracotta");
  box(b, 1, 5, 1, 7, 5, 4, "terracotta");
  b[key(6, 1, 4)] = "hay_block"; b[key(7, 1, 4)] = "hay_block"; b[key(7, 2, 4)] = "hay_block";
  b[key(4, 3, 3)] = "lantern";
  return { id: "farmhouse", name: "Farmhouse", width: 10, depth: 7, height: 7, blocks: b };
}

/** Two-story manor: central hall with porch, two wings, stepped hip roof and chimneys. */
function mansion(): Blueprint {
  const b: Record<string, string> = {};
  const inFp = (x: number, z: number): boolean =>
    (x >= 4 && x <= 14 && z >= 2 && z <= 12) || (x >= 0 && x <= 18 && z >= 3 && z <= 12);
  const cells: Array<[number, number]> = [];
  for (let x = 0; x <= 18; x++) for (let z = 0; z <= 12; z++) if (inFp(x, z)) cells.push([x, z]);
  const n4: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const isEdge = (x: number, z: number): boolean => n4.some(([dx, dz]) => !inFp(x + dx, z + dz));
  const isPillar = (x: number, z: number): boolean => {
    const outX = !inFp(x - 1, z) || !inFp(x + 1, z);
    const outZ = !inFp(x, z - 1) || !inFp(x, z + 1);
    if (outX && outZ) return true;
    if (outX || outZ) return false;
    return [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dx, dz]) => !inFp(x + dx, z + dz));
  };

  for (const [x, z] of cells) {
    const edge = isEdge(x, z);
    b[key(x, 0, z)] = edge ? "stone_bricks" : "spruce_planks";
    b[key(x, 5, z)] = "dark_oak_planks";
    if (!edge) continue;
    const pillar = isPillar(x, z);
    for (let y = 1; y <= 9; y++) {
      if (y === 5 && !pillar) continue;
      b[key(x, y, z)] = pillar ? "oak_log" : y < 5 ? "stone_bricks" : "white_wool";
    }
  }

  // Interior walls between hall and wings, with doorways.
  for (const x of [4, 14])
    for (let z = 3; z <= 11; z++)
      for (const y of [1, 2, 3, 4, 6, 7, 8, 9]) {
        if (z === 7 && (y <= 2 || y === 6 || y === 7)) continue;
        b[key(x, y, z)] = y < 5 ? "stone_bricks" : "white_wool";
      }

  const windows: Array<[number, number]> = [
    [6, 2], [7, 2], [11, 2], [12, 2], [2, 3], [16, 3],
    [0, 5], [0, 6], [0, 9], [0, 10], [18, 5], [18, 6], [18, 9], [18, 10],
    [2, 12], [6, 12], [7, 12], [11, 12], [12, 12], [16, 12],
  ];
  for (const [x, z] of windows) for (const y of [2, 3, 7, 8]) b[key(x, y, z)] = "glass";
  b[key(9, 7, 2)] = "glass";
  b[key(9, 8, 2)] = "glass";

  b[key(9, 1, 2)] = "oak_door";
  delete b[key(9, 2, 2)];

  // Front porch with log columns and a flat roof.
  box(b, 6, 0, 0, 12, 0, 1, "stone_bricks");
  for (const x of [6, 12]) box(b, x, 1, 0, x, 4, 0, "oak_log");
  box(b, 6, 5, 0, 12, 5, 1, "dark_oak_planks");
  b[key(7, 1, 1)] = "lantern";
  b[key(11, 1, 1)] = "lantern";

  // Stepped hip roof: each layer is the footprint eroded by one more block.
  const inRoof = (x: number, z: number, i: number): boolean => {
    for (let dx = -i; dx <= i; dx++) for (let dz = -i; dz <= i; dz++) if (!inFp(x + dx, z + dz)) return false;
    return true;
  };
  for (let i = 0; i <= 5; i++) {
    const layer = cells.filter(([x, z]) => inRoof(x, z, i));
    if (!layer.length) break;
    const top = !cells.some(([x, z]) => inRoof(x, z, i + 1));
    for (const [x, z] of layer) {
      const ring = n4.some(([dx, dz]) => !inRoof(x + dx, z + dz, i));
      if (ring || top) b[key(x, 10 + i, z)] = i === 0 ? "spruce_planks" : "dark_oak_planks";
    }
  }
  for (const x of [2, 16]) box(b, x, 10, 10, x, 14, 10, "bricks");

  // Furnishings: library wing, grand hall, workshop wing, bedrooms upstairs.
  box(b, 1, 1, 11, 3, 3, 11, "bookshelf");
  box(b, 6, 1, 11, 8, 2, 11, "bookshelf");
  box(b, 10, 1, 11, 12, 2, 11, "bookshelf");
  b[key(17, 1, 11)] = "crafting_table";
  b[key(15, 1, 11)] = "hay_block";
  box(b, 6, 6, 11, 8, 7, 11, "bookshelf");
  for (const x of [2, 16]) box(b, x, 6, 10, x, 6, 11, "white_wool");
  // Grand staircase up the hall, with the stairwell opened through the upper floor.
  for (let x = 5; x <= 9; x++) delete b[key(x, 5, 10)];
  for (let x = 5; x <= 9; x++) b[key(x, x - 4, 10)] = withProps("spruce_stairs", { facing: "east", half: "bottom" });

  // Library access ladder against the front wall, and slab window sills.
  for (let y = 1; y <= 3; y++) b[key(10, y, 3)] = withProps("ladder", { facing: "south" });
  for (const x of [6, 7, 11, 12]) {
    b[key(x, 1, 3)] = withProps("spruce_slab", { type: "bottom" });
    b[key(x, 6, 3)] = withProps("spruce_slab", { type: "bottom" });
  }

  for (const [x, y, z] of [[1, 1, 4], [17, 1, 4], [5, 1, 3], [13, 1, 3], [1, 6, 4], [17, 6, 4], [9, 6, 3], [9, 1, 9]])
    b[key(x, y, z)] = "torch";

  return { id: "mansion", name: "Grand Mansion", width: 20, depth: 14, height: 17, blocks: b };
}

/** Brick cottage: gabled spruce-stair roof with overhangs, chimney, stone step and a cosy interior. */
function brickCottage(): Blueprint {
  const b: Record<string, string> = {};
  const X0 = 1, X1 = 9, Z0 = 1, Z1 = 7;
  box(b, X0, 0, Z0, X1, 0, Z1, "cobblestone");
  box(b, X0, 1, Z0, X1, 3, Z1, "bricks", true);
  for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) box(b, x, 0, z, x, 3, z, "oak_log");

  // Door with a stone brick step in front of it.
  b[key(5, 1, Z0)] = "oak_door";
  delete b[key(5, 2, Z0)];
  b[key(5, 0, 0)] = withProps("stone_brick_stairs", { facing: "south", half: "bottom" });
  for (const [x, z] of [[3, Z0], [7, Z0], [X0, 4], [X1, 4], [3, Z1], [7, Z1]]) b[key(x, 2, z)] = "glass";

  // Gabled roof: spruce stairs stepping up from both long sides, one-block overhang all round.
  for (let i = 0; i <= 3; i++) {
    const y = 4 + i;
    for (let x = X0 - 1; x <= X1 + 1; x++) {
      b[key(x, y, Z0 - 1 + i)] = withProps("spruce_stairs", { facing: "south", half: "bottom" });
      b[key(x, y, Z1 + 1 - i)] = withProps("spruce_stairs", { facing: "north", half: "bottom" });
    }
    // Brick gable ends fill the triangle under the roof.
    for (const x of [X0, X1]) for (let z = Z0 + i; z <= Z1 - i; z++) b[key(x, y, z)] = "bricks";
  }
  for (let x = X0 - 1; x <= X1 + 1; x++) b[key(x, 8, 4)] = withProps("spruce_slab", { type: "bottom" });
  b[key(X0, 6, 4)] = "glass";
  b[key(X1, 6, 4)] = "glass";

  // Chimney rising through the back slope.
  for (let y = 4; y <= 9; y++) b[key(7, y, 6)] = "bricks";

  // Interior: hearth corner, bed, reading nook, lighting.
  b[key(7, 1, 6)] = "cobblestone";
  b[key(8, 1, 6)] = "crafting_table";
  box(b, 2, 1, 5, 2, 1, 6, "white_wool");
  b[key(3, 1, 6)] = "bookshelf";
  b[key(4, 1, 6)] = "bookshelf";
  b[key(8, 1, 2)] = withProps("oak_slab", { type: "top" });
  b[key(5, 3, 6)] = "lantern";
  b[key(2, 2, 2)] = "torch";
  b[key(8, 2, 5)] = "torch";

  return { id: "brick_cottage", name: "Brick Cottage", width: 11, depth: 9, height: 10, blocks: b };
}

export const PRESETS: Blueprint[] = [cottage(), tower(), farmhouse(), mansion(), brickCottage()];

export const emptyBlueprint = (): Blueprint => ({
  id: `bp_${Date.now()}`,
  name: "New House",
  width: 9,
  depth: 9,
  height: 8,
  blocks: {},
});

/** Unique material counts for the "shopping list" a builder villager needs. */
export function materialCounts(bp: Blueprint): Array<[string, number]> {
  const counts: Record<string, number> = {};
  for (const value of Object.values(bp.blocks)) {
    const id = parseBlockValue(value).id;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}
