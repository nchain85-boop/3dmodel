# Detailed Armoire (sample) Plan

**Goal:** Model Pugin's armoire closely enough to show its ornament, as a sample for the other exhibits.

**Source:** the V&A record O8162 describes the layout, carving and metalwork. The record does not give the order
or the colours of the painted shields, so ours are in an arbitrary order, and their colours are ours.

- [x] `armoireParts.ts`: one geometry per colour, so that all the detail costs five meshes.
- [x] A detailed exhibit keeps its own colours. When it is selected, its plinth turns glass blue instead.
- [x] The labels meet the hinges, the carving and the shields.
- [x] Second round, after the teacher asked for more detail: wood grain, darkened hollows, leaves, stepped mouldings,
  reflecting brass and painted shields. The camera may come closer.
- [x] Third round, after the teacher asked for still more: `scripts/armoire` carves the model in Blender and bakes its
  shading. The page draws the lighter armoire first and swaps in the carved one (about 3 MB) when a visitor opens it.
