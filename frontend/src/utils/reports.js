// Import (PDF / Word / TXT / CSV) and Export (PDF / Word .doc / TXT) utilities for Madar (مدار)
import { parseCoordinatesInput } from './coordinates';

export async function parseDocumentFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  let extractedText = '';

  if (['txt', 'csv', 'json', 'md'].includes(ext)) {
    extractedText = await file.text();
  } else {
    // Lightweight printable-text extraction for PDF / DOC / DOCX without heavy browser bundles
    try {
      const buf = await file.arrayBuffer();
      const raw = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buf));
      const cleanMatches = raw.match(/[A-Za-z0-9\u0600-\u06FF.,:%°/\-\s]{6,}/g) || [];
      extractedText = cleanMatches
        .filter((s) => !s.includes('obj') && !s.includes('endstream') && !s.includes('FlateDecode'))
        .slice(0, 60)
        .join(' ')
        .slice(0, 2000)
        .trim();
    } catch {
      extractedText = '';
    }
  }

  // Extract soil / water / coordinate values automatically if present
  const ecMatch = extractedText.match(/\bEC[:\s=]*([0-9]+(?:\.[0-9]+)?)/i);
  const phMatch = extractedText.match(/\bpH[:\s=]*([0-9]+(?:\.[0-9]+)?)/i);
  const tdsMatch = extractedText.match(/\bTDS[:\s=]*([0-9]+(?:\.[0-9]+)?)/i);
  const sandMatch = extractedText.match(/\b(?:sand|رمل)[:\s=]*([0-9]+(?:\.[0-9]+)?)/i);
  const coords = parseCoordinatesInput(extractedText);

  const metrics = {};
  if (ecMatch) metrics.ec_ds_m = Number(ecMatch[1]);
  if (phMatch) metrics.ph = Number(phMatch[1]);
  if (tdsMatch) metrics.tds_ppm = Number(tdsMatch[1]);
  if (sandMatch) metrics.sand_pct = Number(sandMatch[1]);

  return {
    id: `doc-${Date.now()}`,
    file_name: file.name,
    extension: ext || 'file',
    size_kb: Math.max(1, Math.round(file.size / 1024)),
    uploaded_at: new Date().toISOString(),
    extracted_preview: extractedText.slice(0, 420),
    detected_metrics: metrics,
    detected_coords: coords,
    report_type: file.name.toLowerCase().includes('water') || file.name.includes('مياه') || file.name.includes('بئر') ? 'water' : 'soil',
  };
}

