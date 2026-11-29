import json
from pathlib import Path

_SPEC = json.loads((Path(__file__).parent / "crops.json").read_text())
CROPS = {k: v for k, v in _SPEC.items() if not k.startswith("_")}


def trap(x, a, b, c, d):
    """Trapezoid membership: 0 outside [a, d], 1 inside [b, c], linear between."""
    if x is None:
        return None
    if x <= a or x >= d:
        return 0.0
    if b <= x <= c:
        return 1.0
    return (x - a) / (b - a) if x < b else (d - x) / (d - c)


def classify(score):
    if score >= 75:
        return "High"
    if score >= 50:
        return "Moderate"
    if score >= 25:
        return "Marginal"
    return "Unsuitable"


def season_temps(monthly, months):
    idx = [m - 1 for m in months]
    mean = lambda arr: sum(arr[i] for i in idx) / len(idx)
    return round(mean(monthly["t2m"]), 1), round(mean(monthly["t2m_max"]), 1)


def rank_crops(inputs, monthly=None):
    """inputs: soil values (and optionally temps). monthly: climatology, used to
    compute each crop's temperatures over its own growing season."""
    results = []
    for name, spec in CROPS.items():
        local = dict(inputs)
        months = spec.get("season", list(range(1, 13)))
        if monthly:
            local["temp_mean_c"], local["temp_max_mean_c"] = season_temps(monthly, months)
        scores = {}
        for factor, rng in spec["factors"].items():
            s = trap(local.get(factor), *rng)
            if s is not None:
                scores[factor] = s
        if not scores:
            continue
        prod = 1.0
        for s in scores.values():
            prod *= s
        score = round(prod ** (1 / len(scores)) * 100, 1)
        lim = min(scores, key=scores.get)
        limited = scores[lim] < 0.999
        results.append({
            "crop": name,
            "score": score,
            "class": classify(score),
            "limiting_factor": lim if limited else None,
            "limiting_value": local.get(lim) if limited else None,
            "factors_used": len(scores),
            "season": months,
            "season_temp_mean_c": local.get("temp_mean_c"),
            "season_temp_max_c": local.get("temp_max_mean_c"),
        })
    results.sort(key=lambda r: r["score"], reverse=True)
    return results
