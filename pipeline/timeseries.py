import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import planetary_computer as pc
import rasterio
from pystac_client import Client
from rasterio.enums import Resampling
from rasterio.transform import array_bounds
from rasterio.windows import from_bounds

from analyze import norm_diff, read_swir
from ndvi import STAC_URL, read_band
from tsutil import candidates_by_month, months_in_range, summarize

# Scene classification: nodata, saturated, cloud shadow, cloud (medium/high), cirrus, snow
BAD_SCL = (0, 1, 3, 8, 9, 10, 11)


def search_items(geom, start, end, max_cloud):
    catalog = Client.open(STAC_URL, modifier=pc.sign_inplace)
    search = catalog.search(
        collections=["sentinel-2-l2a"],
        intersects=geom,
        datetime=f"{start}/{end}",
        query={"eo:cloud_cover": {"lt": max_cloud}},
    )
    return list(search.items())


def read_scl(asset, shape_out, transform):
    """Scene classification (20 m) onto the 10 m grid, nearest neighbour."""
    with rasterio.open(asset.href) as src:
        west, south, east, north = array_bounds(shape_out[0], shape_out[1], transform)
        win = from_bounds(west, south, east, north, src.transform)
        return src.read(1, window=win, out_shape=shape_out, resampling=Resampling.nearest)


def measure(item, geom):
    red, transform, _, inside = read_band(item.assets["B04"], geom)
    nir, _, _, _ = read_band(item.assets["B08"], geom)
    swir = read_swir(item.assets["B11"], nir.shape, transform)
    bad = np.isin(read_scl(item.assets["SCL"], nir.shape, transform), BAD_SCL)

    ndvi = norm_diff(nir, red, inside)
    ndmi = norm_diff(nir, swir, inside)
    ndvi[bad] = np.nan
    ndmi[bad] = np.nan

    total = int(inside.sum())
    valid = int((~np.isnan(ndvi)).sum())
    if total == 0 or valid == 0:
        return None
    return {
        "ndvi": round(float(np.nanmean(ndvi)), 4),
        "ndmi": round(float(np.nanmean(ndmi)), 4),
        "valid_pct": round(100 * valid / total, 1),
    }


def month_point(month, cands, geom, min_valid):
    reason = "no clear scene"
    for it in cands:
        try:
            m = measure(it, geom)
        except Exception as e:
            reason = f"{type(e).__name__}: {str(e)[:80]}"
            continue
        if m is None:
            continue
        if m["valid_pct"] >= min_valid:
            return month, {
                "month": month,
                "date": str(it.datetime.date()),
                "scene": it.id,
                "cloud_cover": round(it.properties["eo:cloud_cover"], 1),
                **m,
            }, None
        reason = f"only {m['valid_pct']}% of the plot was clear"
    return month, None, reason


def run_timeseries(geom, start, end, out_dir, max_cloud=40, min_valid=60):
    groups = candidates_by_month(search_items(geom, start, end, max_cloud))
    with ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(lambda kv: month_point(kv[0], kv[1], geom, min_valid), groups.items()))

    points = [pt for _, pt, _ in results if pt]
    if not points:
        raise ValueError("No usable Sentinel-2 scenes for this plot in the selected period")
    why = {m: r for m, pt, r in results if not pt}
    have = {p["month"] for p in points}
    gaps = [{"month": m, "reason": why.get(m, "no scene under the cloud limit")}
            for m in months_in_range(start, end) if m not in have]

    report = {
        "kind": "timeseries",
        "start": start,
        "end": end,
        "points": points,
        "gaps": gaps,
        "summary": summarize(points),
    }
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps(report, indent=2))
    return report