export function buildReportText({ farm, telemetry, targetPlan, waterResult, locale = 'ar' }) {
  const ar = locale === 'ar';
  const zones = telemetry?.soil_zones || [];
  const well = farm?.well_info || {};
  const ec = well.ec_ds_m ?? well.estimated_ec_ds_m ?? 3.4;
  const ph = well.ph ?? well.estimated_ph ?? 8.1;
  const lines = ar
    ? [
        '==================================================',
        '  مدار | MADAR — GIS & REMOTE SENSING',
        '  نرصد .. نحلل .. نحمي محاصيلنا',
        '  تقرير ذكاء المزرعة الشامل',
        '==================================================',
        `تاريخ التقرير: ${new Date().toLocaleString('ar-EG')}`,
        `اسم المزرعة: ${farm?.name_ar || farm?.name || '-'}`,
        `المساحة: ${farm?.area_feddans || '-'} فدان`,
        `الإحداثيات: ${Number(farm?.center_lat || 0).toFixed(5)}°N, ${Number(farm?.center_lng || 0).toFixed(5)}°E`,
        `القمر الصناعي: Sentinel-2 L2A (${telemetry?.scene?.scene_date || '-'})`,
        `متوسط NDVI: ${telemetry?.vegetation?.ndvi_mean ?? '-'} | NDMI: ${telemetry?.vegetation?.ndmi_mean ?? '-'} | EVI: ${telemetry?.vegetation?.evi_mean ?? '-'}`,
        `رطوبة التربة (0-7 سم): ${telemetry?.soil_moisture?.sm_0_7_pct ?? '-'}% | (7-28 سم): ${telemetry?.soil_moisture?.sm_7_28_pct ?? '-'}%`,
        `مياه البئر: EC=${ec} dS/m | pH=${ph} | الحالة: ${well.lab_tested ? 'معايرة معملية' : 'تقدير أولي (غير محلل معملياً)'}`,
        '',
        '--- القطاعات المتباينة داخل الأرض ---',
        ...zones.map(
          (z) =>
            `• ${z.label_ar} (${z.area_feddans} فدان): رمل ${z.soil_profile?.sand_pct}% | pH ${z.soil_profile?.ph} | NDVI ${z.health_metrics?.ndvi} | بقاء ${z.health_metrics?.survival_pct}% — ${(z.issues_ar || [])[0] || ''}`,
        ),
        '',
        '--- خطة التسميد والري الموصى بها ---',
        ...(targetPlan
          ? [
              `المحصول المستهدف: ${targetPlan.name_ar}`,
              `NPK/فدان: N=${targetPlan.npk_per_feddan_kg?.N} · P2O5=${targetPlan.npk_per_feddan_kg?.P2O5} · K2O=${targetPlan.npk_per_feddan_kg?.K2O} كجم`,
              `احتياج الري اليومي (FAO-56): ${targetPlan.irrigation_schedule?.daily_m3_per_feddan} م³/فدان/يوم (معامل غسيل ${targetPlan.irrigation_schedule?.leaching_fraction_pct}%)`,
              ...(targetPlan.amendments || []).map((a) => `  - ${a.item_ar}: ${a.rate_per_feddan} (الإجمالي: ${a.total_for_parcel})`),
            ]
          : ['افتح تبويب المحاصيل لتخصيص خطة محصول محدد.']),
        '',
        '--- تقييم مياه البئر ---',
        waterResult ? `درجة التوافق: ${waterResult.compatibility_score}% (${waterResult.compatibility_ar})` : '—',
        '==================================================',
        'NASA Space Apps Global Nominee (2026) | تحقق ميداني: سيناء 26 فدان',
      ]
    : [
        '==================================================',
        '  MADAR | GIS & REMOTE SENSING',
        '  Monitor .. Analyze .. Protect Our Crops',
        '  Farm Intelligence Report',
        '==================================================',
        `Date: ${new Date().toISOString()}`,
        `Farm: ${farm?.name || '-'}`,
        `Area: ${farm?.area_feddans || '-'} feddans`,
        `Coordinates: ${Number(farm?.center_lat || 0).toFixed(5)}°N, ${Number(farm?.center_lng || 0).toFixed(5)}°E`,
        `NDVI: ${telemetry?.vegetation?.ndvi_mean ?? '-'} | NDMI: ${telemetry?.vegetation?.ndmi_mean ?? '-'} | EVI: ${telemetry?.vegetation?.evi_mean ?? '-'}`,
        `Well Water: EC=${ec} dS/m | pH=${ph} | ${well.lab_tested ? 'Lab-Calibrated' : 'Satellite Estimate'}`,
        '',
        '--- Parcel Zones ---',
        ...zones.map(
          (z) => `• ${z.label} (${z.area_feddans} fed): Sand ${z.soil_profile?.sand_pct}%, pH ${z.soil_profile?.ph}, NDVI ${z.health_metrics?.ndvi}, Survival ${z.health_metrics?.survival_pct}%`,
        ),
      ];
  return lines.join('\n');
}

export function downloadTxtReport(args) {
  const txt = buildReportText(args);
  const blob = new Blob([`\uFEFF${txt}`], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `madar-report-${args.farm?.slug || 'farm'}.txt`);
}

