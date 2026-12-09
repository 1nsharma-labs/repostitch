# RepoStitch

[![Vite](https://img.shields.io/badge/Vite-6.x-8B5CF6?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-18-06B6D4?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![WebContainers](https://img.shields.io/badge/WebContainers-Enabled-22C55E?style=flat-square)](https://webcontainers.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-A1A1AA?style=flat-square)](LICENSE)

**Stitch open-source GitHub repositories into one live, playable frontend in the browser—zero backend setup.**

RepoStitch lets frontend engineers, OSS maintainers, and AI builders paste any GitHub repository URLs, inspect detected `.tsx`/`.jsx` components, wire them onto an interactive node canvas, and run the combined Vite + React + Tailwind app directly inside the browser via [`@webcontainer/api`](https://webcontainers.io/).

---

## Architecture Overview

```
┌────────────────────┐     ┌──────────────────────────────┐     ┌──────────────────────────────┐
│  Landing Page (/)  │────▶│    3-Pane Workspace          │────▶│  WebContainer Live Sandbox   │
│  Multi-Repo Input  │     │  1. Repo Library Sidebar     │     │  - Vite + React + Tailwind   │
│  Template Remixes  │     │  2. @xyflow/react Canvas     │     │  - Raw GitHub .tsx Fetching  │
│  GitHub PAT Auth   │     │  3. Live Preview + Console   │     │  - Auto-Mocked Next & /api/* │
└────────────────────┘     └──────────────────────────────┘     └──────────────────────────────┘
```

### Key Modules
- **`src/services/github.ts`** — Parses `owner/repo` and GitHub URLs, fetches repository metadata, branches, recursive file trees (`src/components/*.tsx|jsx`), private repositories, and raw component source via the GitHub REST API with optional Bearer PAT authentication (`localStorage`).
- **`src/services/webcontainer.ts`** — Singleton `WebContainer.boot()` runtime (StrictMode-safe) that mounts a virtual Vite + React + Tailwind + Lucide-React project, adapts or sandboxes fetched components with `next/navigation`, `next/link`, `next/image`, and `/api/*` mocks, wraps every stitched module in an isolated `ComponentErrorBoundary`, streams `npm install` + `vite` logs, and serves the live `server-ready` preview URL.
- **`src/store/useStitchStore.ts`** — Zustand store synchronizing linked repos, component selections, React Flow node positions/edges, GitHub session state, preview modes (`WebContainer Live` vs `Instant Mock Preview`), and WebContainer console logs.
- **`src/components/workspace/`** — Custom `@xyflow/react` Repo Nodes, central `Stitched Frontend` master node, animated violet/cyan Bezier edges, draggable Repo Library sidebar, and split Live Preview pane.
- **`src/components/modals/`** — `InspectorModal` (branch switcher, component filter, props contract, Mock Data Mode), `ExportShareModal` (live share link, Open Graph launch card, standalone `.zip` export via `jszip`), and `ConnectGitHubModal` (PAT auth for private repos and 5,000 req/hr quota).

---

## Local Development

### Prerequisites
- **Node.js** `>= 20`
- **npm** `>= 10`

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the development server (COOP/COEP headers pre-configured)
npm run dev
```

Open `http://localhost:5173` in a modern Chromium/Firefox browser.

### Building for Production

```bash
npm run build
npm run preview
```

### Cross-Origin Isolation Headers (WebContainers)
`@webcontainer/api` requires `SharedArrayBuffer`, which browsers enable only when both headers are present:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

These headers are configured in [`vite.config.ts`](./vite.config.ts) for local dev/preview and in [`vercel.json`](./vercel.json) for zero-config Vercel deployments.

---

## Connecting Private Repositories (Optional)
1. Click **Connect GitHub** in the Landing Page or Workspace navbar.
2. Paste a GitHub Personal Access Token (`repo` scope for private repositories, or fine-grained read-only Contents + Metadata).
3. Your token is stored locally in `localStorage` and sent only to `api.github.com` via `Authorization: Bearer <token>`, unlocking **My Private** repos and raising the API rate limit from `60/hr` to `5,000/hr`.

---

## License

MIT License — Copyright (c) 2026 RepoStitch Contributors.
