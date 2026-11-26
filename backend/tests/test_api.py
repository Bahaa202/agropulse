from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_plot_rejects_non_polygon():
    r = client.post(
        "/plots",
        json={"name": "x", "geometry": {"type": "Point", "coordinates": [30, 30]}},
    )
    assert r.status_code == 422


def test_analysis_rejects_bad_dates():
    r = client.post("/plots/1/analyses", json={"start": "2026-11-15", "end": "2026-09-01"})
    assert r.status_code == 422