export function downloadWordReport(args) {
  const ar = (args.locale || 'ar') === 'ar';
  const dir = ar ? 'rtl' : 'ltr';
  const { farm, telemetry, targetPlan, waterResult } = args;
  const zones = telemetry?.soil_zones || [];
  const well = farm?.well_info || {};
  const html = `<!DOCTYPE html>
<html lang="${ar ? 'ar' : 'en'}" dir="${dir}">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #0f172a; line-height: 1.6; direction: ${dir}; }
  h1 { color: #02457a; border-bottom: 3px solid #22c55e; padding-bottom: 6px; }
  h2 { color: #065f46; margin-top: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: ${ar ? 'right' : 'left'}; font-size: 13px; }
  th { background: #0d223f; color: #ffffff; }
  .badge { background: #dcfce7; color: #166534; padding: 4px 10px; border-radius: 6px; font-weight: bold; }
</style>
</head>
<body>
  <h1>${ar ? 'مدار | MADAR — تقرير ذكاء المزرعة' : 'MADAR — Farm Intelligence Report'}</h1>
  <p><strong>${ar ? 'نرصد .. نحلل .. نحمي محاصيلنا' : 'Monitor .. Analyze .. Protect Our Crops'}</strong> · NASA Space Apps Global Nominee (2026)</p>
  <table>
    <tr><th>${ar ? 'المزرعة' : 'Farm'}</th><td>${ar ? farm?.name_ar : farm?.name}</td></tr>
    <tr><th>${ar ? 'المساحة' : 'Area'}</th><td>${farm?.area_feddans} ${ar ? 'فدان' : 'feddans'}</td></tr>
    <tr><th>${ar ? 'الإحداثيات' : 'Coordinates'}</th><td>${Number(farm?.center_lat || 0).toFixed(5)}°N, ${Number(farm?.center_lng || 0).toFixed(5)}°E</td></tr>
    <tr><th>NDVI / NDMI / EVI</th><td>${telemetry?.vegetation?.ndvi_mean ?? '-'} / ${telemetry?.vegetation?.ndmi_mean ?? '-'} / ${telemetry?.vegetation?.evi_mean ?? '-'}</td></tr>
    <tr><th>${ar ? 'مياه البئر' : 'Well Water'}</th><td>EC: ${well.ec_ds_m ?? well.estimated_ec_ds_m ?? 3.4} dS/m · pH: ${well.ph ?? well.estimated_ph ?? 8.1} (${well.lab_tested ? (ar ? 'معايرة معملية' : 'Lab-Calibrated') : (ar ? 'تقدير أولي' : 'Estimated')})</td></tr>
  </table>
  <h2>${ar ? 'تحليل القطاعات المتباينة' : 'Intra-Parcel Zones'}</h2>
  <table>
    <tr>
      <th>${ar ? 'القطاع' : 'Zone'}</th>
      <th>${ar ? 'المساحة' : 'Area'}</th>
      <th>${ar ? 'رمل %' : 'Sand %'}</th>
      <th>pH</th>
      <th>NDVI</th>
      <th>${ar ? 'البقاء %' : 'Survival %'}</th>
    </tr>
    ${zones
      .map(
        (z) =>
          `<tr><td>${ar ? z.label_ar : z.label}</td><td>${z.area_feddans}</td><td>${z.soil_profile?.sand_pct}%</td><td>${z.soil_profile?.ph}</td><td>${z.health_metrics?.ndvi}</td><td>${z.health_metrics?.survival_pct}%</td></tr>`,
      )
      .join('')}
  </table>
  ${
    targetPlan
      ? `<h2>${ar ? `خطة تعديل التربة والتسميد (${targetPlan.name_ar})` : `Soil Conditioning Plan (${targetPlan.name_en})`}</h2>
         <ul>${(targetPlan.amendments || []).map((a) => `<li><strong>${a.item_ar || a.item_en}</strong>: ${a.rate_per_feddan} — ${a.total_for_parcel}</li>`).join('')}</ul>`
      : ''
  }
  ${
    waterResult
      ? `<p class="badge">${ar ? `توافق مياه البئر: ${waterResult.compatibility_score}% — ${waterResult.compatibility_ar}` : `Water Compatibility: ${waterResult.compatibility_score}%`}</p>`
      : ''
  }
</body>
</html>`;
  const blob = new Blob([`\uFEFF${html}`], { type: 'application/msword;charset=utf-8' });
  triggerDownload(blob, `madar-report-${farm?.slug || 'farm'}.doc`);
}

export function printPdfReport() {
  window.print();
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
