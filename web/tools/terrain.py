"""Extract elevation samples and geographic bounds from the USGS 3DEP GeoTIFF."""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def extract(source, output):
    with Image.open(source) as dem:
        if dem.size != (3612, 3612) or dem.mode != "F":
            raise ValueError("Expected the USGS 1 arc-second n47w122 GeoTIFF")
        # GeoTIFF pixel-is-area coordinates at the northwest corner.
        _, _, _, longitude, latitude, _ = dem.tag_v2[33922]
        dx, dy, _ = dem.tag_v2[33550]
        left, top, right, bottom = bounds = (106, 106, 1706, 706)
        samples = np.asarray(dem.crop(bounds))
    if not np.isfinite(samples).all() or samples.min() < 0 or samples.max() > 65535:
        raise ValueError("Expected valid nonnegative elevations in metres")

    metadata = {
        "source": "USGS 3DEP n47w122",
        "crs": "EPSG:4269",
        "width": right - left,
        "height": bottom - top,
        "west": round(longitude + left * dx, 9),
        "east": round(longitude + right * dx, 9),
        "north": round(latitude - top * dy, 9),
        "south": round(latitude - bottom * dy, 9),
        "samples": "elevation.bin",
        "encoding": "uint16-le-metres",
    }
    output.mkdir(parents=True, exist_ok=True)
    np.rint(samples).astype("<u2").tofile(output / metadata["samples"])
    (output / "terrain.json").write_text(json.dumps(metadata, indent=2) + "\n")


if __name__ == "__main__":
    extract(sys.argv[1], Path(__file__).parents[1] / "public/data")
