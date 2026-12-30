import json
import os
from pathlib import Path

KB_DIR = Path(os.environ.get("AGRONOMY_KB_DIR", Path(__file__).resolve().parents[3] / "docs" / "agronomy-kb"))


def load_kb():
    return {
        "crops": json.loads((KB_DIR / "crops.json").read_text(encoding="utf-8"))["crops"],
        "water": json.loads((KB_DIR / "water_salinity.json").read_text(encoding="utf-8")),
        "weeds": json.loads((KB_DIR / "desert_weeds.json").read_text(encoding="utf-8"))["weeds"],
        "nutrients": json.loads((KB_DIR / "nutrients.json").read_text(encoding="utf-8")),
    }


def trap(x, a, b, c, d):
    if x is None:
        return None
    x = float(x)
    if x <= a or x >= d:
        return 0.0
    if b <= x <= c:
        return 1.0
    return (x - a) / (b - a) if x < b else (d - x) / (d - c)


def classify_score(score):
    if score >= 75:
        return "High", "ملاءمة عالية"
    if score >= 50:
        return "Moderate", "ملاءمة متوسطة"
    if score >= 25:
        return "Marginal", "ملاءمة هامشية"
    return "Unsuitable", "غير مناسب دون معالجة"


def rank_crops_for_soil(soil, water_ec=None, temp_mean_c=23.0, temp_max_mean_c=31.0):
    kb = load_kb()
    ranked = []
    for crop in kb["crops"]:
        scores = {}
        for factor, rng in crop["factors"].items():
            val = soil.get(factor)
            if factor == "temp_mean_c":
                val = temp_mean_c
            elif factor == "temp_max_mean_c":
                val = temp_max_mean_c
            s = trap(val, *rng)
            if s is not None:
                scores[factor] = s

        # Groundwater salinity factor
        if water_ec is not None:
            opt_ec = crop["water"]["opt_ec_ds_m"]
            max_ec = crop["water"]["max_ec_ds_m"]
            if water_ec <= opt_ec:
                scores["water_ec"] = 1.0
            elif water_ec >= max_ec * 1.35:
                scores["water_ec"] = 0.08
            else:
                scores["water_ec"] = max(0.1, round(1 - (water_ec - opt_ec) / max(0.5, max_ec * 1.35 - opt_ec), 3))

        if not scores:
            continue
        prod = 1.0
        for s in scores.values():
            prod *= max(s, 0.02)
        score = round((prod ** (1 / len(scores))) * 100, 1)
        lim = min(scores, key=scores.get)
        cls_en, cls_ar = classify_score(score)
        ranked.append({
            "crop_id": crop["id"],
            "name_en": crop["name_en"],
            "name_ar": crop["name_ar"],
            "cycle_months": crop["cycle_months"],
            "score": score,
            "class": cls_en,
            "class_ar": cls_ar,
            "limiting_factor": lim if scores[lim] < 0.95 else None,
            "water_max_ec": crop["water"]["max_ec_ds_m"],
            "season_m3_feddan": crop["water"]["season_m3_feddan"],
            "drought_tolerance": crop["water"]["drought_tolerance"],
            "notes_ar": crop["notes_ar"],
            "notes_en": crop["notes_en"],
        })
    ranked.sort(key=lambda r: r["score"], reverse=True)
    return ranked


