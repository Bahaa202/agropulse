import os

import requests

from app.engine import evaluate_water, load_kb, rank_crops_for_soil, target_crop_conditioning, weed_control_guide


def retrieve_kb_context(question, crop_id="olive"):
    kb = load_kb()
    q = (question or "").lower()
    sources = []
    chunks = []

    if any(k in q for k in ("ماء", "مياه", "بئر", "ملوح", "ec", "ph", "water", "salin", "tds", "بون")):
        sources.append("docs/agronomy-kb/water_salinity.json")
        chunks.append("Water Salinity KB: EC > 2.2 harms peanuts; EC 3-4.5 requires olive/barley/date palm + 15-25% leaching fraction + humic acid + acid injection for pH > 7.8.")
    if any(k in q for k in ("حشيش", "حشائش", "حلفا", "سعد", "زمير", "نجيل", "عاقول", "weed", "halfa", "oat")):
        sources.append("docs/agronomy-kb/desert_weeds.json")
        weeds = weed_control_guide(crop_id)
        chunks.append("Weeds KB: " + "; ".join(f"{w['name_ar']}: {w['mechanical_ar']}" for w in weeds[:3]))
    if any(k in q for k in ("تسميد", "سماد", "نيتروجين", "بوتاسيوم", "فوسفور", "حديد", "كبريت", "جبس", "npk", "fertil", "iron", "sulfur")):
        sources.append("docs/agronomy-kb/nutrients.json")
        chunks.append("Nutrients KB: Alkaline calcareous soils (pH > 7.8) require elemental sulfur 150 kg/fed + gypsum 1.2 ton/fed + Fe-EDDHA 6% chelated iron + phosphoric acid.")

    sources.append("docs/agronomy-kb/crops.json")
    crop = next((c for c in kb["crops"] if c["id"] == crop_id), kb["crops"][0])
    chunks.append(f"Crop KB ({crop['name_ar']}): cycle={crop['cycle_months']}m, max_ec={crop['water']['max_ec_ds_m']} dS/m, notes={crop['notes_ar']}")
    return list(dict.fromkeys(sources)), "\n".join(chunks)


