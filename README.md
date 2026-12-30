# Sorter-clone

A fast, 100% client-side pairwise image sorter built with **React**, **TypeScript**, **Vite 8**, and **Tailwind CSS v4**. Upload (or drag and drop) a folder of images, clean up their labels with regex rules, pick your favorites in pairs with **Tie** and **5-step Undo** support, and export your rankings as **PNG**, **CSV**, **JSON**, or copyable **Text / Markdown**.

All images and saved lists stay locally in your browser via **IndexedDB**—nothing is ever uploaded to a server.

---

## Features

### Upload & Labeling
- **Folder & file upload** via file picker or recursive **Drag & Drop** (`webkitGetAsEntry`).
- **Auto title detection** (checked in order):
  1. `sorter.json` inside the uploaded folder (`title` and optional `rule`)
  2. `title.txt` inside the uploaded folder (first non-empty line)
  3. Uploaded folder name (formatted with the default rule)
- **Inline editable title:** Click the header title at any time to rename it.
- **Regex rename rules** (accessible via **⚙ Settings**):
  - Toggle extension stripping (`.png`, `.jpg`, etc.) and **Title Case**
  - Custom `pattern`, `replacement`, and `flags` with safe inline error handling
  - Built-in presets *(Hyphens/Underscores → Space, Strip Leading Numbers, Remove Notes/Tags, Split camelCase, Raw Filename)*
  - **Custom saved presets** persisted in `localStorage`
  - Live preview + manual per-item label edits + **Re-apply to All**

### Pairwise Sorting
- **Interactive bottom-up merge sort** ($O(n \log n)$ comparisons) with a conserved-item progress bar that reaches exactly **100%**.
- **Transitive ties:** Tied items are grouped into equivalence buckets and use standard competition ranking (`1, 1, 3, 4`).
- **Strict "No Ties" mode:** Hide the Tie button and disable Tie shortcuts for decisive `1–n` rankings.
- **5-step Undo:** Revert up to the last 5 choices.
- **Exclude mid-sort:** Remove unwanted items directly from a matchup without restarting.
- **Image fit toggle:** Switch live between `Contain` and `Cover`.
- **Keyboard shortcuts:**
  | Key | Action |
  | --- | --- |
  | `←` | Pick left item |
  | `→` | Pick right item |
  | `↓` or `Space` | Tie *(when ties are allowed)* |
  | `Ctrl+Z` / `Cmd+Z` / `Backspace` | Undo last choice *(up to 5)* |
  | `Esc` | Close open modal / finish inline title edit |

### Results & Exports
- **Top-N picker:** Jumps of `5` plus `n` as the final option (`5, 10, …, n`, never duplicated), with an optional **Cutoff ties** toggle.
- **Top-3 Podium:** Optional `#1` gold, `#2` silver, and `#3` bronze spotlight cards.
- **3 responsive layouts:** `Top→Bottom` (multi-column), `Left→Right` (grid), and `Tier List` (`S / A / B / C / D`). Scales cleanly from single column up to `2xl:columns-5` / `2xl:grid-cols-5`.
- **Compare Previous JSON:** Import a previously exported JSON file to display rank deltas (`↑2`, `↓1`, `=`, `NEW`).
- **Exports (matched to current filter & view):**
  - **PNG** (2× pixel ratio, theme-matched background via `html-to-image`)
  - **CSV** (RFC 4180 escaped, UTF-8 BOM for Excel compatibility)
  - **JSON** (structured ranking payload for backups and comparisons)
  - **Copy Text** / **Copy Markdown** (clipboard-ready for Discord/Reddit)

### Persistence, Themes & Offline PWA
- **Multiple saved lists (Slots)** in IndexedDB—keep separate sorters side-by-side and switch anytime via **Lists (N)**.
- **Split storage design:** Image `Blob`s are stored separately from lightweight JSON metadata so sorting choices and regex tweaks never rewrite image data.
- **6 built-in themes:** `Purple` *(default)*, `Clear` *(light)*, `Night`, `Black`, `Red`, and `Yellow`—powered by Tailwind v4 CSS variables and saved in `localStorage`.
- **Installable PWA:** Configured with `vite-plugin-pwa` (`registerType: 'autoUpdate'`) and Workbox precaching for offline use.

---

## Project Architecture