def target_crop_conditioning(crop_id, soil, water_ec=None, area_feddans=26.0, et0_mm_day=5.2):
    kb = load_kb()
    crop = next((c for c in kb["crops"] if c["id"] == crop_id), kb["crops"][0])
    ph = float(soil.get("ph", 8.1))
    sand = float(soil.get("sand_pct", 74))
    soc = float(soil.get("soc_g_kg", 3.5))
    lime = float(soil.get("lime_pct", 12))
    ec = float(water_ec if water_ec is not None else soil.get("ec_ds_m", 3.0))
    ranked = rank_crops_for_soil(soil, water_ec=ec)
    current = next((r for r in ranked if r["crop_id"] == crop["id"]), None)

    amendments = []
    tags = ["salinity"]
    if ph >= 7.8 or lime >= 10:
        amendments.append({
            "item_ar": "كبريت زراعي ميكروني 98%",
            "item_en": "Micronized Elemental Sulfur 98%",
            "rate_per_feddan": "150 كجم/فدان",
            "total_for_parcel": f"{round(150 * area_feddans):,} كجم",
            "reason_ar": f"خفض قلوية التربة (pH {ph}) وتحرير الفوسفور والحديد المثبتين بالجير ({lime}%)",
        })
        amendments.append({
            "item_ar": "جبس زراعي نقي",
            "item_en": "Agricultural Gypsum",
            "rate_per_feddan": "1.2 طن/فدان",
            "total_for_parcel": f"{round(1.2 * area_feddans, 1)} طن",
            "reason_ar": "إزاحة الصوديوم وتحسين نفاذية قطاع الجذور وتوفير الكالسيوم",
        })
        tags += ["ph_high", "calcareous"]
    if sand >= 70 or soc < 6.0:
        amendments.append({
            "item_ar": "كومبوست نباتي متحلل + هيوميك أسيد",
            "item_en": "Compost + Soluble Humic Acid",
            "rate_per_feddan": "15 م³ كومبوست + 6 كجم هيوميك",
            "total_for_parcel": f"{round(15 * area_feddans):,} م³ + {round(6 * area_feddans)} كجم",
            "reason_ar": f"رفع الاحتفاظ بالماء والعناصر في التربة الرملية ({sand}% رمل) ومنع غسل الأزوت",
        })
        tags += ["sand", "organic_matter", "humic"]
    if ph >= 7.6:
        amendments.append({
            "item_ar": "حديد مخلّب Fe-EDDHA 6% + زنك EDTA 14%",
            "item_en": "Chelated Fe-EDDHA 6% + Zn-EDTA 14%",
            "rate_per_feddan": "2.0 كجم حديد + 1.2 كجم زنك",
            "total_for_parcel": f"{round(2.0 * area_feddans, 1)} كجم Fe + {round(1.2 * area_feddans, 1)} كجم Zn",
            "reason_ar": "منع اصفرار الأوراق الناتج عن تثبيت الحديد والزنك فوق pH 7.5",
        })
        tags += ["iron", "zinc"]

    npk = crop["npk_kg_feddan"]
    split_mult = 1.15 if sand >= 75 else 1.0
    n_kg = round(npk["N"] * split_mult)
    p_kg = round(npk["P2O5"] * split_mult)
    k_kg = round(npk["K2O"] * split_mult)

    # Commercial fertilizer equivalents per feddan
    commercial = {
        "ammonium_sulfate_20_6_kg": round(n_kg / 0.206),
        "phosphoric_acid_85_l": round(p_kg / 0.52),
        "potassium_sulfate_50_kg": round(k_kg / 0.50),
    }

    # FAO-56 drip irrigation schedule
    kc = crop["water"]["kc_mid"]
    leaching_factor = 1.20 if ec > crop["water"]["opt_ec_ds_m"] else 1.05
    drip_eff = 0.88
    gross_m3_fed_day = round((et0_mm_day * kc * 4.2 * leaching_factor) / drip_eff, 1)

    return {
        "crop_id": crop["id"],
        "name_ar": crop["name_ar"],
        "name_en": crop["name_en"],
        "current_suitability": current,
        "missing_elements": [
            {"element": "N", "target_kg_feddan": n_kg, "deficit_level": "high" if soc < 5 else "moderate"},
            {"element": "P2O5", "target_kg_feddan": p_kg, "deficit_level": "high" if ph >= 7.8 else "moderate"},
            {"element": "K2O", "target_kg_feddan": k_kg, "deficit_level": "moderate"},
            {"element": "Fe / Zn", "target_kg_feddan": round(npk.get("Fe", 1.8) + npk.get("Zn", 1.2), 1), "deficit_level": "high" if ph >= 7.6 else "low"},
        ],
        "amendments": amendments,
        "npk_per_feddan_kg": {"N": n_kg, "P2O5": p_kg, "K2O": k_kg},
        "commercial_equivalents_per_feddan": commercial,
        "irrigation_schedule": {
            "et0_mm_day": et0_mm_day,
            "kc_mid": kc,
            "leaching_fraction_pct": round((leaching_factor - 1) * 100),
            "daily_m3_per_feddan": gross_m3_fed_day,
            "total_parcel_m3_day": round(gross_m3_fed_day * area_feddans, 1),
            "pulses_ar": "ريتان يومياً (نبضات قصيرة فجراً ومساءً) لمنع غسيل العناصر في التربة الرملية" if sand >= 75 else "رية صباحية منتظمة يومياً أو يوماً بعد يوم",
            "pulses_en": "Two short drip pulses daily (dawn & dusk) to curb leaching in sand" if sand >= 75 else "One regular morning irrigation cycle",
        },
        "weekly_schedule": [
            {"week": "الأسبوع 1", "stage_ar": "تأسيس وغسيل أملاح", "action_ar": "دفعة هيوميك + حمض فوسفوريك + تفعيل معامل الغسيل"},
            {"week": "الأسبوع 2", "stage_ar": "دفع خضري أولي", "action_ar": f"{round(commercial['ammonium_sulfate_20_6_kg']/12)} كجم/ف سلفات نشادر + رش عناصر صغرى مخلّبة"},
            {"week": "الأسبوع 3", "stage_ar": "توازن جذري ومقاومة ملوحة", "action_ar": f"{round(commercial['potassium_sulfate_50_kg']/12)} كجم/ف سلفات بوتاسيوم + حديد Fe-EDDHA"},
            {"week": "الأسبوع 4", "stage_ar": "تثبيت وتقييم NDVI", "action_ar": "صيانة النقاطات وتحديث قراءة الستالايت قبل الدورة التالية"},
        ],
        "marketplace_tags": list(set(tags)),
    }


