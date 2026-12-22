#!/bin/sh
# Makes public/models/armoire. Set PYTHON to a Python that has bpy, numpy and pillow.
set -e
work=$(mktemp -d)
out=public/models/armoire
python=${PYTHON:-python3}
mkdir -p "$out"
node scripts/armoire/export-pieces.ts "$work/pieces.bin"
"$python" scripts/armoire/build.py "$work/pieces.bin" "$work"
"$python" scripts/armoire/grain.py "$out"
# The shading is darkened a little here, because the hall is lit from every side.
"$python" -c "
from PIL import Image
image = Image.open('$work/armoire-shade.png').convert('L').point(lambda v: round(255 * (v / 255) ** 1.7))
image.save('$out/shade.webp', quality=80)"
npx --yes gltfpack@1.3.0 -i "$work/armoire.glb" -o "$out/armoire.glb" -cc -kn -kv -vp 14 -vtf -vn 10 -si 1
rm -r "$work"
