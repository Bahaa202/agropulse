import { useMemo } from 'react';
import { formatCoords, toDms } from '../utils/coordinates';
import { CROPS, WEEDS, localEvaluateWater, localRankCrops, localTargetCrop, PRODUCTS } from '../data/localEngine';

export default function PrintReportSheet({ locale, farm, telemetry, weather, documents = [], labReports = [] }) {
  const ar = locale === 'ar';
  const ec = Number(farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);
  const ph = Number(farm?.well_info?.ph ?? farm?.well_info?.estimated_ph ?? 8.1);
  const area = Number(farm?.area_feddans || 26);
  const cropId = farm?.target_crop || 'olive';

  const ranked = useMemo(() => localRankCrops(ec).slice(0, 5), [ec]);
  const plan = useMemo(() => localTargetCrop(cropId, area, ec), [cropId, area, ec]);
  const water = useMemo(() => localEvaluateWater(farm?.well_info || { ec_ds_m: ec, ph }, cropId), [farm?.well_info, ec, ph, cropId]);
  const zones = telemetry?.soil_zones || [];
  const bundleTotal = useMemo(
    () => PRODUCTS.filter((p) => ['p1', 'p2', 'p3', 'p6', 'p7', 'p8'].includes(p.id)).reduce((s, p) => s + p.partner_price_egp, 0),
    [],
  );
  const marketTotal = useMemo(
    () => PRODUCTS.filter((p) => ['p1', 'p2', 'p3', 'p6', 'p7', 'p8'].includes(p.id)).reduce((s, p) => s + p.market_price_egp, 0),
    [],
  );

  const exactLat = Number(farm?.center_lat || 30.801488);
  const exactLng = Number(farm?.center_lng || 32.511731);
  const targetCropObj = CROPS.find((c) => c.id === cropId) || CROPS[0];

  if (!farm) return null;

  return (
    <section className="hidden print-only p-6 space-y-5 text-slate-900 bg-white" dir={ar ? 'rtl' : 'ltr'}>
      {/* 1. Official Branded Cover Header */}
      <div className="border-b-4 border-emerald-700 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img src={`${import.meta.env.BASE_URL}madar-logo.png`} alt="مدار | MADAR" className="w-16 h-14 object-contain" />
          <div>
            <h1 className="text-2xl font-black text-sky-950">مدار | MADAR — {ar ? 'التقرير الهندسي والزراعي الشامل المجمّع' : 'Executive Merged Farm Intelligence Report'}</h1>
            <p className="text-xs text-slate-600">GIS &amp; Remote Sensing · نرصد .. نحلل .. نحمي محاصيلنا · NASA Space Apps Global Nominee 2026</p>
          </div>
        </div>
        <div className="text-end text-[11px] text-slate-600">
          <div><b>{ar ? 'تاريخ الإصدار:' : 'Issued:'}</b> {new Date().toLocaleDateString(ar ? 'ar-EG' : 'en-GB')}</div>
          <div><b>{ar ? 'درجة الثقة:' : 'Confidence:'}</b> {farm?.well_info?.lab_tested || labReports.length > 0 ? (ar ? 'معايرة معملية' : 'Lab-Calibrated') : (ar ? 'تقدير ستالايت' : 'Satellite Estimate')}</div>
        </div>
      </div>

      {/* 2. Parcel Identity & Exact WGS-84 Coordinates */}
      <div className="print-card rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div><div className="text-slate-500">{ar ? 'اسم المزرعة / القطعة' : 'Parcel'}</div><b className="text-sm">{ar ? farm.name_ar : farm.name}</b></div>
        <div><div className="text-slate-500">{ar ? 'المساحة الإجمالية' : 'Area'}</div><b className="text-sm">{area} {ar ? 'فدان' : 'feddans'}</b></div>
        <div><div className="text-slate-500">{ar ? 'الإحداثيات (WGS-84)' : 'WGS-84'}</div><b dir="ltr" className="font-mono text-[11px]">{formatCoords(exactLat, exactLng, 6)}</b></div>
        <div><div className="text-slate-500">DMS</div><b dir="ltr" className="font-mono text-[10px]">{toDms(exactLat, exactLng)}</b></div>
      </div>

      {/* 3. Satellite & Soil Heterogeneity Zones Table */}
      <div className="print-card rounded-xl p-4 space-y-2">
        <h2 className="font-bold text-base text-sky-900 border-b border-slate-200 pb-1">
          {ar ? '1. تحليل التباين المكاني وقطاعات التربة والأقمار الصناعية' : '1. Soil & Satellite Zone Heterogeneity'}
        </h2>
        <div className="text-[11px] text-slate-600">
          Sentinel-2 L2A ({telemetry?.scene?.scene_date || '2026-12-22'}) · NDVI Mean: <b>{telemetry?.vegetation?.ndvi_mean ?? '-'}</b> · NDMI: <b>{telemetry?.vegetation?.ndmi_mean ?? '-'}</b> · Soil Moisture (0–7cm): <b>{telemetry?.soil_moisture?.sm_0_7_pct ?? '-'}%</b>
        </div>
        <table className="w-full text-[11px] border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-800">
              <th className="border border-slate-300 p-1.5 text-start">{ar ? 'القطاع' : 'Zone'}</th>
              <th className="border border-slate-300 p-1.5">{ar ? 'المساحة' : 'Fed'}</th>
              <th className="border border-slate-300 p-1.5">{ar ? 'القوام' : 'Texture'}</th>
              <th className="border border-slate-300 p-1.5">Sand/Clay/Lime</th>
              <th className="border border-slate-300 p-1.5">pH / EC</th>
              <th className="border border-slate-300 p-1.5">NDVI / NDMI</th>
              <th className="border border-slate-300 p-1.5">{ar ? 'البقاء %' : 'Survival'}</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.code}>
                <td className="border border-slate-300 p-1.5 font-semibold">{ar ? z.label_ar : z.label}</td>
                <td className="border border-slate-300 p-1.5 text-center">{z.area_feddans}</td>
                <td className="border border-slate-300 p-1.5 text-center">{ar ? z.soil_profile?.texture_ar : z.soil_profile?.texture_en}</td>
                <td className="border border-slate-300 p-1.5 text-center" dir="ltr">{z.soil_profile?.sand_pct}% / {z.soil_profile?.clay_pct}% / {z.soil_profile?.lime_pct}%</td>
                <td className="border border-slate-300 p-1.5 text-center" dir="ltr">{z.soil_profile?.ph} / {z.soil_profile?.ec_ds_m} dS/m</td>
                <td className="border border-slate-300 p-1.5 text-center" dir="ltr">{z.health_metrics?.ndvi} / {z.health_metrics?.ndmi}</td>
                <td className="border border-slate-300 p-1.5 text-center font-bold">{z.health_metrics?.survival_pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 4. Live Weather & Extreme Climate Alerts */}
      <div className="print-card rounded-xl p-4 space-y-2">
        <h2 className="font-bold text-base text-sky-900 border-b border-slate-200 pb-1">
          {ar ? '2. الطقس المباشر والتنبؤ بالمخاطر المناخية (14 يوماً)' : '2. Live Weather & 14-Day Climate Hazards'}
        </h2>
        {weather ? (
          <>
            <div className="grid grid-cols-5 gap-2 text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-200 text-center">
              <div><span className="text-slate-500 block">{ar ? 'الحرارة' : 'Temp'}</span><b>{weather.current.temp_c}°C</b></div>
              <div><span className="text-slate-500 block">{ar ? 'الرطوبة' : 'Humidity'}</span><b>{weather.current.humidity_pct}%</b></div>
              <div><span className="text-slate-500 block">{ar ? 'الرياح' : 'Wind'}</span><b>{weather.current.wind_kmh} km/h</b></div>
              <div><span className="text-slate-500 block">{ar ? 'الهبّات' : 'Gusts'}</span><b>{weather.current.wind_gusts_kmh} km/h</b></div>
              <div><span className="text-slate-500 block">{ar ? 'الضغط' : 'Pressure'}</span><b>{weather.current.pressure_hpa} hPa</b></div>
            </div>
            <div className="text-[11px]">
              <b>{ar ? 'المصدر:' : 'Source:'}</b> {weather.live ? 'Open-Meteo Live API' : (ar ? 'تقدير موسمي مخزّن' : 'Seasonal Cache')}
            </div>
            {weather.alerts?.length > 0 && (
              <ul className="list-disc list-inside text-[11px] space-y-0.5 text-rose-800">
                {weather.alerts.map((al) => (
                  <li key={al.id}><b>{al.title_ar}:</b> {al.detail_ar} — <i>{al.action_ar}</i></li>
                ))}
              </ul>
            )}
            <table className="w-full text-[10px] border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 p-1">{ar ? 'التاريخ' : 'Date'}</th>
                  <th className="border border-slate-300 p-1">{ar ? 'عظمى/صغرى' : 'Max/Min'}</th>
                  <th className="border border-slate-300 p-1">{ar ? 'أمطار مم' : 'Rain mm'}</th>
                  <th className="border border-slate-300 p-1">{ar ? 'رياح/هبّات' : 'Wind/Gust'}</th>
                  <th className="border border-slate-300 p-1">{ar ? 'رطوبة %' : 'RH%'}</th>
                  <th className="border border-slate-300 p-1">{ar ? 'الرش' : 'Spray'}</th>
                </tr>
              </thead>
              <tbody>
                {weather.daily.slice(0, 7).map((d) => (
                  <tr key={d.date}>
                    <td className="border border-slate-300 p-1 text-center">{d.date}</td>
                    <td className="border border-slate-300 p-1 text-center" dir="ltr">{d.temp_max_c}° / {d.temp_min_c}°</td>
                    <td className="border border-slate-300 p-1 text-center">{d.rain_mm}</td>
                    <td className="border border-slate-300 p-1 text-center" dir="ltr">{d.wind_kmh} / {d.gusts_kmh}</td>
                    <td className="border border-slate-300 p-1 text-center" dir="ltr">{d.humidity_min_pct}–{d.humidity_max_pct}%</td>
                    <td className="border border-slate-300 p-1 text-center">{d.spray_safe ? (ar ? 'آمن' : 'Safe') : (ar ? 'تجنب' : 'Avoid')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="text-[11px] text-slate-500">{ar ? 'بيانات الطقس قيد التحديث.' : 'Weather data loading.'}</p>
        )}
      </div>

      {/* 5. Crops, Conditioning & NPK */}
      <div className="print-card rounded-xl p-4 space-y-2">
        <h2 className="font-bold text-base text-sky-900 border-b border-slate-200 pb-1">
          {ar ? `3. ترشيح المحاصيل وخطة تأهيل «${targetCropObj.name_ar}»` : `3. Crop Ranking & Conditioning (${targetCropObj.name_en})`}
        </h2>
        <div className="text-[11px]">
          <b>{ar ? 'أعلى 5 محاصيل ملاءمة:' : 'Top 5 Crops:'}</b>{' '}
          {ranked.map((c) => `${ar ? c.name_ar : c.name_en} (${c.score}%)`).join(' · ')}
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px] bg-emerald-50 p-2 rounded-lg border border-emerald-200 text-center">
          <div><span className="block text-slate-600">N (كجم/ف)</span><b>{plan.npk_per_feddan_kg.N}</b></div>
          <div><span className="block text-slate-600">P₂O₅ (كجم/ف)</span><b>{plan.npk_per_feddan_kg.P2O5}</b></div>
          <div><span className="block text-slate-600">K₂O (كجم/ف)</span><b>{plan.npk_per_feddan_kg.K2O}</b></div>
        </div>
        <ul className="list-disc list-inside text-[11px] space-y-0.5">
          {plan.amendments.map((a, i) => (
            <li key={i}><b>{a.item_ar}:</b> {a.rate_per_feddan} ({ar ? 'الإجمالي:' : 'Total:'} {a.total_for_parcel}) — {a.reason_ar}</li>
          ))}
        </ul>
        <div className="text-[11px]">
          <b>{ar ? 'الري ومعامل الغسيل:' : 'Irrigation & Leaching:'}</b> {plan.irrigation_schedule.daily_m3_per_feddan} m³/fed/day · {ar ? 'إجمالي المزرعة:' : 'Total:'} {plan.irrigation_schedule.total_parcel_m3_day} m³/day · LF: {plan.irrigation_schedule.leaching_fraction_pct}%
        </div>
      </div>

      {/* 6. Groundwater Compatibility & Invasive Weeds */}
      <div className="print-card rounded-xl p-4 space-y-2">
        <h2 className="font-bold text-base text-sky-900 border-b border-slate-200 pb-1">
          {ar ? '4. توافق مياه البئر ومكافحة الحشائش الصحراوية' : '4. Groundwater Compatibility & Desert Weeds'}
        </h2>
        <div className="text-[11px]">
          EC: <b>{water.metrics.ec_ds_m} dS/m</b> (~{water.metrics.tds_ppm} ppm) · pH: <b>{water.metrics.ph}</b> · {ar ? 'التوافق:' : 'Compatibility:'} <b>{water.compatibility_score}% ({water.compatibility_ar})</b>
        </div>
        {water.treatments.map((t, i) => (
          <div key={i} className="text-[11px]">
            <b>• {t.title_ar}:</b> {t.actions_ar.join(' — ')}
          </div>
        ))}
        <div className="text-[11px] pt-1 border-t border-slate-200">
          <b>{ar ? 'الحشائش الرئيسية المرصودة بالاستصلاح:' : 'Priority Desert Weeds:'}</b> {WEEDS.slice(0, 4).map((w) => `${w.name_ar} (${w.mech_ar})`).join(' · ')}
        </div>
      </div>

      {/* 7. Uploaded Documents & Extracted Metrics + Discounted Bundle */}
      <div className="print-card rounded-xl p-4 space-y-2">
        <h2 className="font-bold text-base text-sky-900 border-b border-slate-200 pb-1">
          {ar ? '5. الملفات المرفوعة وتكلفة الباقة التقديرية (سوق مدار)' : '5. Uploaded Files & Estimated Discounted Input Bundle'}
        </h2>
        {documents.length > 0 ? (
          <ul className="list-disc list-inside text-[11px] space-y-0.5">
            {documents.map((d) => (
              <li key={d.id}>
                <b dir="ltr">{d.file_name}</b>
                {d.detected_metrics && Object.keys(d.detected_metrics).length > 0
                  ? ` — ${Object.entries(d.detected_metrics).map(([k, v]) => `${k}=${v}`).join(', ')}`
                  : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-slate-500">{ar ? 'لا توجد ملفات إضافية مرفوعة.' : 'No extra files uploaded.'}</p>
        )}
        <div className="text-[11px] pt-1 border-t border-slate-200">
          <b>{ar ? 'باقة المعالجة المخفّضة (6 مدخلات أساسية / وحدة قياس):' : 'Discounted Starter Bundle:'}</b>{' '}
          {bundleTotal.toLocaleString()} EGP {ar ? 'بدلاً من' : 'vs'} {marketTotal.toLocaleString()} EGP ({ar ? 'توفير' : 'Save'} {Math.round((1 - bundleTotal / marketTotal) * 100)}%)
        </div>
      </div>
    </section>
  );
}

// Generate a standalone downloadable HTML report (works cleanly on mobile WebViews too!)
export function downloadMergedHtmlReport({ locale, farm, telemetry, weather, documents = [] }) {
  const ar = locale === 'ar';
  const ec = Number(farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);
  const ph = Number(farm?.well_info?.ph ?? farm?.well_info?.estimated_ph ?? 8.1);
  const area = Number(farm?.area_feddans || 26);
  const cropId = farm?.target_crop || 'olive';
  const ranked = localRankCrops(ec).slice(0, 5);
  const plan = localTargetCrop(cropId, area, ec);
  const water = localEvaluateWater(farm?.well_info || { ec_ds_m: ec, ph }, cropId);
  const zones = telemetry?.soil_zones || [];
  const alertsHtml = (weather?.alerts || []).map((a) => `<li><b>${a.title_ar}</b>: ${a.detail_ar} — ${a.action_ar}</li>`).join('');
  const zonesHtml = zones.map((z) => `<tr><td>${z.label_ar}</td><td>${z.area_feddans}</td><td>${z.soil_profile?.texture_ar}</td><td dir="ltr">${z.soil_profile?.sand_pct}% / ${z.soil_profile?.clay_pct}% / ${z.soil_profile?.lime_pct}%</td><td dir="ltr">${z.soil_profile?.ph} / ${z.soil_profile?.ec_ds_m} dS/m</td><td dir="ltr">${z.health_metrics?.ndvi} / ${z.health_metrics?.ndmi}</td><td>${z.health_metrics?.survival_pct}%</td></tr>`).join('');
  const docsHtml = documents.map((d) => `<li><b>${d.file_name}</b>: ${d.detected_metrics ? Object.entries(d.detected_metrics).map(([k, v]) => `${k}=${v}`).join(', ') : ''}</li>`).join('');

  const html = `<!doctype html>
<html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="UTF-8"><title>مدار | MADAR — ${farm?.name_ar || farm?.name}</title>
<style>body{font-family:Segoe UI,Tahoma,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#0f172a;line-height:1.6}
h1{color:#0c4a6e;border-bottom:3px solid #16a34a;padding-bottom:8px}h2{color:#0369a1;margin-top:22px;border-bottom:1px solid #cbd5e1;padding-bottom:4px}
table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}th,td{border:1px solid #cbd5e1;padding:6px;text-align:center}th{background:#f1f5f9}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.kpi{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px;text-align:center}
@media print{.noprint{display:none}}</style></head><body>
<div class="noprint" style="background:#0f172a;color:#fff;padding:10px 14px;border-radius:8px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center">
<span>تقرير مدار المجمّع جاهز — اضغط الزر للحفظ كـ PDF</span>
<button onclick="window.print()" style="background:#22c55e;border:0;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer">حفظ كـ PDF / طباعة</button></div>
<h1>مدار | MADAR — التقرير الهندسي والزراعي الشامل</h1>
<p><b>المزرعة:</b> ${farm?.name_ar || farm?.name} · <b>المساحة:</b> ${area} فدان · <b>الإحداثيات (WGS-84):</b> <span dir="ltr">${formatCoords(farm?.center_lat, farm?.center_lng, 6)} (${toDms(farm?.center_lat, farm?.center_lng)})</span> · <b>تاريخ التقرير:</b> ${new Date().toLocaleDateString('ar-EG')}</p>
<h2>1. قطاعات التربة والأقمار الصناعية (Sentinel-2 L2A)</h2>
<table><thead><tr><th>القطاع</th><th>فدان</th><th>القوام</th><th>Sand/Clay/Lime</th><th>pH/EC</th><th>NDVI/NDMI</th><th>البقاء %</th></tr></thead><tbody>${zonesHtml}</tbody></table>
<h2>2. الطقس المباشر والتنبؤ بالمخاطر (${weather?.live ? 'Open-Meteo Live' : 'موسمي مخزّن'})</h2>
${weather ? `<div class="grid"><div class="kpi">الحرارة<br><b>${weather.current.temp_c}°C</b></div><div class="kpi">الرطوبة<br><b>${weather.current.humidity_pct}%</b></div><div class="kpi">الرياح / الهبات<br><b>${weather.current.wind_kmh} / ${weather.current.wind_gusts_kmh} km/h</b></div><div class="kpi">الضغط<br><b>${weather.current.pressure_hpa} hPa</b></div></div><ul>${alertsHtml || '<li>لا توجد إنذارات جوية حرجة خلال الأيام السبعة القادمة.</li>'}</ul>` : ''}
<h2>3. ترشيح المحاصيل والتسميد (${plan.name_ar})</h2>
<p><b>الأعلى ملاءمة:</b> ${ranked.map((c) => `${c.name_ar} (${c.score}%)`).join(' · ')}</p>
<p><b>NPK (كجم/فدان):</b> N=${plan.npk_per_feddan_kg.N} · P₂O₅=${plan.npk_per_feddan_kg.P2O5} · K₂O=${plan.npk_per_feddan_kg.K2O} · معامل الغسيل: ${plan.irrigation_schedule.leaching_fraction_pct}%</p>
<ul>${plan.amendments.map((a) => `<li><b>${a.item_ar}:</b> ${a.rate_per_feddan} (إجمالي ${a.total_for_parcel}) — ${a.reason_ar}</li>`).join('')}</ul>
<h2>4. توافق مياه البئر</h2>
<p>EC=${water.metrics.ec_ds_m} dS/m · pH=${water.metrics.ph} · التوافق: ${water.compatibility_score}% (${water.compatibility_ar})</p>
<h2>5. الملفات المرفوعة</h2><ul>${docsHtml || '<li>لا توجد ملفات إضافية مرفوعة.</li>'}</ul>
</body></html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `madar-merged-report-${farm?.slug || 'farm'}.html`;
  a.click();
}
