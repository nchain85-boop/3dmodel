#!/bin/sh
# Makes public/models/<name>. Set PYTHON to a Python that has bpy, numpy, pillow, scipy and scikit-image.
#     sh scripts/models/make.sh casket
set -e
work=$(mktemp -d)
out=public/models/$1
mkdir -p "$out"
"${PYTHON:-python3}" "scripts/models/$1.py" "$work" --export
for file in "$1" "$1-far"; do
  npx --yes gltfpack@1.3.0 -i "$work/$file.glb" -o "$out/$file.glb" -cc -kn -vp 14 -vtf -vn 10 -si 1
done
rm -r "$work"
