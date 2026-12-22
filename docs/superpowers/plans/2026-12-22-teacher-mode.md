# Step 5: Teacher Mode Plan

**Goal:** A teacher presents the fixed route on a projector with Next and Back.

**Passes when**
- Next and Back follow the eight stops in order. Back is off at the overview and Next is off at Reactions.
- An exhibit's explanation opens by itself. The script shows in a strip below the 3D view, and S hides or shows it.
- On a 1920 × 1080 projector, body text is 28 px and exhibit names are 48 px. The panel, script and toolbar never cover the exhibit at either tested size.
- Each summary fits the panel without scrolling.
- Changing mode at an exhibit keeps the exhibit open.
- A test Chinese file switches one exhibit's panel, sign and script, with no missing characters.

### Task 1: State and addresses
- [x] `mode`, `script`, `enter(mode)`, `setMode(mode)`, `step(by)`, `toggleScript()` in the store. Hotspot labels start hidden in teacher mode.
- [x] `#/great-exhibition/teacher/<stop>` opens teacher mode.

### Task 2: Screen
- [x] `TeacherBar.tsx`: Back, step counter, Next, Hide script, script text. The strip and the toolbar have their own rows, so they are never on top of the hall.
- [x] Keys: S, left and right arrows, Page Up and Page Down. Classroom presentation remotes send the page keys.
- [x] Scripts for the overview and Reactions in `ui.scripts`.

### Task 3: Chinese trial
- [x] `src/text-trial/zh` holds a partial translation. `?lang=zh` lays it over the English text. A complete language goes in `src/text`, where the build checks every key.
- [x] Noto Serif SC is served from the site and loaded only for Chinese.
