# Keep It Blurry

A casual, lighthearted mobile Tower Defense game where you play as **cryptids** defending your hidden forest sanctuary from nosy tourists, conspiracy bloggers, and documentary crews trying to snap a clear photo of you.

Keep the photos blurry. Protect the sanctuary. Collect the funniest photographic fails.

## Status

**Vertical Slice Prototype** — Built with **TypeScript + Vite + HTML5 Canvas 2D (Portrait PWA)** for zero-friction playtesting on phones, tablets, and desktop browsers.

## Quick Start

```bash
npm install
npm run dev -- --host
```

Open the local URL on your computer, or open the Network URL on a phone/tablet on the same Wi-Fi to playtest immediately.

### Useful Commands

- `npm run test` — Run unit tests (`src/core/`).
- `npm run typecheck` — TypeScript type check.
- `npm run build` — Build production bundle into `dist/`.

## Key Documents

- [`docs/GDD.md`](docs/GDD.md) — Working Game Design Document (core Clarity mechanic, grid/placement archetypes, cryptids, enemies, Photo Album & Footprints economy).
- [`AGENTS.md`](AGENTS.md) — Guidelines and project conventions for AI coding assistants.
- [`LICENSE.md`](LICENSE.md) — Split license (MIT for source code in `/src`, All Rights Reserved for creative assets & game data in `/assets`).

## Structure

```text
keep-it-blurry/
├── docs/          # Game design & technical decision docs
├── src/           # Game source code (MIT)
│   ├── core/      # Pure simulation: grid, placement, pathfinding, Clarity loop
│   └── render/    # HTML5 Canvas 2D battlefield & Polaroid snapshot renderer
├── assets/        # Art, UI, audio, and balancing/map JSON data (All Rights Reserved)
└── public/        # PWA manifest & static icons
```
