from crops import CROPS
from treatments import _RULES, crop_treatments, fertility_flags, soil_warnings

OPTIMAL_MAIZE = {"ph": 6.5, "clay_pct": 25, "sand_pct": 40, "temp_mean_c": 25, "temp_max_mean_c": 33}


def test_alkaline_soil_gets_acidifying_actions():
    t = crop_treatments("maize", {**OPTIMAL_MAIZE, "ph": 8.4})
    ph = next(x for x in t if x["factor"] == "ph")
    assert ph["direction"] == "high" and ph["severity"] == "severe"
    assert any("sulfur" in a.lower() for a in ph["actions"])


def test_optimal_soil_needs_no_treatment():
    assert crop_treatments("maize", OPTIMAL_MAIZE) == []


def test_most_severe_first():
    t = crop_treatments("maize", {**OPTIMAL_MAIZE, "ph": 8.4, "clay_pct": 37})
    assert [x["severity"] for x in t] == sorted([x["severity"] for x in t],
                                                key=lambda s: {"severe": 0, "moderate": 1, "mild": 2}[s])


def test_fertility_flags():
    flags = fertility_flags({"soc_g_kg": 4.0, "nitrogen_g_kg": 0.85, "cec_cmol_kg": 20})
    assert [f["property"] for f in flags] == ["soc_g_kg", "nitrogen_g_kg"]
    assert flags[0]["level"] == "very low" and flags[1]["level"] == "low"


def test_salinity_warning_only_for_alkaline():
    assert soil_warnings({"ph": 7.9}) and not soil_warnings({"ph": 6.8})


def test_rules_cover_every_crop_factor():
    bases = {("temp" if f.startswith("temp") else f) for s in CROPS.values() for f in s["factors"]}
    for b in bases:
        for d in ("low", "high"):
            assert _RULES["factors"].get(f"{b}_{d}"), f"missing rule {b}_{d}"


def test_perennial_temperature_advice_has_no_sowing_date():
    for d in ("low", "high"):
        assert "sowing" not in " ".join(_RULES["factors"][f"temp_{d}_perennial"]).lower()
    soil = {"ph": 7.5, "clay_pct": 10, "sand_pct": 60, "temp_mean_c": 24, "temp_max_mean_c": 30}
    t = crop_treatments("date palm", soil)
    assert t and all("sowing" not in " ".join(x["actions"]).lower() for x in t)
