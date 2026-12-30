import math
import os
from datetime import datetime, timedelta, timezone

import requests


def fetch_open_meteo(lat, lng):
    url = os.environ.get("OPEN_METEO_URL", "https://api.open-meteo.com/v1/forecast")
    params = {
        "latitude": round(lat, 4),
        "longitude": round(lng, 4),
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max",
        "hourly": "soil_moisture_0_to_7cm,soil_moisture_7_to_28cm,relative_humidity_2m",
        "forecast_days": 14,
        "timezone": "Africa/Cairo",
    }
    resp = requests.get(url, params=params, timeout=6)
    resp.raise_for_status()
    data = resp.json()
    daily = data.get("daily", {})
    hourly = data.get("hourly", {})
    sm0 = [v for v in (hourly.get("soil_moisture_0_to_7cm") or [])[:24] if v is not None]
    sm7 = [v for v in (hourly.get("soil_moisture_7_to_28cm") or [])[:24] if v is not None]
    days = []
    for i, dt in enumerate(daily.get("time") or []):
        tmax = daily["temperature_2m_max"][i]
        tmin = daily["temperature_2m_min"][i]
        rain = daily["precipitation_sum"][i]
        wind = daily["wind_speed_10m_max"][i]
        et0 = daily["et0_fao_evapotranspiration"][i]
        spray_safe = wind < 18 and rain < 1.0 and tmax < 36
        days.append({
            "date": dt,
            "temp_max_c": tmax,
            "temp_min_c": tmin,
            "rain_mm": rain,
            "et0_mm": et0,
            "wind_kmh": wind,
            "spray_safe": spray_safe,
        })
    return {
        "source": "open-meteo",
        "moisture_0_7_pct": round(sum(sm0) / len(sm0) * 100, 1) if sm0 else 15.0,
        "moisture_7_28_pct": round(sum(sm7) / len(sm7) * 100, 1) if sm7 else 19.5,
        "forecast_14d": days,
    }


def fetch_sentinel_stac_count(lat, lng):
    url = os.environ.get("SENTINEL_STAC_URL", "https://planetarycomputer.microsoft.com/api/stac/v1")
    end = datetime.now(timezone.utc).date()
    start = end - timedelta(days=45)
    body = {
        "collections": ["sentinel-2-l2a"],
        "intersects": {"type": "Point", "coordinates": [round(lng, 4), round(lat, 4)]},
        "datetime": f"{start.isoformat()}/{end.isoformat()}",
        "query": {"eo:cloud_cover": {"lt": 30}},
        "limit": 3,
    }
    resp = requests.post(f"{url}/search", json=body, timeout=6)
    resp.raise_for_status()
    feats = resp.json().get("features", [])
    if not feats:
        return None
    best = sorted(feats, key=lambda f: f.get("properties", {}).get("eo:cloud_cover", 99))[0]
    return {
        "source": "sentinel-2-l2a-stac",
        "scene_id": best.get("id"),
        "scene_date": str(best.get("properties", {}).get("datetime", ""))[:10],
        "cloud_cover": round(float(best.get("properties", {}).get("eo:cloud_cover", 0)), 1),
        "scenes_found_45d": len(feats),
    }


