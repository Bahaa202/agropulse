from climatology import fetch_climatology
from crops import rank_crops
from soil import fetch_soil
from treatments import crop_treatments, fertility_flags, soil_warnings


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

    ranked = rank_crops(soil, clim)
    report["crops"] = ranked
    report["treatments"] = {
        r["crop"]: crop_treatments(
            r["crop"],
            {**soil, "temp_mean_c": r["season_temp_mean_c"], "temp_max_mean_c": r["season_temp_max_c"]},
        )
        for r in ranked
    }
    report["soil_fertility"] = fertility_flags(soil)
    report["soil_warnings"] = soil_warnings(soil)
