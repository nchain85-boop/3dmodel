# Foundation and Hall Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish a Crystal Palace hall that a user can visit at eight camera stops, with orbit, zoom and reset, on top of data files that are checked at every build.

**Architecture:** Language-neutral facts live in `src/data`, all displayed words in `src/text/<language>`. A Zod check joins them and stops the build on any gap. Layout, camera limits and camera paths are pure functions tested without a browser; React Three Fiber only draws what they return.

**Tech Stack:** React 19.3, Vite 8.4, TypeScript 7.1, three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, Zustand 5, Zod 4, Vitest 5, Playwright, GitHub Pages.

**Spec:** the approved Phase 1 plan, steps 1 and 2. Steps 3 to 8 (panels, student mode, teacher mode, reactions, content, trial) get their own plans.

## Global Constraints

- React stays below 19.4. All dependency versions are exact, with no `^`.
- No steel frame and no dome. Cast-iron columns, cast and wrought-iron girders, timber transept ribs, glass.
- One grid unit is 24 ft, 7.3 m. Nine bays long, nave three units wide, one-unit aisles, transept 72 ft wide and 108 ft high under a semicircular barrel vault.
- No free walking. Eight stops: overview, six exhibits, reactions.
- Moves between stops take 1.5 s, or are instant when the computer asks for reduced motion.
- No quotation without a person, date and page or link. Anything unconfirmed is `to-be-checked`.
- Every displayed word comes from `src/text`. No text in models or images.
- No request to any outside service at run time. Fonts are bundled.
- Style is Atlas plate: paper `#eadcb9`, ink `#2e1f10`, rule `#7d6236`; IM Fell Double Pica headings, Source Serif 4 body.
- The repository is public: no museum photographs, no personal details.

## Review Focus

1. Clicking another stop during a camera move: the camera goes to the newest stop, without queueing. (Task 3)
2. Orbiting or zooming to the limit at any stop: the camera stays inside the building and outside the exhibit. (Task 2)
3. A browser with no WebGL: a plain list of exhibits appears instead of a blank page. (Task 4)
4. A text key missing in a second language: the build names the file and key. (Task 1)
5. A small 1366 × 768 laptop: the toolbar and stop list fit without overlapping. (Task 4)

---

### Task 1: Checked content

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `src/data/{exhibits,timeline,reactions,sources}.json`, `src/text/en/{exhibits,reactions,timeline,ui}.json`, `src/content/schema.ts`, `src/content/check.ts`, `scripts/check-content.ts`. Test `src/content/check.test.ts`.

**Interfaces — Produces:**
- `type Exhibit`, `type Reaction`, `type Source`, `type StopId`, `type ExhibitText` from `schema.ts`
- `checkContent(input: ContentInput): string[]` returns readable problems, empty when sound
- `readContent(root: string): ContentInput` in `scripts/check-content.ts`

- [x] Write failing tests: the shipped files give `[]`; deleting `sourceId` from `ruskin-crystal-palace-1851` gives a problem naming that id and "source"; a direct quote without page and link is reported; a source id that does not exist is reported; a second language missing `walmsley-tablecloth.name` is reported as `text/zh/exhibits.json: walmsley-tablecloth.name`; exhibits have orders 1 to 6 with no repeats.
- [x] Implement schemas and `checkContent`; write the data files from the spec.
- [x] `npm run build` runs the content check first. Verify that a removed source makes it exit 1.
- [x] Commit.

### Task 2: Hall layout and camera limits

**Files:** Create `src/scene/layout.ts`, `src/scene/stops.ts`. Test `src/scene/stops.test.ts`.

**Interfaces — Produces:**
- `BAY = 7.3`, `BAYS = 9`, `insideHall(p: Vec3, margin?: number): boolean`
- `STOPS: Record<StopId, Stop>` where `Stop = { target: Vec3; exhibitRadius: number; azimuth: number; azimuthRange: number; polar: number; polarMin: number; polarMax: number; distance: number; distanceMin: number; distanceMax: number }` with angles in radians
- `cameraAt(stop: Stop, o?: { azimuth?; polar?; distance? }): Vec3`
- `pathPoint(from: Vec3, to: Vec3, t: number): Vec3`

- [x] Write failing tests: eight stops in the spec's order; for every stop, all combinations of least, starting and greatest azimuth, polar and distance satisfy `insideHall` with 0.3 m margin and lie outside `exhibitRadius`; for every pair of stops, 60 points along the path do the same for all exhibits.
- [x] Implement, then commit.

### Task 3: Stop state

**Files:** Create `src/app/store.ts`. Test `src/app/store.test.ts`.

**Interfaces — Produces:** `useApp` Zustand store with `stop: StopId`, `resetCount: number`, `goTo(stop)`, `reset()`.

- [x] Write failing tests: starts at `overview`; five quick `goTo` calls leave only the last; `reset` keeps the stop and raises `resetCount`.
- [x] Implement, then commit.

### Task 4: The drawn hall

**Files:** Create `index.html`, `src/main.tsx`, `src/app/App.tsx`, `src/app/styles.css`, `src/scene/{Scene,Hall,CameraRig,ExhibitModel}.tsx`, `src/scene/{hallGeometry,fountainGeometry}.ts`. Test `e2e/hall.spec.ts`.

**Interfaces — Consumes:** everything above. **Produces:** `buildHall(): HallParts` with separate `columns`, `capitals`, `girders`, `ribs`, `glass`, `sash` geometries, so the later "How it was built" view can move them apart.

- [x] Write browser tests at 1366 × 768 and 1920 × 1080: each of the eight buttons sets `aria-current` and moves the camera; Reset restores the starting camera after a drag; rapid clicks end at the last stop; toolbar does not overlap the header; no request leaves the site; no console errors; with WebGL blocked the exhibit list shows.
- [x] Port the hall from the approved preview. A model marked `glb` in the data loads that file instead of the placeholder.
- [x] Look at screenshots of all eight stops, fix what is wrong, then commit.

### Task 5: Publish

**Files:** Create `.github/workflows/pages.yml`, `README.md`.

- [x] The workflow runs tests and the build, then publishes `dist`.
- [x] Push, turn on Pages, wait for the run, and open the public address in a browser test.