def answer_grounded_chat(question, context, locale="ar"):
    farm = context.get("farm") or {}
    telemetry = context.get("telemetry") or {}
    lab_reports = context.get("lab_reports") or []
    well = farm.get("well_info") or {}
    crop_id = farm.get("target_crop") or "olive"
    area = float(farm.get("area_feddans") or 26.0)
    documents = context.get("attached_documents") or context.get("documents") or []
    primary_doc = documents[0] if documents else None
    doc_metrics = (primary_doc or {}).get("detected_metrics") or {}
    doc_excerpt = "\n".join(
        f"[{d.get('file_name', 'file')}]: {str(d.get('full_text') or '')[:1200]}"
        for d in documents[:3] if d.get("full_text")
    )
    is_lab_calibrated = bool(well.get("lab_tested")) or len(lab_reports) > 0 or bool(doc_metrics)
    badge = "Lab-Calibrated" if is_lab_calibrated else "Satellite Estimate"
    badge_ar = "معايرة معملية" if is_lab_calibrated else "تقدير ستالايت"

    sources, kb_text = retrieve_kb_context(question, crop_id)
    if telemetry:
        sources.append("geospatial-service (live/cached telemetry)")
    if lab_reports:
        sources.append(f"lab_reports ({len(lab_reports)} uploaded)")
    for d in documents[:3]:
        if d.get("file_name"):
            sources.append(d["file_name"])

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

    if api_key:
        prompt = (
            "You are Madar (مدار), an Egyptian desert reclamation & GIS agronomic AI advisor.\n"
            "STRICT ANTI-HALLUCINATION RULES:\n"
            "- Only cite numbers present in the provided context, uploaded documents, or KB.\n"
            "- Clearly state if well water is NOT lab-tested.\n"
            f"- Respond concisely in {'Arabic' if locale == 'ar' else 'English'}.\n\n"
            f"FARM CONTEXT: name={farm.get('name_ar', 'Sinai Farm')}, area={area} feddans, crop={crop_id}, well={well}\n"
            f"TELEMETRY: {telemetry.get('vegetation', {}).get('ndvi_mean')}, moisture={telemetry.get('soil_moisture', {}).get('sm_0_7_pct')}%\n"
            f"UPLOADED FILE METRICS: {doc_metrics}\n"
            f"UPLOADED FILE CONTENT:\n{doc_excerpt}\n"
            f"RETRIEVED KB:\n{kb_text}\n\n"
            f"USER QUESTION: {question}"
        )
        try:
            r = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}",
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=10,
            )
            if r.ok:
                text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                return {
                    "answer": text,
                    "mode": "gemini_rag",
                    "confidence_badge": badge,
                    "confidence_badge_ar": badge_ar,
                    "sources": sources,
                }
        except Exception:
            pass

    # Deterministic rule-based grounded fallback using uploaded file metrics if available
    soil_sample = {
        "ph": doc_metrics.get("ph", 8.1),
        "sand_pct": doc_metrics.get("sand_pct", 74),
        "clay_pct": doc_metrics.get("clay_pct", 12),
        "soc_g_kg": doc_metrics.get("organic_matter_pct", 3.5),
        "lime_pct": doc_metrics.get("lime_pct", 14),
    }
    ec = doc_metrics.get("ec_ds_m", well.get("ec_ds_m", well.get("estimated_ec_ds_m", 3.4)))
    top_crops = rank_crops_for_soil(soil_sample, water_ec=ec)[:3]
    plan = target_crop_conditioning(crop_id, soil_sample, water_ec=ec, area_feddans=doc_metrics.get("area_feddans", area))
    water = evaluate_water({**well, **doc_metrics, "lab_tested": is_lab_calibrated}, crop_id=crop_id)
    weeds = weed_control_guide(crop_id)[:2]

    if locale == "en":
        ans = (
            f"[{badge} · Deterministic Rule Engine]\n"
            f"Parcel: {farm.get('name', 'Sinai 26-Feddan')} ({area} feddans) | Target crop: {plan['name_en']}\n"
            f"• Top Year-1 crops: {', '.join(c['name_en'] + ' (' + str(c['score']) + '%)' for c in top_crops)}.\n"
            f"• Groundwater: EC {water['metrics']['ec_ds_m']} dS/m — {water['compatibility_en']} (Leaching: {water['leaching_fraction_pct']}%).\n"
            f"• Soil conditioning: {'; '.join(a['item_en'] + ' (' + a['rate_per_feddan'] + ')' for a in plan['amendments'][:3])}.\n"
            f"• Weeds to watch: {', '.join(w['name_en'] for w in weeds)}."
        )
    else:
        ans = (
            f"📊 **ملخص تحليلي مُستند إلى بيانات المزرعة ({badge_ar} — محرك القواعد المحلي بدون مفتاح Gemini):**\n"
            f"• **الأرض:** {farm.get('name_ar', 'مزرعة سيناء 26 فدان')} ({area} فدان) | المحصول المستهدف: **{plan['name_ar']}**.\n"
            f"• **أفضل محاصيل السنة الأولى:** " + "، ".join(f"{c['name_ar']} ({c['score']}%)" for c in top_crops) + ".\n"
            f"• **توافق مياه البئر:** ملوحة تقديرية `{water['metrics']['ec_ds_m']} dS/m` — **{water['compatibility_ar']}** (معامل غسيل مقترح `{water['leaching_fraction_pct']}%`). "
            + ("" if well.get("lab_tested") else "⚠️ البئر غير محلل معملياً — اسحب عينة فورية لرفع دقة التوصية.") + "\n"
            f"• **تعديل التربة والتسميد:** " + " + ".join(f"{a['item_ar']} ({a['rate_per_feddan']})" for a in plan["amendments"][:3]) + ".\n"
            f"• **مكافحة الحشائش الغازية:** " + "، ".join(w["name_ar"] for w in weeds) + " — حرث شمسي وعزيق مبكر ورش موضعي حول الأشجار."
        )

    return {
        "answer": ans,
        "mode": "rule_fallback",
        "confidence_badge": badge,
        "confidence_badge_ar": badge_ar,
        "sources": sources,
    }