def evaluate_water(params, crop_id="olive"):
    kb = load_kb()
    crop = next((c for c in kb["crops"] if c["id"] == crop_id), kb["crops"][0])
    lab_tested = bool(params.get("lab_tested", False))
    ec = params.get("ec_ds_m")
    ph = params.get("ph")
    sodium = float(params.get("sodium_meq_l", 0) or 0)
    chloride = float(params.get("chloride_meq_l", 0) or 0)
    bicarbonate = float(params.get("bicarbonate_meq_l", 0) or 0)
    boron = float(params.get("boron_ppm", 0) or 0)

    if ec is None:
        ec = float(params.get("estimated_ec_ds_m", 3.4))
    else:
        ec = float(ec)
    if ph is None:
        ph = float(params.get("estimated_ph", 8.1))
    else:
        ph = float(ph)
    tds = round(ec * 640)

    water_class = next((c for c in kb["water"]["classes"] if ec <= c["max_ec"]), kb["water"]["classes"][-1])
    max_ec = crop["water"]["max_ec_ds_m"]
    opt_ec = crop["water"]["opt_ec_ds_m"]

    if ec <= opt_ec:
        compat_score = 95
        compat_ar = "متوافقة ممتازة"
        compat_en = "Excellent Compatibility"
    elif ec <= max_ec:
        compat_score = round(85 - ((ec - opt_ec) / max(0.3, max_ec - opt_ec)) * 30)
        compat_ar = "متوافقة بشروط ومعامل غسيل"
        compat_en = "Compatible with Leaching"
    else:
        compat_score = max(12, round(45 - (ec - max_ec) * 14))
        compat_ar = "غير متوافقة — خطر انخفاض إنتاجية شديد"
        compat_en = "Incompatible — High Yield Loss Risk"

    treatments = []
    tx_map = {t["trigger"]: t for t in kb["water"]["treatments"]}
    if not lab_tested:
        treatments.append(tx_map["unanalyzed_well"])
    if ec > opt_ec:
        treatments.append(tx_map["high_ec_ratio"])
    if ph >= 7.8 or bicarbonate >= 3.0:
        treatments.append(tx_map["high_ph_bicarbonate"])
    if sodium >= 6.0:
        treatments.append(tx_map["high_sodium_sar"])
    if chloride >= 5.0 or boron >= 0.7:
        treatments.append(tx_map["high_chloride_boron"])

    return {
        "crop_id": crop["id"],
        "crop_name_ar": crop["name_ar"],
        "crop_max_ec": max_ec,
        "lab_tested": lab_tested,
        "confidence_badge": "Lab-Calibrated" if lab_tested else "Satellite Estimate",
        "confidence_badge_ar": "معايرة معملية" if lab_tested else "تقدير أولي (غير محلل)",
        "metrics": {"ec_ds_m": ec, "tds_ppm": tds, "ph": ph, "sodium_meq_l": sodium, "chloride_meq_l": chloride, "bicarbonate_meq_l": bicarbonate, "boron_ppm": boron},
        "water_class": water_class,
        "compatibility_score": compat_score,
        "compatibility_ar": compat_ar,
        "compatibility_en": compat_en,
        "leaching_fraction_pct": round(min(40, max(5, (ec / max(0.5, max_ec * 2.0)) * 35))),
        "treatments": treatments,
    }


def weed_control_guide(crop_id=None, symptoms=""):
    kb = load_kb()
    q = (symptoms or "").lower()
    weeds = []
    for w in kb["weeds"]:
        match_crop = (not crop_id) or (crop_id in w["affected_crops"])
        match_text = bool(q) and any(k in (w["name_ar"] + " " + w["name_en"] + " " + w["identification_ar"]).lower() for k in q.split())
        if match_text or match_crop:
            weeds.append(w)
    return weeds or kb["weeds"]
