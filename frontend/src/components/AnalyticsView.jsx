import { BarChart3, Droplets, Sprout, Sun, AlertTriangle, CloudRain } from 'lucide-react';
import TrendChart from './TrendChart';

export default function AnalyticsView({ locale, farm, telemetry }) {
  const ar = locale === 'ar';
  const zones = telemetry?.soil_zones || [];
  const veg = telemetry?.vegetation || {};
  const moist = telemetry?.soil_moisture || {};
  const risks = telemetry?.climate_risk?.risks || [];
  const forecast = telemetry?.climate_risk?.forecast_14d || [];

  return (
    <div className="space-y-4">
      <div className="madar-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <BarChart3 size={20} className="text-madar-glow" />
            {ar ? 'تحليل الأرض والتربة والأقمار الصناعية' : 'Soil & Satellite Analytics'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {ar ? `${farm?.name_ar} · ${farm?.area_feddans} فدان · مشهد ${telemetry?.scene?.scene_date || '-'}` : `${farm?.name} · ${farm?.area_feddans} feddans`}
          </p>
        </div>
        <span className="text-[11px] bg-sky-500/15 border border-sky-500/30 text-sky-200 px-3 py-1 rounded-full">
          {ar ? telemetry?.fallback_notice_ar || 'بيانات مباشرة' : telemetry?.fallback_notice_en || 'Live Telemetry'}
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
        {[
          { label: 'NDVI', value: veg.ndvi_mean ?? '-', color: 'text-emerald-400' },
          { label: 'EVI', value: veg.evi_mean ?? '-', color: 'text-green-400' },
          { label: 'SAVI', value: veg.savi_mean ?? '-', color: 'text-lime-300' },
          { label: 'NDMI', value: veg.ndmi_mean ?? '-', color: 'text-sky-400' },
          { label: ar ? 'رطوبة 0–7 سم' : 'SM 0–7cm', value: `${moist.sm_0_7_pct ?? '-'}%`, color: 'text-cyan-300' },
          { label: ar ? 'رطوبة 7–28 سم' : 'SM 7–28cm', value: `${moist.sm_7_28_pct ?? '-'}%`, color: 'text-blue-300' },
        ].map((k) => (
          <div key={k.label} className="madar-panel rounded-2xl p-3">
            <div className="text-[11px] text-slate-400">{k.label}</div>
            <div className={`text-xl font-black mt-1 ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 space-y-4">
          <TrendChart points={veg.timeseries_12m || []} locale={locale} />

          {/* Soil Heterogeneity Table */}
          <div className="madar-panel rounded-2xl p-4 overflow-x-auto">
            <div className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Sprout size={16} className="text-madar-glow" />
              {ar ? 'جدول تباين التربة داخل القطعة (القطاعات)' : 'Intra-Parcel Soil Composition'}
            </div>
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-madar-border">
                  <th className="py-2 text-start">{ar ? 'القطاع' : 'Zone'}</th>
                  <th className="text-start">{ar ? 'فدان' : 'Fed'}</th>
                  <th className="text-start">{ar ? 'رمل/طمى/طين' : 'Sand/Silt/Clay'}</th>
                  <th className="text-start">pH</th>
                  <th className="text-start">EC</th>
                  <th className="text-start">NDVI</th>
                  <th className="text-start">{ar ? 'البقاء' : 'Survival'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-madar-border/50">
                {zones.map((z) => (
                  <tr key={z.code} className="text-slate-200">
                    <td className="py-2.5 flex items-center gap-2 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: z.color_hex }} />
                      {ar ? z.label_ar : z.label}
                    </td>
                    <td>{z.area_feddans}</td>
                    <td>{z.soil_profile?.sand_pct}/{z.soil_profile?.silt_pct}/{z.soil_profile?.clay_pct}%</td>
                    <td>{z.soil_profile?.ph}</td>
                    <td>{z.soil_profile?.ec_ds_m}</td>
                    <td className="text-emerald-400 font-bold">{z.health_metrics?.ndvi}</td>
                    <td>{z.health_metrics?.survival_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 space-y-4">
          {/* Land Cover Classification */}
          <div className="madar-panel rounded-2xl p-4 space-y-2.5">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Sun size={16} className="text-amber-400" />
              {ar ? 'تصنيف الغطاء الأرضي (Sentinel-2)' : 'Land Cover Classification'}
            </div>
            {(veg.crop_classification || []).map((c) => (
              <div key={c.class}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{c.label_ar}</span>
                  <b className="text-white">{c.pct}%</b>
                </div>
                <div className="h-2 bg-madar-navy rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-madar-leaf to-madar-orbit" style={{ width: `${c.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          {/* Climate Risk Profile */}
          <div className="madar-panel rounded-2xl p-4 space-y-2.5">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle size={16} className="text-orange-400" />
              {ar ? 'ملف المخاطر المناخية والجغرافية' : 'Climate & Geographic Risks'}
            </div>
            {risks.map((r) => (
              <div key={r.type} className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-200">{r.label_ar}</span>
                <span className={`font-bold px-2 py-0.5 rounded-full ${r.severity === 'high' ? 'bg-rose-500/20 text-rose-300' : r.severity === 'moderate' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {r.score}/100
                </span>
              </div>
            ))}
          </div>

          {/* 7-Day Spray Safety Forecast */}
          <div className="madar-panel rounded-2xl p-4">
            <div className="text-sm font-bold text-white flex items-center gap-2 mb-3">
              <CloudRain size={16} className="text-sky-400" />
              {ar ? 'نافذة أمان الرش (أقرب 7 أيام)' : '7-Day Spray Safety Window'}
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-[10px] text-center">
              {forecast.slice(0, 7).map((d) => (
                <div key={d.date} className={`p-2 rounded-xl border ${d.spray_safe ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200' : 'bg-rose-500/15 border-rose-500/40 text-rose-200'}`}>
                  <div className="font-semibold">{d.date.slice(5)}</div>
                  <div className="text-xs font-bold mt-0.5">{d.temp_max_c}°</div>
                  <div className="text-[9px] mt-0.5">{d.spray_safe ? (ar ? 'آمن' : 'Safe') : (ar ? 'رياح' : 'Wind')}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Moisture Advisory */}
      <div className="madar-panel rounded-2xl p-3.5 flex items-center gap-2.5 text-xs text-sky-200">
        <Droplets size={16} className="text-sky-400 shrink-0" />
        <span>{ar ? moist.status_ar : moist.status_en}</span>
      </div>
    </div>
  );
}
