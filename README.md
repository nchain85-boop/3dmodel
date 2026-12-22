# From the Victorian Era to Art Nouveau

Interactive 3D courseware for design history. Phase 1 is the Great Exhibition at the Crystal Palace, London, 1851.

The hall is simplified for teaching. It is not a full reconstruction.

Open it at https://nchain85-boop.github.io/3dmodel/

## Run it

Needs Node 22 or newer.

```sh
npm install
npm run dev        # work on it
npm test           # quick tests
npm run build      # check the content, then build into dist/
npm run test:e2e   # browser tests, after a build
npm run review-copy  # write all the text to review-copy.md for a teacher to correct
```

Every push to `main` tests, builds and publishes the page.

To measure speed on a classroom computer, add `?fps` to the address.

## Link to one place

Add one of these to the address of the page:

| Address | Opens |
| --- | --- |
| `#/great-exhibition/student/pugin-armoire` | The armoire |
| `#/great-exhibition/student/pugin-armoire/read` | The armoire with its panel open |
| `#/great-exhibition/student/overview/read` | "How it was built" |

Use `teacher` in place of `student` to open the same place in teacher mode. The exhibit names are the `id` values in `src/data/exhibits.json`.

## Teacher mode

Next and Back follow the fixed route. The arrow keys and a presentation remote do the same, and S hides or shows the script.

The scripts are the `teacherScript` entries in `src/text/en/exhibits.json`, and `scripts` in `src/text/en/ui.json`. They are public, like every file of the site.

## Add a language

`?lang=zh` before the `#` shows a short Chinese trial from `src/text-trial/zh`. Text that is not translated stays in English. A complete language belongs in `src/text`, where the build reports every missing entry.

## Change the content

| What | Where |
| --- | --- |
| Exhibits, their order and models | `src/data/exhibits.json` |
| Reactions: quotation, type, date, source, status | `src/data/reactions.json` |
| Summaries and teaching notes for reactions | `src/text/en/reactions.json` |
| Sources | `src/data/sources.json` |
| Timeline dates | `src/data/timeline.json` |
| All wording, in English | `src/text/en/` |

The build stops with a message if a reaction has no source, or if wording is missing for any entry.

## Replace a placeholder with a detailed model

1. Put the GLB file in `public/models/`. It should stand on y = 0, face +z and use metres.
2. In `src/data/exhibits.json`, change that exhibit's `model` to `{ "kind": "glb", "file": "name.glb" }`.
3. Move the points in that exhibit's `details`, so that its labels meet the new model.
