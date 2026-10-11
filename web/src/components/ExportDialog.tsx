import { useMemo, useState } from "react";
import { Download, FileCode2, FolderTree, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Blueprint } from "@/lib/blueprint";
import { DEFAULT_SETTINGS, ModSettings, exportMod, isValidModId, isValidPackage, previewFiles } from "@/lib/modExport";
import { DEFAULT_BEDROCK_VERSION, exportAddon, previewAddonFiles } from "@/lib/addonExport";
import { cn } from "@/lib/utils";

type Platform = "bedrock" | "java";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  library: Blueprint[];
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-pixel text-[11px] uppercase tracking-[0.16em] text-[hsl(var(--line)/0.8)]">{label}</span>
      {children}
      {error && <span className="text-[11px] text-destructive">{error}</span>}
    </label>
  );
}

const inputCls =
  "h-9 w-full border border-[hsl(var(--line)/0.3)] bg-ink/70 px-2.5 text-sm text-foreground outline-none focus:border-emerald focus:ring-1 focus:ring-emerald";

export function ExportDialog({ open, onOpenChange, library }: Props) {
  const [s, setS] = useState<ModSettings>(DEFAULT_SETTINGS);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<boolean>(false);
  const [platform, setPlatform] = useState<Platform>("bedrock");
  const [bedrockVersion, setBedrockVersion] = useState<string>(DEFAULT_BEDROCK_VERSION);
  const isBedrock = platform === "bedrock";

  const selected = useMemo<Blueprint[]>(
    () => library.filter((b) => !excluded.has(b.id) && Object.keys(b.blocks).length > 0),
    [library, excluded],
  );
  const modIdOk = isValidModId(s.modId);
  const pkgOk = isValidPackage(s.packageName);
  const nameOk = !isBedrock || /^[^\\/:*?"<>|]{1,40}$/.test(s.modName.trim());
  const canExport = modIdOk && (isBedrock || pkgOk) && nameOk && selected.length > 0 && !busy;
  const files = useMemo<string[]>(
    () => (isBedrock ? previewAddonFiles(s, selected) : previewFiles(s, selected).map((f) => `${s.modId}/${f}`)),
    [s, selected, isBedrock],
  );

  const set = <K extends keyof ModSettings>(k: K, v: ModSettings[K]) => setS((p) => ({ ...p, [k]: v }));

  const download = async () => {
    setBusy(true);
    try {
      const blob = isBedrock ? await exportAddon({ ...s, modName: s.modName.trim() }, selected, bedrockVersion) : await exportMod(s, selected);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = isBedrock ? `${s.modId}-bedrock-${bedrockVersion}.mcaddon` : `${s.modId}-forge-${s.mcVersion}-src.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      if (isBedrock) toast.success("Add-on downloaded", { description: "Open the .mcaddon to import it into Minecraft." });
      else toast.success("Mod source downloaded", { description: "Follow README.md to build the .jar with the Forge MDK." });
    } catch (e) {
      console.error("[export] failed", e);
      toast.error("Export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto border-[hsl(var(--line)/0.35)] bg-card p-0">
        <div className="border-b border-[hsl(var(--line)/0.2)] bg-ink/60 px-6 py-5">
          <DialogHeader>
            <DialogTitle className="font-pixel text-2xl tracking-wide text-foreground">
              {isBedrock ? "Export Bedrock Add-on" : "Export Forge Mod"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {isBedrock
                ? `A ready-to-import .mcaddon for Bedrock ${bedrockVersion}: Builder villager, Builder's Table, blueprint items, trades and the build script.`
                : `Generates a Forge ${s.mcVersion} source project with the Builder villager, its Builder's Table workstation, blueprint items and Builder trades.`}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid grid-cols-2 gap-2" role="tablist">
            {([
              ["bedrock", "Bedrock · .mcaddon"],
              ["java", "Java · Forge"],
            ] as const).map(([p, label]) => (
              <button
                key={p}
                role="tab"
                aria-selected={platform === p}
                onClick={() => setPlatform(p)}
                className={cn(
                  "mc-btn h-10 justify-center text-sm",
                  platform === p ? "bg-amber text-[hsl(var(--ink))]" : "bg-ink/70 text-foreground/80 hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 px-6 py-5 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Field label={isBedrock ? "Namespace" : "Mod ID"} error={modIdOk ? undefined : "Lowercase letters, numbers, underscores (2–64)"}>
              <input className={inputCls} value={s.modId} onChange={(e) => set("modId", e.target.value.trim())} />
            </Field>
            <Field label={isBedrock ? "Pack name" : "Display name"} error={nameOk ? undefined : "1–40 characters, no / \\ : * ? \" < > |"}>
              <input className={inputCls} value={s.modName} onChange={(e) => set("modName", e.target.value)} />
            </Field>
            {!isBedrock && (
              <Field label="Java package" error={pkgOk ? undefined : "e.g. com.yourname.villagerbuilder"}>
                <input className={inputCls} value={s.packageName} onChange={(e) => set("packageName", e.target.value.trim())} />
              </Field>
            )}
            <Field label="Author">
              <input className={inputCls} value={s.author} onChange={(e) => set("author", e.target.value)} />
            </Field>
            {isBedrock && (
              <Field label="Bedrock version">
                <input className={inputCls} value={bedrockVersion} onChange={(e) => setBedrockVersion(e.target.value.trim() || DEFAULT_BEDROCK_VERSION)} />
              </Field>
            )}
            <div className={cn("grid grid-cols-2 gap-3", isBedrock && "hidden")}>
              <Field label="Minecraft">
                <input className={inputCls} value={s.mcVersion} onChange={(e) => set("mcVersion", e.target.value.trim())} />
              </Field>
              <Field label="Forge major">
                <input
                  className={inputCls}
                  type="number"
                  value={s.forgeMajor}
                  onChange={(e) => set("forgeMajor", Number(e.target.value) || DEFAULT_SETTINGS.forgeMajor)}
                />
              </Field>
            </div>
            <Field label={`Build speed · ${s.ticksPerBlock} ticks per block (${(s.ticksPerBlock / 20).toFixed(2)}s)`}>
              <Slider min={1} max={40} step={1} value={[s.ticksPerBlock]} onValueChange={(v) => set("ticksPerBlock", v[0])} className="py-2" />
            </Field>
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-2 font-pixel text-[11px] uppercase tracking-[0.16em] text-[hsl(var(--line)/0.8)]">Blueprints to include</div>
              <div className="flex flex-col divide-y divide-[hsl(var(--line)/0.12)] border border-[hsl(var(--line)/0.25)]">
                {library.map((b) => {
                  const count = Object.keys(b.blocks).length;
                  const on = !excluded.has(b.id) && count > 0;
                  return (
                    <label key={b.id} className={cn("flex items-center gap-3 px-3 py-2 text-sm", count === 0 && "opacity-40")}>
                      <Checkbox
                        checked={on}
                        disabled={count === 0}
                        onCheckedChange={(v) =>
                          setExcluded((prev) => {
                            const next = new Set(prev);
                            if (v) next.delete(b.id);
                            else next.add(b.id);
                            return next;
                          })
                        }
                      />
                      <span className="flex-1 truncate">{b.name}</span>
                      <span className="text-xs text-muted-foreground">{count} blocks</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center gap-2 font-pixel text-[11px] uppercase tracking-[0.16em] text-[hsl(var(--line)/0.8)]">
                <FolderTree className="h-3.5 w-3.5" /> Generated files
              </div>
              <div className="max-h-52 overflow-y-auto border border-[hsl(var(--line)/0.25)] bg-ink/70 p-3 text-[11px] leading-5 text-[hsl(var(--line)/0.85)]">
                {files.map((f) => (
                  <div key={f} className="flex items-center gap-1.5 truncate">
                    <FileCode2 className="h-3 w-3 shrink-0 text-emerald" />
                    <span className="truncate">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[hsl(var(--line)/0.2)] bg-ink/40 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          {isBedrock ? (
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
              Open the <span className="text-foreground">.mcaddon</span> to import both packs, then turn on the behavior pack in your world settings
              (the resource pack comes with it). No experimental toggles needed.
            </p>
          ) : (
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
              Unzip, copy <span className="text-foreground">src/</span> into the official Forge MDK, then run{" "}
              <span className="text-foreground">./gradlew build</span>. Full steps are in README.md.
            </p>
          )}
          <button
            onClick={download}
            disabled={!canExport}
            className="mc-btn h-11 shrink-0 bg-emerald px-5 text-[hsl(var(--ink))] hover:brightness-110"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {isBedrock ? "Download .mcaddon" : "Download mod source"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
