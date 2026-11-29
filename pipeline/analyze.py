import argparse
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import array_bounds
from rasterio.windows import from_bounds
from shapely.geometry import shape

from ndvi import find_best_item, load_geometry, read_band
from enrich import add_soil_and_crops


def read_swir(asset, shape_out, transform):
    """Read B11 (20m) resampled onto the same 10m grid as the NIR band."""
    rb = asset.extra_fields.get("raster:bands", [{}])[0]
    scale, offset = rb.get("scale", 1.0), rb.get("offset", 0.0)
    with rasterio.open(asset.href) as src:
        west, south, east, north = array_bounds(shape_out[0], shape_out[1], transform)
        win = from_bounds(west, south, east, north, src.transform)
        dn = src.read(1, window=win, out_shape=shape_out, resampling=Resampling.bilinear)
    refl = dn.astype("float32") * scale + offset
    refl[dn == 0] = np.nan
    return refl


def norm_diff(a, b, inside):
    with np.errstate(divide="ignore", invalid="ignore"):
        idx = (a - b) / (a + b)
    idx[~inside] = np.nan
    return idx.astype("float32")


def index_stats(idx, dry_below=0.0):
    v = idx[~np.isnan(idx)]
    if v.size == 0:
        return {}
    return {
        "mean": round(float(v.mean()), 4),
        "p10": round(float(np.percentile(v, 10)), 4),
        "p90": round(float(np.percentile(v, 90)), 4),
        "pct_below_threshold": round(float((v < dry_below).mean() * 100), 2),
    }


def fetch_climate(geom, start, end):
    c = shape(geom).centroid
    params = {
        "parameters": "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN",
        "community": "AG",
        "longitude": round(c.x, 4),
        "latitude": round(c.y, 4),
        "start": start.replace("-", ""),
        "end": end.replace("-", ""),
        "format": "JSON",
    }
    url = "https://power.larc.nasa.gov/api/temporal/daily/point?" + urlencode(params)
    with urlopen(url, timeout=90) as r:
        p = json.load(r)["properties"]["parameter"]

    def clean(name):
        return [v for v in p[name].values() if v != -999]

    return {
        "days": len(clean("T2M")),
        "temp_mean_c": round(float(np.mean(clean("T2M"))), 1),
        "temp_max_c": round(float(np.max(clean("T2M_MAX"))), 1),
        "temp_max_mean_c": round(float(np.mean(clean("T2M_MAX"))), 1),
        "temp_min_c": round(float(np.min(clean("T2M_MIN"))), 1),
        "rain_total_mm": round(float(np.sum(clean("PRECTOTCORR"))), 1),
        "humidity_mean_pct": round(float(np.mean(clean("RH2M"))), 1),
        "solar_mean_kwh_m2_day": round(float(np.mean(clean("ALLSKY_SFC_SW_DWN"))), 2),
    }


def save_figure(ndvi, ndmi, out, date):
    fig, ax = plt.subplots(1, 2, figsize=(11, 5))
    for a, data, title, cmap, lo, hi in [
        (ax[0], ndvi, "NDVI", "RdYlGn", -0.2, 0.9),
        (ax[1], ndmi, "NDMI (moisture)", "RdYlBu", -0.4, 0.5),
    ]:
        im = a.imshow(data, cmap=cmap, vmin=lo, vmax=hi)
        a.set_title(f"{title} - {date}")
        a.axis("off")
        fig.colorbar(im, ax=a, fraction=0.046)
    fig.savefig(out / "indices.png", dpi=150, bbox_inches="tight")
    plt.close(fig)


def run_analysis(geom, start, end, out_dir, max_cloud=20):
    item = find_best_item(geom, start, end, max_cloud)
    if item is None:
        raise ValueError("No Sentinel-2 scene found. Widen dates or raise max_cloud.")

    red, transform, crs, inside = read_band(item.assets["B04"], geom)
    nir, _, _, _ = read_band(item.assets["B08"], geom)
    swir = read_swir(item.assets["B11"], nir.shape, transform)

    ndvi = norm_diff(nir, red, inside)
    ndmi = norm_diff(nir, swir, inside)

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    save_figure(ndvi, ndmi, out, item.datetime.date())

    report = {
        "scene": item.id,
        "date": str(item.datetime.date()),
        "cloud_cover": round(item.properties["eo:cloud_cover"], 3),
        "ndvi": index_stats(ndvi, dry_below=0.3),
        "ndmi": index_stats(ndmi, dry_below=0.0),
        "climate": fetch_climate(geom, start, end),
    }
    add_soil_and_crops(report, geom)
    (out / "report.json").write_text(json.dumps(report, indent=2))
    return report


def main():
    p = argparse.ArgumentParser(description="AgroPulse analysis: NDVI + NDMI + climate")
    p.add_argument("--aoi", required=True)
    p.add_argument("--start", required=True)
    p.add_argument("--end", required=True)
    p.add_argument("--out", default="/data/out")
    p.add_argument("--max-cloud", type=float, default=20)
    a = p.parse_args()
    report = run_analysis(load_geometry(a.aoi), a.start, a.end, a.out, a.max_cloud)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
