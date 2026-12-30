import { useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, AlertTriangle, Sun, Sprout, Plus, Satellite, MapPin } from 'lucide-react';
import SatelliteMap from './SatelliteMap';
import TrendChart from './TrendChart';

function CropHealthDonut({ pct, zones, ar }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const totalFed = zones.reduce((s, z) => s + Number(z.area_feddans || 0), 0) || 1;
  const breakdown = [
    { label: ar ? 'ممتازة / جيدة' : 'Healthy', color: '#22c55e', pct: Math.round((zones.filter((z) => z.health_metrics?.survival_pct >= 65).reduce((s, z) => s + z.area_feddans, 0) / totalFed) * 100) },
    { label: ar ? 'متوسطة' : 'Moderate', color: '#eab308', pct: Math.round((zones.filter((z) => z.health_metrics?.survival_pct >= 45 && z.health_metrics?.survival_pct < 65).reduce((s, z) => s + z.area_feddans, 0) / totalFed) * 100) },
    { label: ar ? 'متأثرة (حشائش)' : 'Affected', color: '#f97316', pct: Math.round((zones.filter((z) => z.code === 'C').reduce((s, z) => s + z.area_feddans, 0) / totalFed) * 100) },
    { label: ar ? 'متضررة' : 'Stressed', color: '#ef4444', pct: Math.round((zones.filter((z) => z.health_metrics?.survival_pct < 40).reduce((s, z) => s + z.area_feddans, 0) / totalFed) * 100) },
  ];

  return (
    <div className="madar-panel rounded-2xl p-4">
      <div className="text-xs font-bold text-white mb-3 flex items-center gap-1.5">
        <Sprout size={15} className="text-madar-glow" />
        <span>{ar ? 'مؤشر صحة المحاصيل بالقطعة' : 'Crop Health Overview'}</span>
      </div>
      <div className="flex items-center gap-4">
        <div className="relative w-24 h-24 shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" stroke="#163252" strokeWidth="10" />
            <circle cx="50" cy="50" r={r} fill="none" stroke="url(#madarRing)" strokeWidth="10" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset} />
            <defs>
              <linearGradient id="madarRing" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#0ea5e9" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-black text-white leading-none">{pct}%</span>
            <span className="text-[9px] text-slate-400 mt-0.5">{ar ? 'صحة عامة' : 'Health'}</span>
          </div>
        </div>
        <div className="flex-1 space-y-1.5 text-[11px]">
          {breakdown.map((b) => (
            <div key={b.label} className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: b.color }} />
                {b.label}
              </span>
              <b className="text-white">{b.pct}%</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AtlasView({
  locale, t, farm, farms, telemetry, selectedZone, setSelectedZone,
  onSelectFarm, onOpenWizard, drawing, draftPts, onAddPoint,
}) {
  const ar = locale === 'ar';
  const [advanced, setAdvanced] = useState(false);
  const zones = telemetry?.soil_zones || [];
  const activeZone = zones.find((z) => z.code === selectedZone) || zones[0];
  const well = farm?.well_info || {};
  const avgSurvival = zones.length
    ? Math.round(zones.reduce((s, z) => s + Number(z.health_metrics?.survival_pct || 50), 0) / zones.length)
    : 62;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Side Control & Madar Vision Cards */}
        <aside className="lg:col-span-4 space-y-3 overflow-y-auto custom-scroll lg:max-h-[calc(100vh-235px)] pe-1">
          <div className="madar-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-white">{ar ? farm?.name_ar : farm?.name}</h2>
                <p className="text-xs text-slate-400">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'} · {farm?.status === 'virgin_reclamation' ? (ar ? 'استصلاح صحراوي' : 'Reclamation') : (ar ? 'مزرعة قائمة' : 'Active Farm')}</p>
              </div>
              <button onClick={onOpenWizard} className="shrink-0 flex items-center gap-1 madar-active-pill text-white text-xs font-semibold px-3 py-2 rounded-xl">
                <Plus size={14} />{ar ? 'أرض جديدة' : 'New'}
              </button>
            </div>

            {farms.length > 1 && (
              <select value={farm?.id} onChange={(e) => onSelectFarm(e.target.value)} className="w-full bg-madar-navy border border-madar-border rounded-lg px-3 py-1.5 text-xs text-slate-200">
                {farms.map((f) => <option key={f.id} value={f.id}>{ar ? f.name_ar : f.name} ({f.area_feddans} {ar ? 'ف' : 'fed'})</option>)}
              </select>
            )}

            {!well.lab_tested && (
              <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-xs text-amber-200">
                <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-400" />
                <span>{ar ? 'تنبيه: مياه البئر غير محللة معملياً — القيم الحالية تقدير أولي.' : 'Well water is not lab-tested yet.'}</span>
              </div>
            )}

            {telemetry?.fallback_notice_ar && (
              <div className="text-[11px] bg-sky-500/10 border border-sky-500/30 text-sky-200 rounded-lg px-2.5 py-1.5">
                {ar ? telemetry.fallback_notice_ar : telemetry.fallback_notice_en}
              </div>
            )}
          </div>

          <CropHealthDonut pct={avgSurvival} zones={zones} ar={ar} />

          {/* Today's Brief */}
          <div className="madar-panel rounded-2xl p-3.5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-madar-navy/80 border border-madar-border/70 rounded-xl p-2">
                <Droplets size={15} className="mx-auto text-sky-400 mb-1" />
                <div className="text-sm font-bold text-white">{telemetry?.soil_moisture?.sm_0_7_pct ?? '-'}%</div>
                <div className="text-[10px] text-slate-400">{ar ? 'رطوبة' : 'Moisture'}</div>
              </div>
              <div className="bg-madar-navy/80 border border-madar-border/70 rounded-xl p-2">
                <Sprout size={15} className="mx-auto text-madar-glow mb-1" />
                <div className="text-sm font-bold text-white">{telemetry?.vegetation?.ndvi_mean ?? '-'}</div>
                <div className="text-[10px] text-slate-400">NDVI</div>
              </div>
              <div className="bg-madar-navy/80 border border-madar-border/70 rounded-xl p-2">
                <Sun size={15} className="mx-auto text-amber-400 mb-1" />
                <div className="text-sm font-bold text-white">{telemetry?.climate_risk?.et0_7d_avg_mm ?? '-'}</div>
                <div className="text-[10px] text-slate-400">{ar ? 'ET₀ مم' : 'ET₀ mm'}</div>
              </div>
            </div>
          </div>

          {/* Zone Cards */}
          <div className="madar-panel rounded-2xl p-4 space-y-2">
            <div className="text-xs font-semibold text-sky-200">{ar ? 'تفاوت التربة داخل نفس القطعة (4 قطاعات)' : 'Intra-Parcel Soil Zones'}</div>
            {zones.map((z) => (
              <button
                key={z.code}
                onClick={() => setSelectedZone(z.code)}
                className={`w-full text-start p-3 rounded-xl border transition ${selectedZone === z.code ? 'bg-madar-card border-madar-leaf shadow-madar-glow' : 'bg-madar-navy/60 border-madar-border hover:bg-madar-card/80'}`}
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

          {/* Advanced View Drawer */}
          <div className="madar-panel rounded-2xl overflow-hidden">
            <button onClick={() => setAdvanced((a) => !a)} className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-madar-glow hover:bg-madar-card/60">
              <span>{advanced ? t.hideAdvanced : t.advancedView}</span>
              {advanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {advanced && (
              <div className="p-4 pt-1 space-y-3 border-t border-madar-border text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-madar-navy p-2 rounded-lg"><span className="text-slate-400">EVI:</span> <b>{telemetry?.vegetation?.evi_mean}</b></div>
                  <div className="bg-madar-navy p-2 rounded-lg"><span className="text-slate-400">SAVI:</span> <b>{telemetry?.vegetation?.savi_mean}</b></div>
                  <div className="bg-madar-navy p-2 rounded-lg"><span className="text-slate-400">NDMI:</span> <b>{telemetry?.vegetation?.ndmi_mean}</b></div>
                  <div className="bg-madar-navy p-2 rounded-lg"><span className="text-slate-400">{ar ? 'سحب' : 'Cloud'}:</span> <b>{telemetry?.scene?.cloud_cover}%</b></div>
                </div>
                <TrendChart points={telemetry?.vegetation?.timeseries_12m || []} locale={locale} />
                <div>
                  <div className="font-semibold text-slate-300 mb-1.5">{ar ? 'تصنيف الغطاء الأرضي (Sentinel-2)' : 'Land Cover Breakdown'}</div>
                  {(telemetry?.vegetation?.crop_classification || []).map((c) => (
                    <div key={c.class} className="mb-1.5">
                      <div className="flex justify-between text-[11px]"><span>{c.label_ar}</span><span>{c.pct}%</span></div>
                      <div className="h-1.5 bg-madar-navy rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-madar-leaf to-madar-orbit" style={{ width: `${c.pct}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Satellite Map Panel */}
        <section className="lg:col-span-8 flex flex-col gap-3 min-h-[460px]">
          <div className="relative flex-1 min-h-[460px] border border-madar-border rounded-2xl overflow-hidden bg-madar-navy shadow-orbit-glow">
            <SatelliteMap
              farm={farm} zones={zones} selectedZone={selectedZone} onSelectZone={setSelectedZone}
              drawing={drawing} draftPts={draftPts} onAddPoint={onAddPoint}
            />
            {drawing && (
              <div className="absolute top-3 start-1/2 -translate-x-1/2 bg-sky-600 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg">
                {ar ? `انقر على الخريطة لتحديد أركان الأرض (${draftPts.length} نقاط)` : `Click map to draw corners (${draftPts.length} pts)`}
              </div>
            )}

            {/* NDVI Gradient Legend (Matches Madar Vision Images 7 & 8) */}
            <div className="hidden sm:block absolute bottom-10 end-3 bg-madar-navy/92 backdrop-blur border border-madar-border rounded-xl px-3 py-2 text-[10px] w-48 shadow-xl">
              <div className="text-slate-200 font-semibold mb-1">{ar ? 'مؤشر الغطاء النباتي (NDVI)' : 'NDVI Health Scale'}</div>
              <div className="h-2.5 rounded-full bg-gradient-to-r from-red-500 via-yellow-400 to-green-500" />
              <div className="flex justify-between text-slate-400 mt-1"><span>0.0</span><span>0.5</span><span>1.0</span></div>
            </div>

            {activeZone && (
              <div className="absolute bottom-10 start-3 end-3 sm:end-auto sm:max-w-xs bg-madar-navy/92 backdrop-blur border border-madar-border rounded-xl p-3 text-xs shadow-xl">
                <div className="flex items-center gap-2 font-bold text-white mb-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: activeZone.color_hex }} />
                  {ar ? activeZone.label_ar : activeZone.label}
                </div>
                <p className="text-slate-300 mb-1">{(ar ? activeZone.issues_ar : activeZone.issues_en)?.[0]}</p>
                <div className="flex gap-3 text-[11px] text-slate-400">
                  <span>NDVI: <b className="text-madar-glow">{activeZone.health_metrics?.ndvi}</b></span>
                  <span>NDMI: <b className="text-sky-400">{activeZone.health_metrics?.ndmi}</b></span>
                  <span>{ar ? 'رطوبة' : 'Moist'}: <b>{activeZone.health_metrics?.moisture_pct}%</b></span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Signature Madar Bottom Telemetry Status Bar (from Vision Images 7 & 8) */}
      <div className="madar-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <Satellite size={16} className="text-sky-400" />
            <div><div className="text-[10px] text-slate-400">{ar ? 'قمر صناعي' : 'Satellite'}</div><b className="text-white">Sentinel-2 L2A</b></div>
          </div>
          <div><div className="text-[10px] text-slate-400">{ar ? 'الدقة المكانية' : 'Resolution'}</div><b className="text-white">10 m</b></div>
          <div><div className="text-[10px] text-slate-400">{ar ? 'المساحة المختارة' : 'Selected Area'}</div><b className="text-madar-glow">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'}</b></div>
          <div className="hidden sm:flex items-center gap-1.5">
            <MapPin size={14} className="text-madar-glow" />
            <div><div className="text-[10px] text-slate-400">{ar ? 'الإحداثيات' : 'Coordinates'}</div><b className="text-white">{Number(farm?.center_lat || 30.8015).toFixed(4)}°N, {Number(farm?.center_lng || 32.5117).toFixed(4)}°E</b></div>
          </div>
        </div>
        <div className="text-madar-glow font-semibold text-xs flex items-center gap-1.5">
          <Sprout size={14} /><span>{t.subtitle}</span>
        </div>
      </div>
    </div>
  );
}
