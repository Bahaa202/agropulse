import { useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, AlertTriangle, Sun, Sprout, Plus } from 'lucide-react';
import SatelliteMap from './SatelliteMap';
import TrendChart from './TrendChart';

export default function AtlasView({
  locale, t, farm, farms, telemetry, selectedZone, setSelectedZone,
  onSelectFarm, onOpenWizard, drawing, draftPts, onAddPoint,
}) {
  const ar = locale === 'ar';
  const [advanced, setAdvanced] = useState(false);
  const zones = telemetry?.soil_zones || [];
  const activeZone = zones.find((z) => z.code === selectedZone) || zones[0];
  const well = farm?.well_info || {};

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
      {/* Side Control & Simple Cards (AgroPulse simplicity preserved) */}
      <aside className="lg:col-span-4 space-y-3 overflow-y-auto custom-scroll lg:max-h-[calc(100vh-185px)] pe-1">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-base text-white">{ar ? farm?.name_ar : farm?.name}</h2>
              <p className="text-xs text-slate-400">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'} · {farm?.status === 'virgin_reclamation' ? (ar ? 'استصلاح صحراوي' : 'Reclamation') : (ar ? 'مزرعة قائمة' : 'Active Farm')}</p>
            </div>
            <button onClick={onOpenWizard} className="shrink-0 flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-lg">
              <Plus size={14} />{ar ? 'أرض جديدة' : 'New'}
            </button>
          </div>

          {farms.length > 1 && (
            <select
              value={farm?.id}
              onChange={(e) => onSelectFarm(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
            >
              {farms.map((f) => <option key={f.id} value={f.id}>{ar ? f.name_ar : f.name} ({f.area_feddans} {ar ? 'ف' : 'fed'})</option>)}
            </select>
          )}

          {!well.lab_tested && (
            <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-xs text-amber-200">
              <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-400" />
              <span>{ar ? 'تنبيه: مياه البئر غير محللة معملياً — القيم الحالية تقدير أولي. ادخل تبويب "المياه والحشائش" لرفع التحليل.' : 'Well water is not lab-tested yet. Open "Water & Weeds" to upload lab values.'}</span>
            </div>
          )}

          {telemetry?.fallback_notice_ar && (
            <div className="text-[11px] bg-sky-500/10 border border-sky-500/30 text-sky-200 rounded-lg px-2.5 py-1.5">
              {ar ? telemetry.fallback_notice_ar : telemetry.fallback_notice_en}
            </div>
          )}
        </div>

        {/* Today's Simple Brief */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-400 mb-2.5">{t.briefTitle}</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-800/80 rounded-xl p-2.5">
              <Droplets size={16} className="mx-auto text-sky-400 mb-1" />
              <div className="text-sm font-bold">{telemetry?.soil_moisture?.sm_0_7_pct ?? '-'}%</div>
              <div className="text-[10px] text-slate-400">{ar ? 'رطوبة التربة' : 'Moisture'}</div>
            </div>
            <div className="bg-slate-800/80 rounded-xl p-2.5">
              <Sprout size={16} className="mx-auto text-emerald-400 mb-1" />
              <div className="text-sm font-bold">{telemetry?.vegetation?.ndvi_mean ?? '-'}</div>
              <div className="text-[10px] text-slate-400">{ar ? 'صحة النبات' : 'NDVI Health'}</div>
            </div>
            <div className="bg-slate-800/80 rounded-xl p-2.5">
              <Sun size={16} className="mx-auto text-amber-400 mb-1" />
              <div className="text-sm font-bold">{telemetry?.climate_risk?.et0_7d_avg_mm ?? '-'}</div>
              <div className="text-[10px] text-slate-400">{ar ? 'بخر ET₀ مم' : 'ET₀ mm/d'}</div>
            </div>
          </div>
        </div>

        {/* Color-Coded Soil Heterogeneity Zones */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-300">{ar ? 'تفاوت التربة داخل نفس القطعة (4 قطاعات)' : 'Intra-Parcel Soil Zones'}</div>
          {zones.map((z) => (
            <button
              key={z.code}
              onClick={() => setSelectedZone(z.code)}
              className={`w-full text-start p-3 rounded-xl border transition ${selectedZone === z.code ? 'bg-slate-800 border-emerald-400' : 'bg-slate-800/40 border-slate-700/70 hover:bg-slate-800/80'}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: z.color_hex }} />
                  <span className="font-semibold text-xs text-white">{ar ? z.label_ar : z.label}</span>
                </div>
                <span className="text-[11px] text-slate-400">{z.area_feddans} {ar ? 'فدان' : 'fed'}</span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-300 flex flex-wrap gap-x-3 gap-y-0.5">
                <span>{ar ? 'رمل' : 'Sand'}: {z.soil_profile?.sand_pct}%</span>
                <span>pH: {z.soil_profile?.ph}</span>
                <span>{ar ? 'بقاء' : 'Survival'}: {z.health_metrics?.survival_pct}%</span>
              </div>
            </button>
          ))}
        </div>

        {/* Expandable Advanced View Drawer */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <button
            onClick={() => setAdvanced((a) => !a)}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-emerald-400 hover:bg-slate-800/60"
          >
            <span>{advanced ? t.hideAdvanced : t.advancedView}</span>
            {advanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {advanced && (
            <div className="p-4 pt-1 space-y-3 border-t border-slate-800 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-800/70 p-2 rounded-lg"><span className="text-slate-400">EVI:</span> <b>{telemetry?.vegetation?.evi_mean}</b></div>
                <div className="bg-slate-800/70 p-2 rounded-lg"><span className="text-slate-400">SAVI:</span> <b>{telemetry?.vegetation?.savi_mean}</b></div>
                <div className="bg-slate-800/70 p-2 rounded-lg"><span className="text-slate-400">NDMI:</span> <b>{telemetry?.vegetation?.ndmi_mean}</b></div>
                <div className="bg-slate-800/70 p-2 rounded-lg"><span className="text-slate-400">{ar ? 'سحب' : 'Cloud'}:</span> <b>{telemetry?.scene?.cloud_cover}%</b></div>
              </div>
              <TrendChart points={telemetry?.vegetation?.timeseries_12m || []} locale={locale} />
              <div>
                <div className="font-semibold text-slate-300 mb-1.5">{ar ? 'تصنيف الغطاء الأرضي (Sentinel-2)' : 'Land Cover Breakdown'}</div>
                {(telemetry?.vegetation?.crop_classification || []).map((c) => (
                  <div key={c.class} className="mb-1.5">
                    <div className="flex justify-between text-[11px]"><span>{c.label_ar}</span><span>{c.pct}%</span></div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${c.pct}%` }} /></div>
                  </div>
                ))}
              </div>
              <div>
                <div className="font-semibold text-slate-300 mb-1.5">{ar ? 'مؤشر أمان الرش (أقرب 7 أيام)' : '7-Day Spray Safety Forecast'}</div>
                <div className="grid grid-cols-7 gap-1 text-[10px] text-center">
                  {(telemetry?.climate_risk?.forecast_14d || []).slice(0, 7).map((d) => (
                    <div key={d.date} className={`p-1 rounded ${d.spray_safe ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                      <div>{d.date.slice(5)}</div>
                      <div>{d.temp_max_c}°</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Satellite Map Area */}
      <section className="lg:col-span-8 flex flex-col gap-3 min-h-[420px]">
        <div className="relative flex-1 min-h-[420px] border border-slate-800 rounded-2xl overflow-hidden bg-slate-900">
          <SatelliteMap
            farm={farm}
            zones={zones}
            selectedZone={selectedZone}
            onSelectZone={setSelectedZone}
            drawing={drawing}
            draftPts={draftPts}
            onAddPoint={onAddPoint}
          />
          {drawing && (
            <div className="absolute top-3 start-1/2 -translate-x-1/2 bg-sky-600 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg">
              {ar ? `انقر على الخريطة لتحديد أركان الأرض (${draftPts.length} نقاط)` : `Click map to draw parcel corners (${draftPts.length} pts)`}
            </div>
          )}
          {activeZone && (
            <div className="absolute bottom-10 start-3 end-3 sm:end-auto sm:max-w-sm bg-slate-950/92 backdrop-blur border border-slate-700 rounded-xl p-3 text-xs shadow-xl">
              <div className="flex items-center gap-2 font-bold text-white mb-1">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: activeZone.color_hex }} />
                {ar ? activeZone.label_ar : activeZone.label}
              </div>
              <p className="text-slate-300 mb-1">{(ar ? activeZone.issues_ar : activeZone.issues_en)?.[0]}</p>
              <div className="flex gap-3 text-[11px] text-slate-400">
                <span>NDVI: <b className="text-emerald-400">{activeZone.health_metrics?.ndvi}</b></span>
                <span>NDMI: <b className="text-sky-400">{activeZone.health_metrics?.ndmi}</b></span>
                <span>{ar ? 'رطوبة' : 'Moist'}: <b>{activeZone.health_metrics?.moisture_pct}%</b></span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
