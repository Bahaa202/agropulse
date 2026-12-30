import calendar
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path

from reportlab.graphics.shapes import Circle, Drawing, Line, PolyLine, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

GREEN = colors.HexColor("#15803d")
GREY = colors.HexColor("#64748b")
CLASS_COLORS = {
    "High": "#16a34a",
    "Moderate": "#ca8a04",
    "Marginal": "#ea580c",
    "Unsuitable": "#dc2626",
}
LABELS = {
    "ph": "pH",
    "clay_pct": "clay",
    "sand_pct": "sand",
    "temp_mean_c": "mean temp",
    "temp_max_mean_c": "max temp",
}


def _f(x, d=1):
    return "-" if x is None else f"{x:.{d}f}"


def _season(months):
    if not months:
        return "-"
    if len(months) == 12:
        return "Year-round"
    return f"{calendar.month_abbr[months[0]]}-{calendar.month_abbr[months[-1]]}"


def _ndvi_note(v):
    if v is None:
        return ""
    return "Sparse / bare" if v < 0.2 else "Moderate cover" if v < 0.4 else "Healthy vegetation"


def _ndmi_note(v):
    if v is None:
        return ""
    return "Water stress" if v < 0 else "Moderate moisture" if v < 0.2 else "Good moisture"


def _ph_note(v):
    if v is None:
        return ""
    if v < 6.5:
        return "Acidic"
    if v < 7.5:
        return "Neutral"
    return "Alkaline" if v < 8.5 else "Strongly alkaline"


