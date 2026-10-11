import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Blueprint, PRESETS, emptyBlueprint, parseBlockValue } from "@/lib/blueprint";

const STORAGE_KEY = "villager-builder.blueprints.v1";
const SEEN_PRESETS_KEY = "villager-builder.seen-presets.v1";
const LEGACY_PRESETS = ["cottage", "watchtower", "farmhouse"];

const clonePreset = (p: Blueprint): Blueprint => ({ ...p, blocks: { ...p.blocks } });

function loadInitial(): Blueprint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Blueprint[];
      if (Array.isArray(parsed) && parsed.length) {
        // Add presets released after this library was saved, exactly once.
        const seenRaw = localStorage.getItem(SEEN_PRESETS_KEY);
        const seen = new Set<string>(seenRaw ? (JSON.parse(seenRaw) as string[]) : LEGACY_PRESETS);
        const have = new Set(parsed.map((b) => b.id));
        const fresh = PRESETS.filter((p) => !seen.has(p.id) && !have.has(p.id)).map(clonePreset);
        localStorage.setItem(SEEN_PRESETS_KEY, JSON.stringify(PRESETS.map((p) => p.id)));
        // A saved mansion from before the staircase existed gets refreshed once.
        const upgraded = parsed.map((b) => {
          if (b.id !== "mansion") return b;
          const freshMansion = PRESETS.find((p) => p.id === "mansion");
          if (!freshMansion || Object.values(b.blocks).some((v) => parseBlockValue(v).id.endsWith("_stairs"))) return b;
          return clonePreset(freshMansion);
        });
        return [...upgraded, ...fresh];
      }
    }
  } catch (e) {
    console.warn("[blueprints] failed to load saved library", e);
  }
  try {
    localStorage.setItem(SEEN_PRESETS_KEY, JSON.stringify(PRESETS.map((p) => p.id)));
  } catch {
    /* storage unavailable */
  }
  return PRESETS.map(clonePreset);
}

/** Blueprint library with persistence and per-blueprint undo. */
export function useBlueprints() {
  const [library, setLibrary] = useState<Blueprint[]>(loadInitial);
  const [activeId, setActiveId] = useState<string>(() => library[0]?.id ?? "");
  const undoStack = useRef<Record<string, Array<Record<string, string>>>>({});
  const [undoTick, setUndoTick] = useState<number>(0);

  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(library)), 250);
    return () => clearTimeout(t);
  }, [library]);

  const active = useMemo<Blueprint | undefined>(() => library.find((b) => b.id === activeId) ?? library[0], [library, activeId]);

  const update = useCallback((id: string, patch: Partial<Blueprint>) => {
    setLibrary((lib) => lib.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  /** Snapshot current blocks so the next edit can be undone. */
  const checkpoint = useCallback(() => {
    if (!active) return;
    const stack = (undoStack.current[active.id] ??= []);
    stack.push(active.blocks);
    if (stack.length > 60) stack.shift();
    setUndoTick((n) => n + 1);
  }, [active]);

  const setBlocks = useCallback(
    (fn: (prev: Record<string, string>) => Record<string, string>) => {
      if (!active) return;
      setLibrary((lib) => lib.map((b) => (b.id === active.id ? { ...b, blocks: fn(b.blocks) } : b)));
    },
    [active],
  );

  const undo = useCallback(() => {
    if (!active) return;
    const prev = undoStack.current[active.id]?.pop();
    if (prev) {
      update(active.id, { blocks: prev });
      setUndoTick((n) => n + 1);
    }
  }, [active, update]);

  const canUndo = useMemo<boolean>(
    () => (active ? (undoStack.current[active.id]?.length ?? 0) > 0 : false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, undoTick],
  );

  const create = useCallback(() => {
    const bp = emptyBlueprint();
    setLibrary((lib) => [...lib, bp]);
    setActiveId(bp.id);
  }, []);

  const duplicate = useCallback((id: string) => {
    setLibrary((lib) => {
      const src = lib.find((b) => b.id === id);
      if (!src) return lib;
      const copy: Blueprint = { ...src, id: `bp_${Date.now()}`, name: `${src.name} Copy`, blocks: { ...src.blocks } };
      setActiveId(copy.id);
      return [...lib, copy];
    });
  }, []);

  const remove = useCallback((id: string) => {
    setLibrary((lib) => {
      const next = lib.filter((b) => b.id !== id);
      if (!next.length) {
        const bp = emptyBlueprint();
        setActiveId(bp.id);
        return [bp];
      }
      setActiveId((cur) => (cur === id ? next[0].id : cur));
      return next;
    });
  }, []);

  const restorePresets = useCallback(() => {
    setLibrary((lib) => {
      const have = new Set(lib.map((b) => b.id));
      return [...lib, ...PRESETS.filter((p) => !have.has(p.id)).map((p) => ({ ...p, blocks: { ...p.blocks } }))];
    });
  }, []);

  return { library, active, setActiveId, update, setBlocks, checkpoint, undo, canUndo, create, duplicate, remove, restorePresets };
}
