/** A placeable block in the blueprint palette. */
export interface BlockDef {
  id: string;
  name: string;
  mcId: string;
  color: string;
  top?: string;
  transparent?: boolean;
  /** Rendered smaller than a full cube in 3D (torches, lanterns). */
  small?: boolean;
  /** Oriented blocks: stairs rotate, slabs flip top/bottom, ladders rotate. */
  kind?: "stairs" | "slab" | "ladder";
  category: "structure" | "detail" | "decor";
}

export const BLOCKS: BlockDef[] = [
  { id: "oak_planks", name: "Oak Planks", mcId: "minecraft:oak_planks", color: "#b8945f", category: "structure" },
  { id: "spruce_planks", name: "Spruce Planks", mcId: "minecraft:spruce_planks", color: "#755532", category: "structure" },
  { id: "dark_oak_planks", name: "Dark Oak Planks", mcId: "minecraft:dark_oak_planks", color: "#4b321c", category: "structure" },
  { id: "oak_log", name: "Oak Log", mcId: "minecraft:oak_log", color: "#6b5132", top: "#a88a5a", category: "structure" },
  { id: "cobblestone", name: "Cobblestone", mcId: "minecraft:cobblestone", color: "#7d7d7d", category: "structure" },
  { id: "stone_bricks", name: "Stone Bricks", mcId: "minecraft:stone_bricks", color: "#8f8f8f", category: "structure" },
  { id: "bricks", name: "Bricks", mcId: "minecraft:bricks", color: "#97503d", category: "structure" },
  { id: "white_wool", name: "White Wool", mcId: "minecraft:white_wool", color: "#e9ecec", category: "structure" },
  { id: "terracotta", name: "Terracotta", mcId: "minecraft:terracotta", color: "#985e43", category: "structure" },
  { id: "glass", name: "Glass", mcId: "minecraft:glass", color: "#bfe8f2", transparent: true, category: "detail" },
  { id: "oak_door", name: "Oak Door", mcId: "minecraft:oak_door", color: "#8c6a3c", category: "detail" },
  { id: "hay_block", name: "Hay Bale", mcId: "minecraft:hay_block", color: "#c9a72c", top: "#a68a1f", category: "decor" },
  { id: "bookshelf", name: "Bookshelf", mcId: "minecraft:bookshelf", color: "#6e4f2e", top: "#b8945f", category: "decor" },
  { id: "crafting_table", name: "Crafting Table", mcId: "minecraft:crafting_table", color: "#8a5c32", top: "#a77b4a", category: "decor" },
  { id: "torch", name: "Torch", mcId: "minecraft:torch", color: "#ffcf4a", small: true, category: "decor" },
  { id: "lantern", name: "Lantern", mcId: "minecraft:lantern", color: "#f5a524", small: true, category: "decor" },
  { id: "oak_stairs", name: "Oak Stairs", mcId: "minecraft:oak_stairs", color: "#b8945f", kind: "stairs", category: "structure" },
  { id: "spruce_stairs", name: "Spruce Stairs", mcId: "minecraft:spruce_stairs", color: "#755532", kind: "stairs", category: "structure" },
  { id: "stone_brick_stairs", name: "Stone Brick Stairs", mcId: "minecraft:stone_brick_stairs", color: "#8f8f8f", kind: "stairs", category: "structure" },
  { id: "oak_slab", name: "Oak Slab", mcId: "minecraft:oak_slab", color: "#b8945f", kind: "slab", category: "structure" },
  { id: "spruce_slab", name: "Spruce Slab", mcId: "minecraft:spruce_slab", color: "#755532", kind: "slab", category: "structure" },
  { id: "ladder", name: "Ladder", mcId: "minecraft:ladder", color: "#9c7b48", kind: "ladder", category: "detail" },
];

export const BLOCK_MAP: Record<string, BlockDef> = Object.fromEntries(BLOCKS.map((b) => [b.id, b]));
