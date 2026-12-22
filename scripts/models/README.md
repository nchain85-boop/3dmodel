# Carved models

Each exhibit except the armoire (see `scripts/armoire`) has a script here that models it in Blender, bakes its shading and writes two files to `public/models/<name>`: the model itself, and a light one for the view across the hall.

    python3 -m venv v && v/bin/pip install bpy numpy pillow scipy scikit-image
    PYTHON=v/bin/python sh scripts/models/make.sh casket

`shapes.py` has turned, moulded and bent shapes, `ornament.py` has flat engraved or printed ornament, `clay.py` has figures, and `carve.py` has materials, baking and export. To look at a model without exporting it, run its script with `--fast`.

The forms were studied from the museum photographs. No photograph is copied into this repository or into the models.
