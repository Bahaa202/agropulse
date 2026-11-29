from crops import rank_crops
from soil import fetch_soil


def add_soil_and_crops(report, geom):
    try:
        soil = fetch_soil(geom)
    except Exception as e:
        soil = None
        report["soil_error"] = f"{type(e).__name__}: {e}"
    report["soil"] = soil

    if soil is None:
        # Ranking on climate alone would be misleading, so skip it.
        report["crops"] = []
        return

    inputs = dict(soil)
    climate = report["climate"]
    inputs["temp_mean_c"] = climate["temp_mean_c"]
    inputs["temp_max_mean_c"] = climate.get("temp_max_mean_c")
    report["crops"] = rank_crops(inputs)
