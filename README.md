# Villager Builder

A web app for designing house blueprints that Minecraft villagers can build, and exporting them as an addon or mod. It was created with Rork.

**Live app:** <https://villager-builder.rork.app>

## What it does

- **Design blueprints:** paint blocks onto a grid, layer by layer, and keep several blueprints in a library.
- **3D preview:** see the house as you build it.
- **Materials:** a list of the blocks a villager needs to build it.
- **Export:**
  - **Bedrock addon (`.mcaddon`):** a Builder villager, a Builder's Table, blueprint items, trades and the build script. Open the file to import both packs, then turn on the behavior pack in your world settings.
  - **Forge mod source (`.zip`):** unzip it, copy `src/` into the official Forge MDK, then follow the README inside to build the `.jar`.

## Run it on your computer

You need [Bun](https://bun.sh) or Node.js.

```bash
cd web
bun install        # or: npm install
bun run dev        # or: npm run dev
```

Other commands: `build` makes a production build, `lint` checks the code and `test` runs the tests.

## Project layout

- `web/src/pages/Index.tsx`: the builder screen
- `web/src/components/`: the block grid, 3D preview and export dialog
- `web/src/lib/`: blueprint data and blocks (`blueprint.ts`, `blocks.ts`) and the exporters (`addonExport.ts`, `modExport.ts`)
- `rork.json`: the Rork app settings

## Status

The exported addon and mod haven't been checked in the game by the repository's maintainer, so test them in a new world first. There's no license file yet, so the code is not open for reuse until one is added.
