# The carved armoire

The model in `public/models/armoire` is made from the same pieces that `src/scene/armoireParts.ts` draws, cut more finely.
Blender gives the leaves a thickness, joins the carving into one body, rounds the edges of the oak and bakes the shading.

It needs Python 3.13 with `pip install bpy numpy pillow`, about 8 GB of memory and five minutes. From the top of the repository:

```sh
sh scripts/armoire/make.sh
```
