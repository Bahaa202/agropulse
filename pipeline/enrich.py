from climatology import fetch_climatology
from crops import rank_crops
from soil import fetch_soil


def add_soil_and_crops(report, geom):
    soil = clim = None
    try:
        soil = fetch_soil(geom)
    except Exception as e:
        report["soil_error"] = f"{type(e).__name__}: {e}"
    try:
        clim = fetch_climatology(geom)
    except Exception as e:
        report["climatology_error"] = f"{type(e).__name__}: {e}"

    report["soil"] = soil
    report["climatology"] = clim

    if soil is None or clim is None:
        # Ranking on partial data would be misleading, so skip it.
        report["crops"] = []
        return
    report["crops"] = rank_crops(soil, clim)
