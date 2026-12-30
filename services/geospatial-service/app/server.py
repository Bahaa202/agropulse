import hashlib
import json
import os
from datetime import datetime, timezone

import redis
from flask import Flask, jsonify, request

from app.adapters.live_adapters import (
    build_soil_zones,
    demo_telemetry,
    fetch_open_meteo,
    fetch_sentinel_stac_count,
)

app = Flask(__name__)
CACHE_TTL = int(os.environ.get("CACHE_TTL_SECONDS", "3600"))
STALE_TTL = int(os.environ.get("STALE_CACHE_TTL_SECONDS", "86400"))
TELEMETRY_MODE = os.environ.get("TELEMETRY_MODE", "auto").lower()

try:
    rclient = redis.Redis.from_url(os.environ.get("REDIS_URL", "redis://redis:6379/0"), socket_connect_timeout=2, decode_responses=True)
    rclient.ping()
except Exception:
    rclient = None

_mem_cache = {}


def cache_get(key):
    if rclient:
        try:
            raw = rclient.get(key)
            if raw:
                return json.loads(raw)
        except Exception:
            pass
    return _mem_cache.get(key)


def cache_set(key, value, ttl):
    _mem_cache[key] = value
    if rclient:
        try:
            rclient.setex(key, ttl, json.dumps(value))
        except Exception:
            pass


@app.get("/health")
def health():
    redis_ok = False
    if rclient:
        try:
            redis_ok = bool(rclient.ping())
        except Exception:
            redis_ok = False
    return jsonify({
        "status": "ok",
        "service": "geospatial-service",
        "redis": "connected" if redis_ok else "memory_fallback",
        "telemetry_mode": TELEMETRY_MODE,
    })


@app.post("/geo/providers/status")
def providers_status():
    return jsonify({
        "providers": [
            {"id": "sentinel2_stac", "name": "Sentinel-2 L2A STAC (Copernicus)", "configured": True, "mode": TELEMETRY_MODE},
            {"id": "soilgrids_250m", "name": "ISRIC SoilGrids v2 (250m)", "configured": True, "mode": TELEMETRY_MODE},
            {"id": "open_meteo", "name": "Open-Meteo Forecast & Soil Moisture", "configured": True, "mode": TELEMETRY_MODE},
            {"id": "nasa_power", "name": "NASA POWER Climatology", "configured": True, "mode": TELEMETRY_MODE},
            {"id": "sentinel_hub", "name": "Sentinel Hub Commercial", "configured": bool(os.environ.get("SENTINEL_HUB_CLIENT_ID")), "mode": "env_optional"},
            {"id": "openweather", "name": "OpenWeatherMap", "configured": bool(os.environ.get("OPENWEATHER_API_KEY")), "mode": "env_optional"},
        ],
        "redis_connected": bool(rclient),
    })


