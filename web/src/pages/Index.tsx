import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BoxSelect, Brush, ChevronDown, ChevronUp, Copy, Eraser, Hammer, Layers, Minus, PackageOpen,
  Pause, Pipette, Play, Plus, RotateCcw, Square, Trash2, Undo2,
} from "lucide-react";
import { BlueprintGrid, Tool } from "@/components/BlueprintGrid";
import { Preview3D } from "@/components/Preview3D";
import { ExportDialog } from "@/components/ExportDialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useBlueprints } from "@/hooks/useBlueprints";
import { BLOCKS, BLOCK_MAP } from "@/lib/blocks";
import { buildOrder, key, materialCounts, parseKey } from "@/lib/blueprint";
import { cn } from "@/lib/utils";

const TOOLS: Array<{ id: Tool; label: string; icon: typeof Brush; hotkey: string }> = [
  { id: "paint", label: "Paint", icon: Brush, hotkey: "B" },
  { id: "erase", label: "Erase", icon: Eraser, hotkey: "E" },
  { id: "rect", label: "Fill rectangle", icon: BoxSelect, hotkey: "R" },
  { id: "walls", label: "Draw walls", icon: Square, hotkey: "W" },
  { id: "pick", label: "Pick block", icon: Pipette, hotkey: "I" },
];

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="font-pixel text-[10px] uppercase tracking-widest text-[hsl(var(--line)/0.7)]">{label}</span>
      <div className="flex items-center border border-[hsl(var(--line)/0.25)] bg-ink/60">
        <button className="grid h-7 w-6 place-items-center hover:bg-secondary" onClick={() => onChange(Math.max(min, value - 1))} aria-label={`Decrease ${label}`}>
          <Minus className="h-3 w-3" />
        </button>
        <span className="w-6 text-center text-xs tabular-nums">{value}</span>
        <button className="grid h-7 w-6 place-items-center hover:bg-secondary" onClick={() => onChange(Math.min(max, value + 1))} aria-label={`Increase ${label}`}>
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