```text
sorter-clone/
├── .nvmrc                          # Node.js version pin (26.15.1)
├── biome.json                      # Biome linter, formatter & import sorter config
├── index.html                      # Entry HTML, theme-color & PWA icon link
├── package.json                    # Scripts, deps & Node engines field
├── vite.config.ts                  # Vite 8 + React + Tailwind v4 + VitePWA
├── public/
│   └── pwa-icon.svg                # App & PWA vector icon
└── src/
    ├── index.css                   # Tailwind v4 import + 6 [data-theme] palettes
    ├── main.tsx                    # React mount point
    ├── config.ts                   # Default title/subtitle & filename slugifier
    ├── themes.ts                   # Theme definitions & localStorage helpers
    ├── types.ts                    # Shared TypeScript interfaces & types
    ├── App.tsx                     # Root state orchestrator & phase routing
    ├── utils/
    │   ├── customPresets.ts        # localStorage CRUD for custom regex presets
    │   ├── exportResults.ts        # PNG, CSV, JSON, Text/MD & compare JSON parser
    │   ├── folderUpload.ts         # Recursive drag-and-drop & config file parser
    │   ├── labelFormatter.ts       # Safe regex renamer, Title Case & built-in presets
    │   ├── mergeSorter.ts          # Bottom-up merge sort, ties, undo & exclude logic
    │   ├── storage.ts              # Multi-slot IndexedDB persistence & migration
    │   ├── topNOptions.ts          # Top-N jump-of-5 picker generator
    │   └── __tests__/              # Vitest unit tests
    │       ├── labelFormatter.test.ts
    │       ├── mergeSorter.test.ts
    │       └── topNOptions.test.ts
    └── components/
        ├── ListSwitcherModal.tsx   # Saved list switcher, creator & delete UI
        ├── MatchupArena.tsx        # Pairwise comparison cards, Tie, Undo & Exclude
        ├── ResultsTable.tsx        # Podium, layouts, Tier List, compare & exports
        ├── SettingsModal.tsx       # Title, regex rules, custom presets & sort options
        ├── ThemePicker.tsx         # Banner swatch bar for switching themes
        └── UploadAndRules.tsx      # Drag-and-drop upload, summary bar & item review
```

### How Data Flows
- **State machine (`App.tsx`):** Three UI phases—`setup` → `sorting` → `results`—persisted per list slot in IndexedDB.
- **Storage schema (`sorter-clone-db`):**
  - `meta` store: `'slots'` (list summaries), `'activeSlotId'`, and `'slot:<id>'` (JSON session metadata: title, options, rule, item metadata, `sortState`, 5-step `history`).
  - `blobs` store: raw image `Blob`/`File` objects keyed by item UUID (only written on upload, deleted on item/list removal).
- **Preferences (`localStorage`):** Active theme ID (`sorter-clone-theme`) and custom regex presets (`sorter-clone-custom-presets`) live outside session slots so they persist even when lists are deleted.
- **Theming:** Selecting a theme sets `document.documentElement.dataset.theme`, which swaps Tailwind v4 palette CSS variables (`--color-slate-*`, `--color-indigo-*`, and light-mode status tokens) globally across all components and PNG exports.

---

## Optional Folder Config Files

Drop either of these inside an image folder to auto-configure a list on upload (neither file is added as an image item):

**`title.txt`**
```text
Uma Musume Favorites
```

**`sorter.json`**
```json
{
  "title": "Uma Musume Favorites",
  "rule": {
    "stripExtension": true,
    "pattern": "[-_]+",
    "replacement": " ",
    "flags": "g",
    "titleCase": true
  }
}
```

All fields inside `sorter.json` and `rule` are optional.

---

## Configuration Defaults

| Option | Location | Default |
| --- | --- | --- |
| App title & subtitle | `src/config.ts` | `'Sorter-clone'` |
| Default theme | `src/themes.ts` | `'purple'` |
| Default regex rule | `src/utils/labelFormatter.ts` | Strip ext, `[-_]+` → `' '`, `g`, Title Case |
| Max undo steps | `src/utils/mergeSorter.ts` | `5` |
| Tie & image fit defaults | `src/App.tsx` | `allowTies: true`, `imageFit: 'contain'` |

---

## Getting Started

### Requirements
- **Node.js `>=26.15.1`** *(see `.nvmrc`)*

### Install & Run
```bash
npm install
npm run dev
```

### Scripts
| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle + PWA |
| `npm run preview` | Preview production build locally *(use this to test PWA install/offline)* |
| `npm run test` | Run Vitest unit tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run Biome linter |
| `npm run format` | Auto-format, sort imports, and apply safe Biome fixes |
| `npm run check` | Run Biome check without writing |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm run health` | Full check: `check` → `typecheck` → `test` → `build` |

---

## Tech Stack
- **UI:** React + TypeScript (strict mode)
- **Build & PWA:** Vite 8, `vite-plugin-pwa`, Workbox
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **PNG Export:** `html-to-image`
- **Dev Health:** Biome (`@biomejs/biome`) + Vitest 5