# CLR(1) / LALR(1) parser generator — slides

An 18-slide presentation about a CLR(1) / LALR(1) parser generator, rebuilt as a React app. The slides show the canonical LR(1) item sets, closure of I0, the GOTO state diagram, ACTION/GOTO tables, conflict detection, merging of same-core states into LALR(1), and an animated shift/reduce parse with the stack.

The grammar and input string are live: edit them in the drawer (or on the “Live input” slide) and every slide recomputes while you type. Seven presets are included.

## Getting started

```bash
npm install
npm run dev
```

Vite prints the local URL (usually <http://localhost:5173>).

## Build

```bash
npm run build
npm run preview
```

`npm run build` type-checks with `tsc -b` and writes the production bundle to `dist/`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `→`, `PageDown`, `Space`, `Enter` | Next step / next slide |
| `←`, `PageUp`, `Backspace` | Previous step / previous slide |
| `Home` | First slide |
| `End` | Last slide |
| `E` | Open / close the live input drawer |
| `F` | Full screen |
| `Escape` | Close the drawer |
| `⌘K` / `Ctrl+K` | Command palette |

Shortcuts are ignored while typing in the grammar or input field, or while the command palette is open.

## Deploy on Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Choose the **Vite** framework preset.
3. Build command: `npm run build`; output directory: `dist`.
4. Deploy.

No environment variables are required. The deck state is stored in `localStorage` under `lr1deck`, and the current slide is kept in the URL hash (`#slide-N`).