const Index = () => {
  const bp = useBlueprints();
  const active = bp.active;
  const [tool, setTool] = useState<Tool>("paint");
  const [blockId, setBlockId] = useState<string>("oak_planks");
  const [layer, setLayer] = useState<number>(0);
  const [replay, setReplay] = useState<number | null>(null);
  const [playing, setPlaying] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  const order = useMemo(() => (active ? buildOrder(active) : []), [active]);
  const total = order.length;
  const visibleCount = replay ?? total;

  useEffect(() => {
    setLayer(0);
    setReplay(null);
    setPlaying(false);
  }, [active?.id]);

  useEffect(() => {
    if (!playing) return;
    const step = Math.max(1, Math.round(total / 220));
    const id = setInterval(() => {
      setReplay((r) => {
        const next = (r ?? 0) + step;
        if (next >= total) {
          setPlaying(false);
          return null;
        }
        return next;
      });
    }, 55);
    return () => clearInterval(id);
  }, [playing, total]);

  const startBuild = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (replay === null || replay >= total) setReplay(0);
    setPlaying(true);
  };

  const layerCounts = useMemo<number[]>(() => {
    const counts = Array.from({ length: active?.height ?? 0 }, () => 0);
    if (active) for (const k of Object.keys(active.blocks)) {
      const y = parseKey(k)[1];
      if (y < counts.length) counts[y]++;
    }
    return counts;
  }, [active]);

  const materials = useMemo(() => (active ? materialCounts(active) : []), [active]);

  const clearLayer = useCallback(() => {
    bp.checkpoint();
    bp.setBlocks((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => parseKey(k)[1] !== layer)));
  }, [bp, layer]);

  const copyBelow = useCallback(() => {
    if (layer === 0) return;
    bp.checkpoint();
    bp.setBlocks((prev) => {
      const next = { ...prev };
      for (const [k, id] of Object.entries(prev)) {
        const [x, y, z] = parseKey(k);
        if (y === layer - 1) next[key(x, layer, z)] = id;
      }
      return next;
    });
  }, [bp, layer]);

  const resize = (patch: { width?: number; depth?: number; height?: number }) => {
    if (!active) return;
    const width = patch.width ?? active.width;
    const depth = patch.depth ?? active.depth;
    const height = patch.height ?? active.height;
    const blocks = Object.fromEntries(
      Object.entries(active.blocks).filter(([k]) => {
        const [x, y, z] = parseKey(k);
        return x < width && y < height && z < depth;
      }),
    );
    bp.update(active.id, { width, depth, height, blocks });
    if (layer >= height) setLayer(height - 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        bp.undo();
        return;
      }
      const tl = TOOLS.find((x) => x.hotkey.toLowerCase() === e.key.toLowerCase());
      if (tl) setTool(tl.id);
      const n = Number(e.key);
      if (n >= 1 && n <= 9 && BLOCKS[n - 1]) {
        setBlockId(BLOCKS[n - 1].id);
        setTool((cur) => (cur === "erase" || cur === "pick" ? "paint" : cur));
      }
      if (e.key === "ArrowUp" || e.key === "]") setLayer((l) => Math.min((active?.height ?? 1) - 1, l + 1));
      if (e.key === "ArrowDown" || e.key === "[") setLayer((l) => Math.max(0, l - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bp, active?.height]);

  if (!active) return null;

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 border-b border-[hsl(var(--line)/0.2)] bg-ink/70 px-4 py-3 backdrop-blur md:px-6">
        <div className="flex items-center gap-3">
          <img src="/icon.png" alt="" className="h-10 w-10 border border-[hsl(var(--line)/0.4)]" style={{ imageRendering: "pixelated" }} />
          <div>
            <h1 className="font-pixel text-xl leading-none tracking-wide text-foreground md:text-2xl">
              Villager <span className="text-emerald">Builder</span>
            </h1>
            <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-[hsl(var(--line)/0.7)]">Blueprint studio · Bedrock 26.51 · Java 26.2 Forge</p>
          </div>
        </div>
        <button onClick={() => setExportOpen(true)} className="mc-btn h-10 bg-emerald px-4 text-[hsl(var(--ink))] hover:brightness-110">
          <PackageOpen className="h-4 w-4" />
          <span className="hidden sm:inline">Export add-on / mod</span>
          <span className="sm:hidden">Export</span>
        </button>
      </header>

      <main className="grid flex-1 gap-3 p-3 lg:min-h-0 lg:grid-cols-[250px_minmax(0,1fr)_400px] md:p-4">
        {/* Left column */}
        <aside className="flex flex-col gap-3 lg:min-h-0">
          <section className="panel corner-ticks flex flex-col lg:min-h-0 lg:flex-1">
            <div className="flex items-center justify-between px-3 pb-2 pt-3">
              <h2 className="panel-title">Blueprints</h2>
              <button onClick={bp.create} className="mc-btn h-7 bg-secondary px-2 text-xs text-foreground hover:bg-muted" aria-label="New blueprint">
                <Plus className="h-3.5 w-3.5" /> New
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-2 pb-2">
              {bp.library.map((b, i) => {
                const isActive = b.id === active.id;
                const count = Object.keys(b.blocks).length;
                return (
                  <div
                    key={b.id}
                    className={cn(
                      "group mb-1 flex items-center gap-2 border px-2.5 py-2 transition-colors animate-rise",
                      isActive ? "border-emerald/70 bg-emerald/10" : "border-transparent hover:border-[hsl(var(--line)/0.25)] hover:bg-secondary/40",
                    )}
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <button className="flex min-w-0 flex-1 flex-col items-start text-left" onClick={() => bp.setActiveId(b.id)}>
                      <span className={cn("w-full truncate text-sm", isActive ? "text-foreground" : "text-foreground/80")}>{b.name}</span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {b.width}×{b.depth}×{b.height} · {count} blocks
                      </span>
                    </button>
                    <div className="flex opacity-0 transition-opacity group-hover:opacity-100">
                      <button onClick={() => bp.duplicate(b.id)} className="grid h-7 w-7 place-items-center text-muted-foreground hover:text-foreground" aria-label="Duplicate">
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => bp.remove(b.id)} className="grid h-7 w-7 place-items-center text-muted-foreground hover:text-destructive" aria-label="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              <button onClick={bp.restorePresets} className="mt-1 flex w-full items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-foreground">
                <RotateCcw className="h-3 w-3" /> Restore starter houses
              </button>
            </div>
          </section>

          <section className="panel corner-ticks px-3 pb-3 pt-3">
            <h2 className="panel-title mb-2.5">Blocks</h2>
            <div className="grid grid-cols-4 gap-1.5">
              {BLOCKS.map((b, i) => {
                const sel = b.id === blockId && tool !== "erase";
                return (
                  <Tooltip key={b.id}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => {
                          setBlockId(b.id);
                          if (tool === "erase" || tool === "pick") setTool("paint");
                        }}
                        className={cn(
                          "relative aspect-square border-2 transition-transform hover:-translate-y-0.5",
                          sel ? "border-amber scale-105" : "border-ink/80",
                        )}
                        aria-label={b.name}
                      >
                        <div
                          className={cn("block-swatch absolute", b.small ? "inset-[32%] rounded-full" : "inset-0")}
                          style={{
                            background: b.top ? `linear-gradient(180deg, ${b.top} 0 30%, ${b.color} 30%)` : b.color,
                            opacity: b.transparent ? 0.6 : 1,
                            boxShadow: b.small ? `0 0 12px ${b.color}` : undefined,
                          }}
                        />
                        {i < 9 && <span className="absolute left-0.5 top-0 font-pixel text-[9px] text-white drop-shadow">{i + 1}</span>}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="font-mono text-xs">
                      {b.name} <span className="text-muted-foreground">{b.mcId}</span>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
            <div className="mt-2.5 truncate text-xs text-muted-foreground">
              Selected: <span className="text-foreground">{tool === "erase" ? "Eraser" : BLOCK_MAP[blockId]?.name}</span>
            </div>
          </section>
        </aside>

        {/* Center editor */}
        <section className="panel corner-ticks flex min-h-[560px] flex-col lg:min-h-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-[hsl(var(--line)/0.15)] px-3 py-2.5">
            <input
              value={active.name}
              onChange={(e) => bp.update(active.id, { name: e.target.value })}
              className="min-w-0 flex-1 bg-transparent font-pixel text-lg tracking-wide text-foreground outline-none placeholder:text-muted-foreground focus:text-emerald"
              placeholder="House name"
              aria-label="Blueprint name"
            />
            <Stepper label="W" value={active.width} min={3} max={24} onChange={(v) => resize({ width: v })} />
            <Stepper label="D" value={active.depth} min={3} max={24} onChange={(v) => resize({ depth: v })} />
            <Stepper label="H" value={active.height} min={2} max={20} onChange={(v) => resize({ height: v })} />
          </div>

          <div className="flex flex-wrap items-center gap-1 border-b border-[hsl(var(--line)/0.15)] px-3 py-2">
            {TOOLS.map((t) => (
              <Tooltip key={t.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setTool(t.id)}
                    className={cn(
                      "grid h-9 w-9 place-items-center border transition-colors",
                      tool === t.id ? "border-amber bg-amber/15 text-amber" : "border-transparent text-foreground/70 hover:bg-secondary hover:text-foreground",
                    )}
                    aria-label={t.label}
                  >
                    <t.icon className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="font-mono text-xs">
                  {t.label} <kbd className="ml-1 text-muted-foreground">{t.hotkey}</kbd>
                </TooltipContent>
              </Tooltip>
            ))}
            <span className="mx-1.5 h-6 w-px bg-[hsl(var(--line)/0.2)]" />
            <button onClick={bp.undo} disabled={!bp.canUndo} className="flex h-9 items-center gap-1.5 px-2.5 text-xs text-foreground/80 hover:bg-secondary disabled:opacity-30">
              <Undo2 className="h-4 w-4" /> Undo
            </button>
            <button onClick={copyBelow} disabled={layer === 0} className="flex h-9 items-center gap-1.5 px-2.5 text-xs text-foreground/80 hover:bg-secondary disabled:opacity-30">
              <Layers className="h-4 w-4" /> Copy layer below
            </button>
            <button onClick={clearLayer} className="flex h-9 items-center gap-1.5 px-2.5 text-xs text-foreground/80 hover:bg-secondary hover:text-destructive">
              <Trash2 className="h-4 w-4" /> Clear layer
            </button>
          </div>

          <div className="flex min-h-0 flex-1">
            <div className="min-h-[420px] flex-1 py-8">
              <BlueprintGrid
                blueprint={active}
                layer={layer}
                tool={tool}
                blockId={blockId}
                onPick={(id) => {
                  setBlockId(id);
                  setTool("paint");
                }}
                setBlocks={bp.setBlocks}
                checkpoint={bp.checkpoint}
              />
            </div>

            {/* Layer rail */}
            <div className="flex w-[72px] flex-col items-center border-l border-[hsl(var(--line)/0.15)] py-2">
              <button onClick={() => setLayer((l) => Math.min(active.height - 1, l + 1))} className="grid h-8 w-full place-items-center hover:bg-secondary" aria-label="Layer up">
                <ChevronUp className="h-4 w-4" />
              </button>
              <div className="flex w-full flex-1 flex-col-reverse gap-0.5 overflow-y-auto px-2 py-1">
                {layerCounts.map((c, y) => (
                  <button
                    key={y}
                    onClick={() => setLayer(y)}
                    className={cn(
                      "relative flex h-7 shrink-0 items-center justify-between border px-1.5 font-pixel text-[11px] transition-colors",
                      y === layer ? "border-amber bg-amber/20 text-amber" : "border-[hsl(var(--line)/0.15)] text-foreground/60 hover:text-foreground",
                    )}
                  >
                    <span>Y{y}</span>
                    {c > 0 && <span className="h-1.5 w-1.5 bg-emerald" />}
                  </button>
                ))}
              </div>
              <button onClick={() => setLayer((l) => Math.max(0, l - 1))} className="grid h-8 w-full place-items-center hover:bg-secondary" aria-label="Layer down">
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Right column */}
        <aside className="flex flex-col gap-3 lg:min-h-0">
          <section className="panel corner-ticks flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-3 pb-2 pt-3">
              <h2 className="panel-title">3D Preview</h2>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">drag to orbit</span>
            </div>
            <div className="relative h-[300px] lg:h-[330px]">
              <Preview3D blueprint={active} order={order} visibleCount={visibleCount} layer={layer} showVillager />
              {replay !== null && (
                <div className="pointer-events-none absolute left-3 top-3 border border-emerald/50 bg-ink/80 px-2 py-1 font-pixel text-[11px] text-emerald">
                  Building… {Math.min(visibleCount, total)}/{total}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 border-t border-[hsl(var(--line)/0.15)] px-3 py-2.5">
              <button
                onClick={startBuild}
                disabled={total === 0}
                className="mc-btn h-9 shrink-0 bg-amber px-3 text-[hsl(var(--ink))] hover:brightness-110"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playing ? "Pause" : "Watch villager build"}
              </button>
              <div className="h-2 flex-1 overflow-hidden bg-ink">
                <div
                  className="h-full bg-gradient-to-r from-emerald to-amber transition-[width] duration-75"
                  style={{ width: `${total ? (Math.min(visibleCount, total) / total) * 100 : 0}%` }}
                />
              </div>
            </div>
          </section>

          <section className="panel corner-ticks flex flex-col lg:min-h-0 lg:flex-1">
            <div className="flex items-center justify-between px-3 pb-2 pt-3">
              <h2 className="panel-title">Materials</h2>
              <span className="font-pixel text-sm text-emerald">{total}</span>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
              {materials.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">Paint some blocks on the grid to start your house.</p>
              )}
              {materials.map(([id, n]) => {
                const d = BLOCK_MAP[id];
                return (
                  <div key={id} className="flex items-center gap-2.5 py-1.5">
                    <div className="block-swatch h-5 w-5 shrink-0" style={{ background: d?.color }} />
                    <span className="flex-1 truncate text-xs">{d?.name ?? id}</span>
                    <div className="h-1 w-16 bg-ink">
                      <div className="h-full bg-[hsl(var(--line)/0.7)]" style={{ width: `${(n / (materials[0]?.[1] ?? 1)) * 100}%` }} />
                    </div>
                    <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{n}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel corner-ticks px-3 py-3">
            <h2 className="panel-title mb-2 flex items-center gap-2">
              <Hammer className="h-3.5 w-3.5" /> In-game
            </h2>
            <ol className="space-y-1.5 text-xs leading-relaxed text-foreground/80">
              <li><span className="text-amber">1.</span> Place a <span className="text-foreground">Builder's Table</span> (2 paper over 2 planks) near an unemployed villager. They become a <span className="text-foreground">Builder</span>.</li>
              <li><span className="text-amber">2.</span> Face where the house should go and right-click the table with <span className="text-foreground">Blueprint: {active.name}</span>.</li>
              <li><span className="text-amber">3.</span> That table's Builder builds it bottom-up, door facing the table. Sneak + right-click to cancel.</li>
            </ol>
          </section>
        </aside>
      </main>

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} library={bp.library} />
    </div>
  );
};

export default Index;
