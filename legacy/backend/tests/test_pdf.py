from pathlib import Path

from app.services.pdf_report import build_report

REPORT = {
    "date": "2026-09-17",
    "cloud_cover": 0.0,
    "ndvi": {"mean": 0.30, "pct_below_threshold": 44.4},
    "ndmi": {"mean": 0.05, "pct_below_threshold": 27.3},
    "climate": {"days": 76, "temp_mean_c": 24.0, "temp_max_c": 39.7, "temp_min_c": 13.0,
                "rain_total_mm": 6.2, "humidity_mean_pct": 57.8, "solar_mean_kwh_m2_day": 19.5},
    "soil": {"ph": 7.9, "clay_pct": 31, "sand_pct": 46, "silt_pct": 23,
             "soc_g_kg": 9.6, "nitrogen_g_kg": 0.85, "cec_cmol_kg": 13.6},
    "crops": [
        {"crop": "wheat", "score": 97.7, "class": "High", "limiting_factor": "ph",
         "limiting_value": 7.9, "season": [11, 12, 1, 2, 3, 4]},
        {"crop": "alfalfa", "score": 100.0, "class": "High", "limiting_factor": None,
         "limiting_value": None, "season": list(range(1, 13))},
    ],
}


def test_pdf_is_generated():
    pdf = build_report("Plot A", 106.4, 1, {"start": "2026-09-01", "end": "2026-11-15"},
                       REPORT, Path("/nonexistent.png"))
    assert pdf.startswith(b"%PDF") and len(pdf) > 2000


def test_pdf_without_soil():
    r = {**REPORT, "soil": None, "crops": []}
    assert build_report("Plot A", 10, 2, {"start": "a", "end": "b"}, r, Path("/nope.png")).startswith(b"%PDF")


def test_pdf_with_trend():
    trend = {
        "points": [
            {"month": "2026-01", "date": "2026-01-10", "ndvi": 0.30, "ndmi": 0.10},
            {"month": "2026-03", "date": "2026-03-10", "ndvi": 0.50, "ndmi": -0.10},
        ],
        "gaps": [{"month": "2026-02", "reason": "cloudy"}],
        "summary": {
            "months_with_data": 2, "ndvi_mean": 0.4,
            "ndvi_peak": {"month": "2026-03", "value": 0.5},
            "ndvi_low": {"month": "2026-01", "value": 0.3},
            "ndmi_stress_months": ["2026-03"],
        },
    }
    pdf = build_report("Plot A", 10, 3, {"start": "a", "end": "b"}, REPORT, Path("/nope.png"), trend)
    assert pdf.startswith(b"%PDF") and len(pdf) > 2000


def test_pdf_with_management_notes():
    r = {
        **REPORT,
        "soil_warnings": ["Alkaline soils may be saline."],
        "soil_fertility": [{"property": "soc_g_kg", "level": "low", "value": 9.6, "actions": ["Apply compost"]}],
        "treatments": {"wheat": [{"factor": "ph", "direction": "high", "severity": "moderate",
                                  "value": 7.9, "optimal": [6, 7.8], "actions": ["Apply sulfur"]}]},
    }
    pdf = build_report("Plot A", 10, 4, {"start": "a", "end": "b"}, r, Path("/nope.png"))
    assert pdf.startswith(b"%PDF") and len(pdf) > 2000
