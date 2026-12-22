# Step 3: One Complete Exhibit Plan

**Goal:** A new user finds the tablecloth, opens it and reads it without help.

**Architecture:** The panel is ordinary HTML beside the canvas. The canvas shrinks to 62% of the width, so the panel cannot cover the exhibit. An exhibit can be opened once its `expanded` text exists.

**Passes when**
- The panel, toolbar and header never cover the tablecloth's starting view at 1366 × 768 or 1920 × 1080.
- The default text is at most 75 words, which is 30 seconds read aloud at 150 words a minute.
- Every statement in the expanded view shows its status and, if it has one, its source.
- Everything works by keyboard. Esc goes back to the summary, then closes the panel.

### Task 1: Content and state
- [x] `check.ts`: an exhibit with `expanded` also needs `keywords` and `keyIdea`. Test the rule and the word limit.
- [x] `store.ts`: `panel: 'closed' | 'summary' | 'expanded'`, `openExhibit(id)`, `setPanel(panel)`, `stepBack()`. Going to another stop closes the panel. Choosing the current stop again leaves it open.
- [x] Correct the tablecloth text against the V&A record. Give both links a source.

### Task 2: Panel and hotspot
- [x] `ExhibitPanel.tsx`: summary and expanded views. Focus moves to the panel on opening and back to the caption button on closing.
- [x] `Hotspot.tsx`: a label above each exhibit that can be opened. The keyboard route is the caption button, so the label is not a tab stop.
- [x] Browser tests for each "passes when" line.

The teacher script stays hidden until teacher mode exists in step 5.
