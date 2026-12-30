import os

from flask import Flask, jsonify, request

from app.engine import evaluate_water, load_kb, rank_crops_for_soil, target_crop_conditioning, weed_control_guide
from app.rag import answer_grounded_chat

app = Flask(__name__)


@app.get("/health")
def health():
    kb = load_kb()
    return jsonify({
        "status": "ok",
        "service": "ai-agronomy-service",
        "gemini_configured": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
        "kb_crops": len(kb["crops"]),
        "kb_weeds": len(kb["weeds"]),
    })


@app.post("/agronomy/crops/rank")
def crops_rank():
    body = request.get_json(silent=True) or {}
    soil = body.get("soil") or {"ph": 8.1, "sand_pct": 74, "clay_pct": 12}
    water_ec = body.get("water_ec")
    return jsonify({"crops": rank_crops_for_soil(soil, water_ec=water_ec)})


@app.post("/agronomy/target-crop")
def target_crop():
    body = request.get_json(silent=True) or {}
    return jsonify(target_crop_conditioning(
        crop_id=body.get("crop_id", "olive"),
        soil=body.get("soil") or {"ph": 8.1, "sand_pct": 74, "clay_pct": 12, "soc_g_kg": 3.5, "lime_pct": 14},
        water_ec=body.get("water_ec"),
        area_feddans=float(body.get("area_feddans", 26.0)),
        et0_mm_day=float(body.get("et0_mm_day", 5.2)),
    ))


@app.post("/agronomy/water/evaluate")
def water_eval():
    body = request.get_json(silent=True) or {}
    return jsonify(evaluate_water(body.get("well") or body, crop_id=body.get("crop_id", "olive")))


@app.post("/agronomy/weeds/guide")
def weeds():
    body = request.get_json(silent=True) or {}
    return jsonify({"weeds": weed_control_guide(crop_id=body.get("crop_id"), symptoms=body.get("symptoms", ""))})


@app.post("/ai/chat")
def chat():
    body = request.get_json(silent=True) or {}
    question = body.get("question", "")
    if not question.strip():
        return jsonify({"error": "question is required"}), 400
    return jsonify(answer_grounded_chat(question, body.get("context") or {}, locale=body.get("locale", "ar")))


@app.post("/ai/report-summary")
def report_summary():
    body = request.get_json(silent=True) or {}
    ctx = body.get("context") or {}
    res = answer_grounded_chat("أعطني ملخصاً تنفيذياً شاملاً لحالة المزرعة وتوصيات السنة الأولى", ctx, locale=body.get("locale", "ar"))
    return jsonify(res)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5002")))
