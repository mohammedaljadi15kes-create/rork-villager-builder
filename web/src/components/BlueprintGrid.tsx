import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BLOCK_MAP } from "@/lib/blocks";
import { Blueprint, DEFAULT_PROPS, key, parseBlockValue, withProps } from "@/lib/blueprint";
import { cn } from "@/lib/utils";

/** Screen rotation for the stairs/ladder arrow: 0° points up (north). */
const ARROW_ROT: Record<string, number> = { north: 0, east: 90, south: 180, west: 270 };

/** Painting the same orientable block again cycles its orientation. */
function cycleProps(kind: string, props: Record<string, string>): Record<string, string> {
  if (kind === "slab") return { type: props.type === "top" ? "bottom" : "top" };
  const H = ["north", "east", "south", "west"];
  return { facing: H[(H.indexOf(props.facing ?? "north") + 1) % 4] };
}

export type Tool = "paint" | "erase" | "rect" | "walls" | "pick";

interface Props {
  blueprint: Blueprint;
  layer: number;
  tool: Tool;
  blockId: string;
  onPick: (id: string) => void;
  setBlocks: (fn: (prev: Record<string, string>) => Record<string, string>) => void;
  checkpoint: () => void;
}

type Cell = [number, number];

function BlueprintGridImpl({ blueprint, layer, tool, blockId, onPick, setBlocks, checkpoint }: Props) {
  const { width, depth, blocks } = blueprint;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<number>(28);
  const [drag, setDrag] = useState<{ start: Cell; end: Cell } | null>(null);
  const painting = useRef<boolean>(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth - 40;
      const h = el.clientHeight - 40;
      setSize(Math.max(14, Math.min(40, Math.floor(Math.min(w / width, h / depth)))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, depth]);

  const applyCell = useCallback(
    (x: number, z: number) => {
      const k = key(x, layer, z);
      setBlocks((prev) => {
        if (tool === "erase") {
          if (!(k in prev)) return prev;
          const next = { ...prev };
          delete next[k];
          return next;
        }
        const cur = prev[k];
        const def = BLOCK_MAP[blockId];
        const curSt = cur ? parseBlockValue(cur) : null;
        // Repainting the same stairs/slab/ladder cycles its orientation.
        if (def?.kind && curSt && curSt.id === blockId) {
          const value = withProps(blockId, cycleProps(def.kind, curSt.props));
          return cur === value ? prev : { ...prev, [k]: value };
        }
        const value = withProps(blockId, def?.kind ? DEFAULT_PROPS[def.kind] : undefined);
        if (cur === value) return prev;
        return { ...prev, [k]: value };
      });
    },
    [layer, setBlocks, tool, blockId],
  );

  const rectCells = useMemo<Set<string>>(() => {
    const s = new Set<string>();
    if (!drag) return s;
    const [x0, x1] = [Math.min(drag.start[0], drag.end[0]), Math.max(drag.start[0], drag.end[0])];
    const [z0, z1] = [Math.min(drag.start[1], drag.end[1]), Math.max(drag.start[1], drag.end[1])];
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++)
        if (tool === "rect" || x === x0 || x === x1 || z === z0 || z === z1) s.add(`${x},${z}`);
    return s;
  }, [drag, tool]);

  const onDown = (x: number, z: number, e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    if (tool === "pick") {
      const id = blocks[key(x, layer, z)];
      if (id) onPick(parseBlockValue(id).id);
      return;
    }
    checkpoint();
    if (tool === "rect" || tool === "walls") {
      setDrag({ start: [x, z], end: [x, z] });
      return;
    }
    painting.current = true;
    applyCell(x, z);
  };

  const onEnter = (x: number, z: number) => {
    if (drag) setDrag((d) => (d ? { ...d, end: [x, z] } : d));
    else if (painting.current) applyCell(x, z);
  };

  useEffect(() => {
    const up = () => {
      painting.current = false;
      if (!drag) return;
      const cells = Array.from(rectCells);
      setBlocks((prev) => {
        const next = { ...prev };
        for (const c of cells) {
          const [x, z] = c.split(",").map(Number);
          next[key(x, layer, z)] = blockId;
        }
        return next;
      });
      setDrag(null);
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, [drag, rectCells, setBlocks, layer, blockId]);

  const rows: number[] = [];
  for (let z = depth - 1; z >= 0; z--) rows.push(z);
  const cols: number[] = Array.from({ length: width }, (_, i) => i);

  return (
    <div ref={wrapRef} className="relative flex h-full w-full items-center justify-center overflow-hidden select-none touch-none">
      <div className="relative">
        <div className="absolute -top-6 left-0 right-0 flex justify-between font-pixel text-[10px] uppercase tracking-widest text-[hsl(var(--line)/0.6)]">
          <span>back</span>
          <span>{width} × {depth}</span>
        </div>
        <div
          className="grid border-2 border-[hsl(var(--line)/0.55)]"
          style={{ gridTemplateColumns: `repeat(${width}, ${size}px)`, gridAutoRows: `${size}px` }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {rows.map((z) =>
            cols.map((x) => {
              const raw = blocks[key(x, layer, z)];
              const st = raw ? parseBlockValue(raw) : null;
              const below = layer > 0 ? blocks[key(x, layer - 1, z)] : undefined;
              const def = st ? BLOCK_MAP[st.id] : undefined;
              const belowDef = below ? BLOCK_MAP[parseBlockValue(below).id] : undefined;
              const preview = rectCells.has(`${x},${z}`);
              const pdef = BLOCK_MAP[blockId];
              return (
                <div
                  key={`${x}-${z}`}
                  onPointerDown={(e) => onDown(x, z, e)}
                  onPointerEnter={() => onEnter(x, z)}
                  className={cn(
                    "relative cursor-crosshair border-[hsl(var(--line)/0.12)]",
                    x % 4 === 3 ? "border-r-[hsl(var(--line)/0.3)]" : "",
                    "border-r border-t",
                    "hover:outline hover:outline-2 hover:outline-[hsl(var(--amber))] hover:z-10",
                  )}
                >
                  {belowDef && !def && (
                    <div className="absolute inset-[3px] opacity-25" style={{ background: belowDef.color }} />
                  )}
                  {def && st && (
                    <div
                      className={cn(
                        "block-swatch absolute animate-pop",
                        def.kind === "slab"
                          ? "inset-x-0 h-1/2 " + (st.props.type === "top" ? "top-0" : "bottom-0")
                          : def.kind === "ladder"
                            ? "inset-y-[8%] left-[36%] w-[28%]"
                            : def.small
                              ? "inset-[30%] rounded-full"
                              : "inset-0",
                      )}
                      style={{
                        background: def.top ? `linear-gradient(135deg, ${def.top} 0 45%, ${def.color} 45%)` : def.color,
                        opacity: def.transparent ? 0.55 : 1,
                      }}
                    />
                  )}
                  {def?.kind === "stairs" && st && (
                    <div
                      className="absolute left-1/2 top-1/2 h-2.5 w-2.5 opacity-80"
                      style={{
                        background: "rgba(10,30,56,0.85)",
                        clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
                        transform: `translate(-50%, -50%) rotate(${ARROW_ROT[st.props.facing ?? "north"] ?? 0}deg)`,
                      }}
                    />
                  )}
                  {def?.id === "oak_door" && (
                    <div className="absolute inset-x-[35%] inset-y-[15%] bg-black/30" />
                  )}
                  {preview && pdef && (
                    <div className="absolute inset-0 opacity-70 ring-1 ring-inset ring-white/60" style={{ background: pdef.color }} />
                  )}
                </div>
              );
            }),
          )}
        </div>
        <div className="absolute -bottom-7 left-0 right-0 flex items-center justify-center gap-2 font-pixel text-[10px] uppercase tracking-widest text-[hsl(var(--amber))]">
          <span className="h-px w-6 bg-[hsl(var(--amber)/0.6)]" />
          front · door side · faces the player
          <span className="h-px w-6 bg-[hsl(var(--amber)/0.6)]" />
        </div>
      </div>
    </div>
  );
}

export const BlueprintGrid = memo(BlueprintGridImpl);