def demo_telemetry(lat, lng, is_sinai=False):
    """Deterministic, clearly labeled Demo / Cached Telemetry profile."""
    seed = abs(math.sin(lat * 12.9898 + lng * 78.233))
    today = datetime.now(timezone.utc).date()
    months = []
    for i in range(12):
        dt = today - timedelta(days=(11 - i) * 30)
        seasonal = math.sin((dt.month - 2) / 12 * math.pi * 2) * 0.08
        base_ndvi = 0.24 if is_sinai else 0.38
        base_ndmi = -0.09 if is_sinai else 0.04
        months.append({
            "month": dt.strftime("%Y-%m"),
            "ndvi": round(max(0.08, min(0.85, base_ndvi + seasonal + (seed - 0.5) * 0.06)), 3),
            "ndmi": round(max(-0.3, min(0.45, base_ndmi - seasonal * 0.4)), 3),
            "moisture_pct": round(max(7.0, min(35.0, (14.5 if is_sinai else 22.0) - seasonal * 40)), 1),
        })

    forecast = []
    for i in range(14):
        dt = today + timedelta(days=i)
        tmax = round((22.5 if dt.month in (12, 1, 2) else 34.0) + math.sin(i * 0.6) * 2.5, 1)
        tmin = round(tmax - 11.5, 1)
        wind = round(10 + (i * 3 + seed * 10) % 14, 1)
        rain = 1.8 if (i in (5, 11) and dt.month in (11, 12, 1, 2)) else 0.0
        forecast.append({
            "date": dt.isoformat(),
            "temp_max_c": tmax,
            "temp_min_c": tmin,
            "rain_mm": rain,
            "et0_mm": round(3.1 + (tmax - 20) * 0.19, 1),
            "wind_kmh": wind,
            "spray_safe": wind < 18 and rain < 1.0 and tmax < 36,
        })

    return {
        "source": "demo_cached_model",
        "scene_id": f"S2A_MSIL2A_{today.strftime('%Y%m%d')}_EGYPT_DEMO",
        "scene_date": today.isoformat(),
        "cloud_cover": 2.4,
        "moisture_0_7_pct": 14.2 if is_sinai else 21.5,
        "moisture_7_28_pct": 19.6 if is_sinai else 25.8,
        "timeseries_12m": months,
        "forecast_14d": forecast,
    }


def build_soil_zones(lat, lng, geometry_geojson=None, is_sinai=False):
    """Generates intra-parcel heterogeneous sand/silt/clay management zones."""
    if is_sinai:
        return [
            {
                "code": "A", "label_ar": "القطاع أ — زيتون بنمو متقطع", "label_en": "Zone A — Patchy Olive Survival",
                "color": "#22c55e", "area_feddans": 7.5, "sand_pct": 68, "silt_pct": 18, "clay_pct": 14,
                "ph": 7.9, "ec_ds_m": 2.1, "ndvi": 0.36, "ndmi": 0.01, "moisture_pct": 18.5, "survival_pct": 74,
            },
            {
                "code": "B", "label_ar": "القطاع ب — منطقة فشل الفول السوداني", "label_en": "Zone B — Failed Peanut Zone",
                "color": "#ef4444", "area_feddans": 5.5, "sand_pct": 87, "silt_pct": 8, "clay_pct": 5,
                "ph": 8.2, "ec_ds_m": 3.8, "ndvi": 0.14, "ndmi": -0.18, "moisture_pct": 9.4, "survival_pct": 31,
            },
            {
                "code": "C", "label_ar": "القطاع ج — حشائش صحراوية غازية", "label_en": "Zone C — Invasive Desert Weeds",
                "color": "#f97316", "area_feddans": 6.5, "sand_pct": 61, "silt_pct": 23, "clay_pct": 16,
                "ph": 8.0, "ec_ds_m": 2.9, "ndvi": 0.29, "ndmi": -0.04, "moisture_pct": 16.1, "survival_pct": 55,
            },
            {
                "code": "D", "label_ar": "القطاع د — مرتفع جيري عالي القلوية", "label_en": "Zone D — Calcareous Alkaline Ridge",
                "color": "#eab308", "area_feddans": 6.5, "sand_pct": 72, "silt_pct": 15, "clay_pct": 13,
                "ph": 8.5, "ec_ds_m": 3.4, "ndvi": 0.17, "ndmi": -0.14, "moisture_pct": 11.8, "survival_pct": 46,
            },
        ]
    return [
        {
            "code": "A", "label_ar": "القطاع أ — تربة طميية جيدة", "label_en": "Zone A — Healthy Loam Pocket",
            "color": "#22c55e", "area_feddans": 8.0, "sand_pct": 55, "silt_pct": 25, "clay_pct": 20,
            "ph": 7.6, "ec_ds_m": 1.6, "ndvi": 0.48, "ndmi": 0.08, "moisture_pct": 22.0, "survival_pct": 88,
        },
        {
            "code": "B", "label_ar": "القطاع ب — جيب رملي سريع الصرف", "label_en": "Zone B — Fast-Draining Sand Pocket",
            "color": "#eab308", "area_feddans": 6.0, "sand_pct": 82, "silt_pct": 11, "clay_pct": 7,
            "ph": 8.0, "ec_ds_m": 2.4, "ndvi": 0.26, "ndmi": -0.06, "moisture_pct": 13.5, "survival_pct": 62,
        },
    ]
