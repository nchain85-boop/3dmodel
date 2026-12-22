# Step 4: Student Mode Plan

**Goal:** A student can start at the timeline, open any exhibit in any order and pull the hall apart.

**Passes when**
- Any exhibit opens in any order, and every control works by keyboard.
- Each exhibit has a web address that opens it. The browser's Back button works.
- The slider moves the hall from whole to apart and back. Each of the four parts can be hidden, is labelled with its material, and returns with Reset view.
- One line of data swaps a placeholder for a GLB file, with no scene code changed.

### Task 1: Content
- [x] Sourced texts and draft teacher scripts for the other five exhibits. Text for the four building parts in `ui.build`, checked like exhibit facts.
- [x] `timeline.json` text becomes `{ name, note }`.
- [x] `check-content.ts` reports a GLB file that is not in `public/models`.

### Task 2: Addresses
- [x] `src/app/route.ts`: `toHash(state)` and `fromHash(hash)`. `#/` is the timeline, `#/great-exhibition/student/<stop>` a stop, `/read` and `/more` its panel. Unknown addresses go to the timeline.
- [x] A new stop adds a history entry. Opening a panel replaces the current one.

### Task 3: Timeline, labels switch, full screen
- [x] `Timeline.tsx` is the first screen. Bars overlap on one scale and curves show influence. Only the Great Exhibition opens.
- [x] Toolbar: Timeline, eight stops, Labels, Reset view, Full screen.

### Task 4: How it was built
- [x] `BUILD_VIEW` looks at the whole hall from outside. The camera cuts to it, because it would otherwise fly through the glass.
- [x] `apart` (0 to 1) and `hiddenParts` in the store. Leaving or resetting restores both.
- [x] `BuildPanel.tsx` with slider, four checkboxes and facts. `PartLabels.tsx` with lines from label to part.

### Task 5: Browser tests, GLB trial, publish
