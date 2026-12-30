from collections import defaultdict


def months_in_range(start, end):
    """['2025-12', ...] from 'YYYY-MM-DD' strings, inclusive."""
    y, m = int(start[:4]), int(start[5:7])
    ey, em = int(end[:4]), int(end[5:7])
    out = []
    while (y, m) <= (ey, em):
        out.append(f"{y:04d}-{m:02d}")
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return out


def candidates_by_month(items, per_month=3):
    """Group scenes by month, keep the clearest few per month, sorted by month."""
    groups = defaultdict(list)
    for it in items:
        groups[it.datetime.strftime("%Y-%m")].append(it)
    return {
        m: sorted(v, key=lambda i: i.properties["eo:cloud_cover"])[:per_month]
        for m, v in sorted(groups.items())
    }


def summarize(points):
    best = max(points, key=lambda p: p["ndvi"])
    low = min(points, key=lambda p: p["ndvi"])
    return {
        "months_with_data": len(points),
        "ndvi_mean": round(sum(p["ndvi"] for p in points) / len(points), 3),
        "ndvi_peak": {"month": best["month"], "value": best["ndvi"]},
        "ndvi_low": {"month": low["month"], "value": low["ndvi"]},
        "ndmi_stress_months": [p["month"] for p in points if p["ndmi"] < 0],
    }
