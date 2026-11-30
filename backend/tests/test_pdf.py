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
