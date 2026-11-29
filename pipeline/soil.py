import hashlib
import json
import math
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import rasterio
from rasterio.warp import transform_geom
from rasterio.windows import Window, from_bounds
from shapely.geometry import shape

BASE = "/vsicurl/https://files.isric.org/soilgrids/latest/data"
CACHE_DIR = Path(os.environ.get("SOIL_CACHE_DIR", "/data/cache/soil"))

# property -> (output key, d_factor that converts stored ints to common units)
PROPS = {
    "phh2o": ("ph", 10),
    "clay": ("clay_pct", 10),
    "sand": ("sand_pct", 10),
    "silt": ("silt_pct", 10),
    "soc": ("soc_g_kg", 10),
    "nitrogen": ("nitrogen_g_kg", 100),
    "cec": ("cec_cmol_kg", 10),
}
REQUIRED = ("ph", "clay_pct", "sand_pct")
DEPTHS = [("0-5cm", 5), ("5-15cm", 10), ("15-30cm", 15)]  # (label, thickness cm)

GDAL_ENV = dict(
    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
    CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".vrt,.tif",
    GDAL_HTTP_MAX_RETRY="3",
    GDAL_HTTP_RETRY_DELAY="2",
    GDAL_HTTP_TIMEOUT="60",
)


def _read_mean(prop, depth, geom):
    """Mean of the valid 250 m pixels covering the plot for one property/depth."""
    url = f"{BASE}/{prop}/{prop}_{depth}_mean.vrt"
    with rasterio.open(url) as src:
        g = transform_geom("EPSG:4326", src.crs, geom)
        minx, miny, maxx, maxy = shape(g).bounds
        w = from_bounds(minx, miny, maxx, maxy, src.transform)
        win = Window(
            int(math.floor(w.col_off)), int(math.floor(w.row_off)),
            int(math.ceil(w.width)) + 1, int(math.ceil(w.height)) + 1,
        )
        arr = src.read(1, window=win, masked=True)
    return float(arr.mean()) if arr.count() else None


def _task(args):
    prop, depth, geom = args
    try:
        # GDAL config is per-thread, so the Env must be created inside each thread
        with rasterio.Env(**GDAL_ENV):
            return prop, depth, _read_mean(prop, depth, geom), None
    except Exception as e:
        return prop, depth, None, f"{type(e).__name__}: {str(e)[:100]}"


def _cache_path(geom):
    h = hashlib.sha1(json.dumps(geom, sort_keys=True).encode()).hexdigest()[:16]
    return CACHE_DIR / f"{h}.json"


def fetch_soil(geom):
    """Thickness-weighted mean of the top 30 cm over the plot (SoilGrids 250 m, COG).
    Soil data is static, so complete results are cached on disk per geometry."""
    cp = _cache_path(geom)
    if cp.exists():
        return json.loads(cp.read_text())

    tasks = [(p, d, geom) for p in PROPS for d, _ in DEPTHS]
    with ThreadPoolExecutor(max_workers=8) as ex:
        results = list(ex.map(_task, tasks))

    thickness = dict(DEPTHS)
    out, failed = {}, []
    for prop, (key, d) in PROPS.items():
        num = den = 0.0
        for p, depth, v, err in results:
            if p != prop:
                continue
            if err:
                failed.append(f"{prop}/{depth}: {err}")
            elif v is not None:
                num += v / d * thickness[depth]
                den += thickness[depth]
        if den:
            out[key] = round(num / den, 2)
        elif not any(f.startswith(prop + "/") for f in failed):
            failed.append(f"{prop}: no data")

    missing = [k for k in REQUIRED if k not in out]
    if missing:
        raise ValueError(f"SoilGrids missing {missing} ({failed})")
    if failed:
        out["missing_props"] = failed
    else:
        try:
            CACHE_DIR.mkdir(parents=True, exist_ok=True)
            cp.write_text(json.dumps(out))
        except OSError:
            pass
    return out
