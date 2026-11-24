import argparse
import json
import math
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import planetary_computer as pc
import rasterio
from pystac_client import Client
from rasterio.features import geometry_mask
from rasterio.warp import transform_geom
from rasterio.windows import Window, from_bounds
from shapely.geometry import shape

STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1"


def load_geometry(path):
    gj = json.loads(Path(path).read_text())
    if gj["type"] == "FeatureCollection":
        return gj["features"][0]["geometry"]
    if gj["type"] == "Feature":
        return gj["geometry"]
    return gj


def find_best_item(geom, start, end, max_cloud):
    catalog = Client.open(STAC_URL, modifier=pc.sign_inplace)
    search = catalog.search(
        collections=["sentinel-2-l2a"],
        intersects=geom,
        datetime=f"{start}/{end}",
        query={"eo:cloud_cover": {"lt": max_cloud}},
    )
    items = sorted(search.items(), key=lambda i: i.properties["eo:cloud_cover"])
    return items[0] if items else None


def read_band(asset, geom):
    """Read only the pixels covering the plot, return reflectance + georef + mask."""
    rb = asset.extra_fields.get("raster:bands", [{}])[0]
    scale, offset = rb.get("scale", 1.0), rb.get("offset", 0.0)
    with rasterio.open(asset.href) as src:
        geom_local = transform_geom("EPSG:4326", src.crs, geom)
        minx, miny, maxx, maxy = shape(geom_local).bounds
        w = from_bounds(minx, miny, maxx, maxy, src.transform)
        window = Window(
            int(math.floor(w.col_off)), int(math.floor(w.row_off)),
            int(math.ceil(w.width)) + 1, int(math.ceil(w.height)) + 1,
        )
        dn = src.read(1, window=window)
        transform = src.window_transform(window)
        crs = src.crs
    nodata = dn == 0
    refl = dn.astype("float32") * scale + offset
    refl[nodata] = np.nan
    inside = geometry_mask([geom_local], out_shape=dn.shape, transform=transform, invert=True)
    return refl, transform, crs, inside


def compute_ndvi(item, geom):
    red, transform, crs, inside = read_band(item.assets["B04"], geom)
    nir, _, _, _ = read_band(item.assets["B08"], geom)
    with np.errstate(divide="ignore", invalid="ignore"):
        ndvi = (nir - red) / (nir + red)
    ndvi[~inside] = np.nan
    return ndvi.astype("float32"), transform, crs


def compute_stats(ndvi):
    v = ndvi[~np.isnan(ndvi)]
    if v.size == 0:
        return {}
    return {
        "pixels": int(v.size),
        "mean": round(float(v.mean()), 4),
        "min": round(float(v.min()), 4),
        "max": round(float(v.max()), 4),
        "p10": round(float(np.percentile(v, 10)), 4),
        "p90": round(float(np.percentile(v, 90)), 4),
        "pct_vegetated": round(float((v > 0.3).mean() * 100), 2),
    }


def save_outputs(ndvi, transform, crs, out_dir, stats, item):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    with rasterio.open(
        out / "ndvi.tif", "w", driver="GTiff", height=ndvi.shape[0], width=ndvi.shape[1],
        count=1, dtype="float32", crs=crs, transform=transform, nodata=np.nan,
    ) as dst:
        dst.write(ndvi, 1)

    plt.figure(figsize=(6, 6))
    plt.imshow(ndvi, cmap="RdYlGn", vmin=-0.2, vmax=0.9)
    plt.colorbar(label="NDVI")
    plt.title(f"NDVI - {item.datetime.date()}")
    plt.axis("off")
    plt.savefig(out / "ndvi.png", dpi=150, bbox_inches="tight")
    plt.close()

    meta = {
        "scene": item.id,
        "date": str(item.datetime.date()),
        "cloud_cover": item.properties["eo:cloud_cover"],
        "stats": stats,
    }
    (out / "stats.json").write_text(json.dumps(meta, indent=2))
    return meta


def main():
    p = argparse.ArgumentParser(description="AgroPulse NDVI pipeline")
    p.add_argument("--aoi", required=True, help="GeoJSON file of the plot")
    p.add_argument("--start", required=True)
    p.add_argument("--end", required=True)
    p.add_argument("--out", default="/data/out")
    p.add_argument("--max-cloud", type=float, default=20)
    a = p.parse_args()

    geom = load_geometry(a.aoi)
    item = find_best_item(geom, a.start, a.end, a.max_cloud)
    if item is None:
        raise SystemExit("No Sentinel-2 scene found. Widen dates or raise --max-cloud.")
    print(f"Scene: {item.id} | cloud: {item.properties['eo:cloud_cover']:.1f}%")

    ndvi, transform, crs = compute_ndvi(item, geom)
    stats = compute_stats(ndvi)
    meta = save_outputs(ndvi, transform, crs, a.out, stats, item)
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