def _table(rows, widths, header=True):
    t = Table(rows, colWidths=widths)
    style = [
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ROWBACKGROUNDS", (0, 1 if header else 0), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]
    if header:
        style += [
            ("BACKGROUND", (0, 0), (-1, 0), GREEN),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ]
    t.setStyle(TableStyle(style))
    return t


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(GREY)
    canvas.drawString(18 * mm, 10 * mm, "AgroPulse AI - Site Assessment Report (preliminary)")
    canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def _trend_drawing(trend, width):
    pts, gaps = trend["points"], trend.get("gaps", [])
    months = sorted([p["month"] for p in pts] + [g["month"] for g in gaps])
    H, L, R, T, B = 150, 30, 8, 8, 22
    y0, y1 = -0.3, 0.9
    d = Drawing(width, H)

    def px(m):
        frac = months.index(m) / (len(months) - 1) if len(months) > 1 else 0.5
        return L + frac * (width - L - R)

    def py(v):
        return B + (v - y0) / (y1 - y0) * (H - T - B)

    for g in (0, 0.3, 0.6, 0.9):
        c = colors.HexColor("#94a3b8" if g == 0 else "#e2e8f0")
        d.add(Line(L, py(g), width - R, py(g), strokeColor=c, strokeWidth=0.5))
        d.add(String(L - 4, py(g) - 3, str(g), fontSize=7, textAnchor="end", fillColor=GREY))
    step = max(1, -(-len(months) // 6))
    for i, m in enumerate(months):
        if i % step == 0:
            d.add(String(px(m), 6, m[2:], fontSize=7, textAnchor="middle", fillColor=GREY))
    for key, color in (("ndvi", "#16a34a"), ("ndmi", "#0284c7")):
        col = colors.HexColor(color)
        flat = []
        for p in pts:
            flat += [px(p["month"]), py(p[key])]
        if len(flat) >= 4:
            d.add(PolyLine(flat, strokeColor=col, strokeWidth=1.5))
        for p in pts:
            d.add(Circle(px(p["month"]), py(p[key]), 2, fillColor=col, strokeColor=None))
    for g in gaps:
        d.add(Circle(px(g["month"]), B, 2.5, fillColor=GREY, strokeColor=None))
    return d


def build_report(plot_name, area_ha, analysis_id, params, report, image_path, trend=None):
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
        topMargin=16 * mm, bottomMargin=16 * mm,
        title=f"AgroPulse AI - {plot_name}", author="AgroPulse AI",
    )
    ss = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=ss["Title"], textColor=GREEN, fontSize=20, alignment=0, spaceAfter=2)
    h2 = ParagraphStyle("h2", parent=ss["Heading2"], textColor=GREEN, fontSize=12, spaceBefore=10, spaceAfter=4)
    body = ParagraphStyle("body", parent=ss["BodyText"], fontSize=9, leading=12)
    small = ParagraphStyle("small", parent=body, fontSize=8, textColor=GREY)
    cell = ParagraphStyle("cell", parent=body, fontSize=9, leading=11)
    W = A4[0] - 36 * mm

    ndvi, ndmi, clim = report["ndvi"], report["ndmi"], report["climate"]
    soil, crops = report.get("soil"), report.get("crops") or []

    s = [
        Paragraph("Site Assessment Report", h1),
        Paragraph("AgroPulse AI - satellite-based land and crop suitability screening", small),
        Spacer(1, 6),
        _table([
            ["Plot", plot_name],
            ["Area", f"{_f(area_ha, 2)} ha"],
            ["Analysis period", f"{params.get('start')} to {params.get('end')}"],
            ["Satellite scene", f"Sentinel-2 L2A, {report['date']} (cloud {_f(report.get('cloud_cover'))}%)"],
            ["Report ID / generated", f"#{analysis_id} / {datetime.now(timezone.utc):%Y-%m-%d} UTC"],
        ], [40 * mm, W - 40 * mm], header=False),

        Paragraph("1. Vegetation and moisture", h2),
        _table([
            ["Indicator", "Value", "Reading"],
            ["NDVI (mean)", _f(ndvi["mean"], 2), _ndvi_note(ndvi["mean"])],
            ["Area with NDVI < 0.3", f"{_f(ndvi['pct_below_threshold'])}%", "Sparse vegetation share"],
            ["NDMI (mean)", _f(ndmi["mean"], 2), _ndmi_note(ndmi["mean"])],
            ["Area with NDMI < 0", f"{_f(ndmi['pct_below_threshold'])}%", "Water-stressed share"],
        ], [60 * mm, 35 * mm, W - 95 * mm]),
        Spacer(1, 6),
    ]

    if Path(image_path).exists():
        iw, ih = ImageReader(str(image_path)).getSize()
        s.append(Image(str(image_path), width=W, height=W * ih / iw))

    s += [
        Paragraph(f"2. Climate ({clim.get('days', '-')} days of the analysis period)", h2),
        _table([
            ["Indicator", "Value"],
            ["Temperature mean / max / min", f"{_f(clim['temp_mean_c'])} / {_f(clim['temp_max_c'])} / {_f(clim['temp_min_c'])} C"],
            ["Rainfall (total)", f"{_f(clim['rain_total_mm'])} mm"],
            ["Relative humidity (mean)", f"{_f(clim['humidity_mean_pct'], 0)}%"],
            ["Solar radiation (mean)", f"{_f(clim['solar_mean_kwh_m2_day'], 1)} kWh/m2/day"],
        ], [80 * mm, W - 80 * mm]),
        Paragraph("3. Soil (0-30 cm)", h2),
    ]

    if soil:
        s.append(_table([
            ["Property", "Value"],
            ["pH", f"{_f(soil['ph'])}  ({_ph_note(soil['ph'])})"],
            ["Clay / sand / silt", f"{_f(soil['clay_pct'], 0)} / {_f(soil['sand_pct'], 0)} / {_f(soil.get('silt_pct'), 0)} %"],
            ["Organic carbon", f"{_f(soil.get('soc_g_kg'))} g/kg"],
            ["Nitrogen", f"{_f(soil.get('nitrogen_g_kg'), 2)} g/kg"],
            ["Cation exchange capacity", f"{_f(soil.get('cec_cmol_kg'))} cmol/kg"],
        ], [80 * mm, W - 80 * mm]))
    else:
        s.append(Paragraph("Soil data was unavailable for this location, so crop ranking was skipped.", body))

    if crops:
        rows = [["Crop", "Score", "Suitability", "Season", "Main limiting factor"]]
        for c in crops:
            lim = c.get("limiting_factor")
            lim_txt = f"{LABELS.get(lim, lim)} ({_f(c.get('limiting_value'))})" if lim else "None"
            color = CLASS_COLORS.get(c["class"], "#000000")
            rows.append([
                Paragraph(c["crop"].title(), cell),
                _f(c["score"], 0),
                Paragraph(f'<font color="{color}"><b>{c["class"]}</b></font>', cell),
                _season(c.get("season")),
                Paragraph(lim_txt, cell),
            ])
        s += [
            Paragraph("4. Crop suitability", h2),
            _table(rows, [38 * mm, 18 * mm, 30 * mm, 28 * mm, W - 114 * mm]),
            Paragraph("Temperatures are evaluated over each crop's growing season using 2015-2024 monthly climatology.", small),
        ]

    if trend and trend.get("points"):
        sm = trend["summary"]
        total = sm["months_with_data"] + len(trend.get("gaps", []))
        stress = ", ".join(sm["ndmi_stress_months"]) or "none"
        s += [
            Paragraph("5. Vegetation and moisture trend", h2),
            _trend_drawing(trend, W),
            Paragraph(
                '<font color="#16a34a"><b>NDVI</b></font> (vegetation) and '
                '<font color="#0284c7"><b>NDMI</b></font> (moisture): best cloud-free scene per month. '
                'Grey dots mark months without a usable scene.',
                small,
            ),
            Spacer(1, 4),
            _table([
                ["Months with data", f"{sm['months_with_data']} of {total}"],
                ["NDVI mean", _f(sm["ndvi_mean"], 2)],
                ["NDVI peak / low", f"{sm['ndvi_peak']['month']} ({_f(sm['ndvi_peak']['value'], 2)}) / "
                                    f"{sm['ndvi_low']['month']} ({_f(sm['ndvi_low']['value'], 2)})"],
                ["Months with water stress (NDMI < 0)", stress],
            ], [60 * mm, W - 60 * mm], header=False),
        ]

    fert_labels = {"soc_g_kg": "Organic carbon", "nitrogen_g_kg": "Nitrogen", "cec_cmol_kg": "CEC"}
    notes = [Paragraph(f"<b>Note:</b> {w}", body) for w in report.get("soil_warnings") or []]
    for x in report.get("soil_fertility") or []:
        label = fert_labels.get(x["property"], x["property"])
        notes.append(Paragraph(f"<b>{label} is {x['level']}</b> ({_f(x['value'], 2)}). {x['actions'][0]}.", body))
    rows = [["Crop", "Issue", "Suggested action"]]
    for c in crops:
        if c["class"] not in ("High", "Moderate"):
            continue
        for t in (report.get("treatments") or {}).get(c["crop"], []):
            if t["severity"] == "mild" or not t["actions"]:
                continue
            issue = f"{LABELS.get(t['factor'], t['factor'])} {t['direction']} ({t['severity']})"
            rows.append([Paragraph(c["crop"].title(), cell), Paragraph(issue, cell), Paragraph(t["actions"][0], cell)])
    if notes or len(rows) > 1:
        s.append(Paragraph("6. Soil management notes", h2))
        s += notes
        if len(rows) > 1:
            s += [
                Spacer(1, 4),
                _table(rows, [28 * mm, 40 * mm, W - 68 * mm]),
                Paragraph("Actions are qualitative. Application rates must come from a laboratory soil test.", small),
            ]

    s += [
        Paragraph("Data sources and limitations", h2),
        Paragraph(
            "Sources: Sentinel-2 L2A surface reflectance (Copernicus, via Microsoft Planetary Computer), "
            "NASA POWER daily meteorology, ISRIC SoilGrids 250 m. This is a preliminary desk-based screening. "
            "Crop thresholds are starter values pending agronomist calibration and have not been validated against "
            "field data. Soil salinity, irrigation water quality and availability, slope and drainage are not yet "
            "included. Field verification is recommended before any investment decision.",
            body,
        ),
    ]

    doc.build(s, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()
