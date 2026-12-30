import json
from pathlib import Path

from crops import CROPS, trap

_RULES = json.loads((Path(__file__).parent / "treatments.json").read_text())

SEVERITY = [(0.25, "severe"), (0.75, "moderate"), (0.999, "mild")]
ORDER = {"severe": 0, "moderate": 1, "mild": 2}


def _severity(score):
    for limit, name in SEVERITY:
        if score < limit:
            return name
    return None


def _base(factor):
    return "temp" if factor.startswith("temp") else factor


def crop_treatments(crop, inputs):
    """Where the plot falls outside the crop's optimal range, return what to do about it."""
    out, seen = [], set()
    for factor, (a, b, c, d) in CROPS[crop]["factors"].items():
        v = inputs.get(factor)
        s = trap(v, a, b, c, d)
        if s is None:
            continue
        sev = _severity(s)
        if sev is None:
            continue
        direction = "low" if v < b else "high"
        key = f"{_base(factor)}_{direction}"
        if key.startswith("temp") and CROPS[crop].get("perennial"):
            key += "_perennial"
        if key in seen:
            continue
        seen.add(key)
        out.append({
            "factor": factor,
            "direction": direction,
            "severity": sev,
            "value": v,
            "optimal": [b, c],
            "actions": _RULES["factors"].get(key, []),
        })
    out.sort(key=lambda t: ORDER[t["severity"]])
    return out


def fertility_flags(soil):
    out = []
    for key, rule in _RULES["fertility"].items():
        v = soil.get(key)
        if v is None:
            continue
        if v < rule["very_low"]:
            level = "very low"
        elif v < rule["low"]:
            level = "low"
        else:
            continue
        out.append({"property": key, "level": level, "value": v, "actions": rule["actions"]})
    return out


def soil_warnings(soil):
    w = []
    if soil.get("ph", 0) >= 7.8:
        w.append(
            "Alkaline soils in arid regions are often saline or sodic. Measure electrical "
            "conductivity (EC) and sodicity (ESP or SAR) before choosing treatments, because "
            "SoilGrids has no salinity data."
        )
    return w
