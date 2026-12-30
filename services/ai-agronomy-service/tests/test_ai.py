from app.server import app


def test_health_and_kb():
    c = app.test_client()
    r = c.get("/health")
    assert r.status_code == 200
    assert r.get_json()["kb_crops"] >= 15


def test_target_crop_and_water_and_fallback_chat():
    c = app.test_client()
    r1 = c.post("/agronomy/target-crop", json={"crop_id": "peanut", "soil": {"ph": 8.2, "sand_pct": 87}, "water_ec": 3.4, "area_feddans": 26})
    assert r1.status_code == 200
    assert len(r1.get_json()["amendments"]) >= 2

    r2 = c.post("/agronomy/water/evaluate", json={"crop_id": "peanut", "ec_ds_m": 3.4, "ph": 8.1, "lab_tested": False})
    assert r2.status_code == 200
    assert r2.get_json()["confidence_badge"] == "Satellite Estimate"

    r3 = c.post("/ai/chat", json={"question": "ما هو أفضل حل لملوحة المياه والحلفا؟", "locale": "ar"})
    assert r3.status_code == 200
    assert r3.get_json()["mode"] in ("gemini_rag", "rule_fallback")
