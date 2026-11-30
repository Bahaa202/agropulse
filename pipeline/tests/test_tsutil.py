from datetime import datetime, timezone
from types import SimpleNamespace

from tsutil import candidates_by_month, months_in_range, summarize


def item(id_, day, cloud):
    dt = datetime.fromisoformat(day).replace(tzinfo=timezone.utc)
    return SimpleNamespace(id=id_, datetime=dt, properties={"eo:cloud_cover": cloud})


def test_candidates_pick_clearest_per_month():
    items = [item("a", "2026-03-02", 30), item("b", "2026-03-12", 5),
             item("c", "2026-03-22", 12), item("d", "2026-03-27", 50),
             item("e", "2026-04-01", 1)]
    g = candidates_by_month(items, per_month=2)
    assert list(g) == ["2026-03", "2026-04"]
    assert [i.id for i in g["2026-03"]] == ["b", "c"]


def test_months_in_range():
    assert months_in_range("2025-11-20", "2026-02-03") == ["2025-11", "2025-12", "2026-01", "2026-02"]


def test_summarize():
    pts = [{"month": "2026-01", "ndvi": 0.2, "ndmi": -0.1},
           {"month": "2026-02", "ndvi": 0.6, "ndmi": 0.2}]
    s = summarize(pts)
    assert s["ndvi_peak"]["month"] == "2026-02"
    assert s["ndmi_stress_months"] == ["2026-01"]
