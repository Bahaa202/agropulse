from app.server import app


def test_health():
    client = app.test_client()
    r = client.get("/health")
    assert r.status_code == 200
    assert r.get_json()["service"] == "geospatial-service"


def test_analyze_sinai_returns_zones():
    client = app.test_client()
    r = client.post("/geo/analyze", json={"lat": 30.8015, "lng": 32.5117, "slug": "sinai-26-feddan"})
    assert r.status_code == 200
    data = r.get_json()
    assert len(data["soil_zones"]) == 4
    assert "vegetation" in data and "soil_moisture" in data and "climate_risk" in data