@app.post("/geo/analyze")
def analyze():
    body = request.get_json(silent=True) or {}
    lat = float(body.get("lat", 30.8015))
    lng = float(body.get("lng", 32.5117))
    farm_slug = str(body.get("slug", ""))
    is_sinai = "sinai" in farm_slug.lower() or (30.5 <= lat <= 31.2 and 32.2 <= lng <= 33.8)
    cache_key = "geo:" + hashlib.sha1(f"{lat:.3f}:{lng:.3f}:{is_sinai}".encode()).hexdigest()[:14]
    stale_key = f"{cache_key}:stale"

    if TELEMETRY_MODE != "demo":
        cached = cache_get(cache_key)
        if cached:
            cached["telemetry_mode"] = "cached"
            return jsonify(cached)

    mode = "demo_cached"
    live_weather = None
    live_scene = None

    if TELEMETRY_MODE in ("auto", "live"):
        try:
            live_weather = fetch_open_meteo(lat, lng)
            live_scene = fetch_sentinel_stac_count(lat, lng)
            mode = "live"
        except Exception:
            stale = cache_get(stale_key)
            if stale:
                stale["telemetry_mode"] = "stale_cache"
                stale["fallback_notice_ar"] = "تم عرض آخر قراءة محفوظة مؤقتاً بسبب بطء أو حد استهلاك API الخارجي"
                stale["fallback_notice_en"] = "Serving stale Redis cache due to external API latency or rate limit"
                return jsonify(stale)
            mode = "demo_cached"

    base = demo_telemetry(lat, lng, is_sinai=is_sinai)
    zones = build_soil_zones(lat, lng, body.get("geometry_geojson"), is_sinai=is_sinai)

    forecast = live_weather["forecast_14d"] if live_weather else base["forecast_14d"]
    sm0 = live_weather["moisture_0_7_pct"] if live_weather else base["moisture_0_7_pct"]
    sm7 = live_weather["moisture_7_28_pct"] if live_weather else base["moisture_7_28_pct"]
    avg_ndvi = round(sum(z["ndvi"] for z in zones) / len(zones), 3)
    avg_ndmi = round(sum(z["ndmi"] for z in zones) / len(zones), 3)
    avg_et0 = round(sum(d["et0_mm"] for d in forecast[:7]) / 7, 1)

    result = {
        "telemetry_mode": mode,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "confidence_badge": "Satellite Estimate",
        "confidence_badge_ar": "تقدير ستالايت",
        "fallback_notice_ar": None if mode == "live" else "وضع البيانات التجريبية / المخزّنة مؤقتاً (Demo / Cached Telemetry Mode)",
        "fallback_notice_en": None if mode == "live" else "Demo / Cached Telemetry Mode active (external satellite API keys unset or offline)",
        "scene": live_scene or {
            "source": base["source"],
            "scene_id": base["scene_id"],
            "scene_date": base["scene_date"],
            "cloud_cover": base["cloud_cover"],
        },
        "vegetation": {
            "ndvi_mean": avg_ndvi,
            "ndmi_mean": avg_ndmi,
            "evi_mean": round(avg_ndvi * 0.78, 3),
            "savi_mean": round(avg_ndvi * 0.89, 3),
            "crop_classification": [
                {"class": "sparse_vegetation", "label_ar": "غطاء نباتي متقطع (زيتون/أشجار)", "pct": 38.0 if is_sinai else 54.0},
                {"class": "bare_sand", "label_ar": "رمال عارية / إجهاد شديد", "pct": 34.0 if is_sinai else 18.0},
                {"class": "invasive_weeds", "label_ar": "بقع حشائش صحراوية", "pct": 19.0 if is_sinai else 8.0},
                {"class": "calcareous_crust", "label_ar": "قشرة جيرية / أملاح سطحية", "pct": 9.0 if is_sinai else 20.0},
            ],
            "timeseries_12m": base["timeseries_12m"],
        },
        "soil_moisture": {
            "sm_0_7_pct": sm0,
            "sm_7_28_pct": sm7,
            "status_ar": "إجهاد رطوبي سطحي — يُنصح بري متقطع قصير" if sm0 < 16 else "رطوبة سطحية متزنة",
            "status_en": "Surface moisture deficit — short drip pulses advised" if sm0 < 16 else "Balanced surface moisture",
            "zones": [{"code": z["code"], "moisture_pct": z["moisture_pct"], "ndmi": z["ndmi"]} for z in zones],
        },
        "soil_zones": zones,
        "climate_risk": {
            "et0_7d_avg_mm": avg_et0,
            "risk_level": "moderate_high" if is_sinai else "moderate",
            "risks": [
                {"type": "heat_stress", "label_ar": "إجهاد حراري ورياح خماسين", "score": 68 if is_sinai else 52, "severity": "moderate"},
                {"type": "salinity_buildup", "label_ar": "تراكم أملاح حول النقاطات", "score": 78 if is_sinai else 44, "severity": "high" if is_sinai else "low"},
                {"type": "water_deficit", "label_ar": "فقد رطوبة التربة الرملية", "score": 74 if is_sinai else 49, "severity": "high" if is_sinai else "moderate"},
                {"type": "frost", "label_ar": "صقيع ليلي شتوي", "score": 32 if is_sinai else 20, "severity": "low"},
            ],
            "forecast_14d": forecast,
        },
    }

    cache_set(cache_key, result, CACHE_TTL)
    cache_set(stale_key, result, STALE_TTL)
    return jsonify(result)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5001")))
