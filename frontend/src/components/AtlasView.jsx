import { useState } from 'react';
import {
  Globe2, Map as MapIcon, Navigation, Search, LocateFixed,
  Satellite, MapPin, Sprout, Plus, BarChart3, AlertTriangle,
} from 'lucide-react';
import SatelliteMap from './SatelliteMap';
import { QUICK_LOCATIONS, parseCoordinatesInput } from '../utils/coordinates';

function CropHealthDonut({ pct, zones, ar }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="flex items-center gap-3">
      <div className="relative w-20 h-20 shrink-0">
        <svg viewBox="0 0 92 92" className="w-full h-full -rotate-90">
          <circle cx="46" cy="46" r={r} fill="none" stroke="#163252" strokeWidth="9" />
          <circle cx="46" cy="46" r={r} fill="none" stroke="url(#madarDonut)" strokeWidth="9" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset} />
          <defs>
            <linearGradient id="madarDonut" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-black text-white leading-none">{pct}%</span>
          <span className="text-[8px] text-slate-400">{ar ? 'صحة' : 'Health'}</span>
        </div>
      </div>
      <div className="text-xs space-y-1">
        <div className="font-bold text-white">{ar ? `${zones.length} قطاعات مكتشفة` : `${zones.length} Detected Zones`}</div>
        <div className="text-[11px] text-slate-400">{ar ? 'انقر أي قطاع على الخريطة أو البطاقات.' : 'Click any zone on the map or list.'}</div>
      </div>
    </div>
  );
}

export default function AtlasView({
  locale, t, farm, farms, telemetry, selectedZone, setSelectedZone,
  onSelectFarm, onOpenWizard, onJumpToParcel, onOpenSection,
  drawing, draftPts, onAddPoint,
}) {
  const ar = locale === 'ar';
  const [viewMode, setViewMode] = useState('3d');
  const [coordText, setCoordText] = useState('');
  const [coordError, setCoordError] = useState('');
  const [cameraCommand, setCameraCommand] = useState(null);
  const [jumpSeq, setJumpSeq] = useState(0);
  const [mapZoom, setMapZoom] = useState(1.85);

  const zones = telemetry?.soil_zones || [];
  const activeZone = zones.find((z) => z.code === selectedZone) || zones[0];
  const avgSurvival = zones.length
    ? Math.round(zones.reduce((s, z) => s + Number(z.health_metrics?.survival_pct || 50), 0) / zones.length)
    : 62;

  const handleJump = (e) => {
    e?.preventDefault?.();
    setCoordError('');
    const parsed = parseCoordinatesInput(coordText);
    if (!parsed) {
      setCoordError(ar ? 'اكتب إحداثيات صحيحة مثل: 30.8015, 32.5117 أو رابط خرائط جوجل' : 'Enter valid coordinates like 30.8015, 32.5117 or a Google Maps link');
      return;
    }
    onJumpToParcel({
      ...parsed,
      name: ar ? `أرض (${parsed.center_lat.toFixed(3)}, ${parsed.center_lng.toFixed(3)})` : `Plot (${parsed.center_lat.toFixed(3)}, ${parsed.center_lng.toFixed(3)})`,
    });
    setJumpSeq((s) => s + 1);
    setCoordText('');
  };

  const handleGps = () => {
    if (!navigator.geolocation) {
      setCoordError(ar ? 'المتصفح لا يدعم GPS هنا.' : 'GPS unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const parsed = parseCoordinatesInput(`${pos.coords.latitude}, ${pos.coords.longitude}`);
        if (parsed) {
          onJumpToParcel({ ...parsed, name: ar ? 'موقعي الحالي (GPS)' : 'My GPS Location' });
          setJumpSeq((s) => s + 1);
        }
      },
      () => setCoordError(ar ? 'تعذّر قراءة موقع GPS.' : 'Could not fetch GPS position.'),
    );
  };

  return (
    <div className="space-y-3">
      {/* Instant Coordinate Bar + 3D/2D Mode Switch (Ultra Fast & Simple) */}
      <div className="madar-panel rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
          <form onSubmit={handleJump} className="flex-1 flex flex-wrap sm:flex-nowrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="text-sky-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                value={coordText}
                onChange={(e) => setCoordText(e.target.value)}
                placeholder={ar ? 'الصق إحداثيات الأرض (مثال: 30.8015, 32.5117) أو رابط Google Maps...' : 'Paste coordinates (30.8015, 32.5117) or Google Maps link...'}
                className="w-full bg-madar-navy border border-madar-border focus:border-madar-leaf rounded-xl ps-9 pe-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
            <button type="submit" className="madar-active-pill text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap">
              <Navigation size={14} />{ar ? 'انطلق وحلل الأرض' : 'Fly & Analyze'}
            </button>
            <button type="button" onClick={handleGps} title="GPS" className="bg-madar-navy hover:bg-madar-card border border-madar-border text-sky-300 px-3 py-2 rounded-xl flex items-center gap-1 text-xs">
              <LocateFixed size={15} /><span className="hidden sm:inline">GPS</span>
            </button>
          </form>

          {/* Lightweight 3D Globe vs 2D Flat Switch */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex bg-madar-navy border border-madar-border rounded-xl p-0.5 text-xs font-semibold">
              <button
                onClick={() => setViewMode('3d')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${viewMode === '3d' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
              >
                <Globe2 size={14} />3D {ar ? 'كرة أرضية' : 'Globe'}
              </button>
              <button
                onClick={() => setViewMode('2d')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${viewMode === '2d' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
              >
                <MapIcon size={14} />2D {ar ? 'مسطح' : 'Flat'}
              </button>
            </div>
            <button
              onClick={() => setCameraCommand({ type: 'space', ts: Date.now() })}
              className="bg-madar-navy hover:bg-madar-card border border-madar-border text-sky-300 text-xs px-2.5 py-2 rounded-xl whitespace-nowrap"
              title={ar ? 'عرض الكرة الأرضية من الفضاء' : 'View Earth from Space'}
            >
              {ar ? 'من الفضاء' : 'Space View'}
            </button>
            <button
              onClick={() => setCameraCommand({ type: 'parcel', ts: Date.now() })}
              className="bg-madar-navy hover:bg-madar-card border border-madar-border text-madar-glow text-xs px-2.5 py-2 rounded-xl whitespace-nowrap"
            >
              {ar ? 'للقطعة' : 'Focus Plot'}
            </button>
          </div>
        </div>

        {coordError && <div className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-1.5">{coordError}</div>}

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-400">{ar ? 'مواقع سريعة:' : 'Quick Jump:'}</span>
          {QUICK_LOCATIONS.map((loc) => (
            <button
              key={loc.id}
              onClick={() => {
                onJumpToParcel({ lat: loc.lat, lng: loc.lng, center_lat: loc.lat, center_lng: loc.lng, area_feddans: loc.feddans, id: loc.id, name: loc.label_en, name_ar: loc.label_ar, isPreset: true });
                setJumpSeq((s) => s + 1);
              }}
              className="bg-madar-navy/80 hover:bg-madar-card border border-madar-border text-sky-200 px-2.5 py-1 rounded-full transition"
            >
              {ar ? loc.label_ar : loc.label_en}
            </button>
          ))}
        </div>
      </div>

      {/* Main Clean Split: 3D/2D Map + Compact Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-8 flex flex-col min-h-[500px]">
          <div className="relative flex-1 min-h-[500px] border border-madar-border rounded-2xl overflow-hidden shadow-orbit-glow">
            <SatelliteMap
              farm={farm}
              zones={zones}
              selectedZone={selectedZone}
              onSelectZone={setSelectedZone}
              drawing={drawing}
              draftPts={draftPts}
              onAddPoint={onAddPoint}
              viewMode={viewMode}
              cameraCommand={cameraCommand}
              jumpSeq={jumpSeq}
              onZoomStateChange={setMapZoom}
            />

            {/* Floating Dive-to-Parcel CTA when viewing Earth from Space */}
            {mapZoom < 6 && !drawing && (
              <div className="absolute top-4 inset-x-14 flex flex-col items-center gap-2 z-10 pointer-events-none">
                <div className="bg-madar-navy/85 backdrop-blur border border-sky-400/40 text-sky-100 text-[11px] font-semibold px-3.5 py-1 rounded-full shadow-orbit-glow text-center">
                  {ar ? '🌍 الكرة الأرضية ثلاثية الأبعاد — مدار الفضاء' : '🌍 3D Spherical Earth — Orbital Space View'}
                </div>
                <button
                  onClick={() => setCameraCommand({ type: 'parcel', ts: Date.now() })}
                  className="pointer-events-auto madar-active-pill hover:scale-105 transition text-white text-xs font-bold px-5 py-2 rounded-full shadow-madar-glow flex items-center gap-1.5"
                >
                  <Navigation size={14} />
                  {ar ? `انزل إلى حدود الأرض (${farm?.name_ar})` : `Dive to Parcel (${farm?.name})`}
                </button>
              </div>
            )}

            {drawing && (
              <div className="absolute top-3 inset-x-14 flex justify-center pointer-events-none">
                <div className="bg-sky-600 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg">
                  {ar ? `انقر على الخريطة لتحديد أركان الأرض (${draftPts.length} نقاط)` : `Click map to draw corners (${draftPts.length} pts)`}
                </div>
              </div>
            )}

            <div className="hidden sm:block absolute bottom-10 end-3 bg-madar-navy/92 backdrop-blur border border-madar-border rounded-xl px-3 py-2 text-[10px] w-44 shadow-xl">
              <div className="text-slate-200 font-semibold mb-1">{ar ? 'مؤشر الصحة (NDVI)' : 'NDVI Scale'}</div>
              <div className="h-2 rounded-full bg-gradient-to-r from-red-500 via-yellow-400 to-green-500" />
              <div className="flex justify-between text-slate-400 mt-1"><span>0.0</span><span>0.5</span><span>1.0</span></div>
            </div>

            {activeZone && (
              <div className="absolute bottom-10 start-3 end-3 sm:end-auto sm:max-w-xs bg-madar-navy/92 backdrop-blur border border-madar-border rounded-xl p-3 text-xs shadow-xl">
                <div className="flex items-center gap-2 font-bold text-white mb-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: activeZone.color_hex }} />
                  {ar ? activeZone.label_ar : activeZone.label}
                </div>
                <p className="text-slate-300 text-[11px] mb-1">{(ar ? activeZone.issues_ar : activeZone.issues_en)?.[0]}</p>
                <div className="flex gap-3 text-[11px] text-slate-400">
                  <span>NDVI: <b className="text-madar-glow">{activeZone.health_metrics?.ndvi}</b></span>
                  <span>NDMI: <b className="text-sky-400">{activeZone.health_metrics?.ndmi}</b></span>
                  <span>{ar ? 'رطوبة' : 'Moist'}: <b>{activeZone.health_metrics?.moisture_pct}%</b></span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Clean Focused Right Summary (NO overload!) */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="madar-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-white">{ar ? farm?.name_ar : farm?.name}</h2>
                <p className="text-xs text-slate-400">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'} · <span dir="ltr" className="inline-block">{Number(farm?.center_lat || 0).toFixed(4)}°N, {Number(farm?.center_lng || 0).toFixed(4)}°E</span></p>
              </div>
              <button onClick={onOpenWizard} className="shrink-0 flex items-center gap-1 madar-active-pill text-white text-xs font-semibold px-3 py-1.5 rounded-xl">
                <Plus size={14} />{ar ? 'رسم قطعة' : 'Draw'}
              </button>
            </div>

            {farms.length > 1 && (
              <select value={farm?.id} onChange={(e) => onSelectFarm(e.target.value)} className="w-full bg-madar-navy border border-madar-border rounded-lg px-3 py-1.5 text-xs text-slate-200">
                {farms.map((f) => <option key={f.id} value={f.id}>{ar ? f.name_ar : f.name} ({f.area_feddans} {ar ? 'ف' : 'fed'})</option>)}
              </select>
            )}

            <CropHealthDonut pct={avgSurvival} zones={zones} ar={ar} />

            {!farm?.well_info?.lab_tested && (
              <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-[11px] text-amber-200">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                <span>{ar ? 'مياه البئر غير محللة معملياً — افتح قسم "المياه والحشائش" أو "الملفات" لرفع التحليل.' : 'Well water is unanalyzed. Open Water & Weeds or Documents to upload lab tests.'}</span>
              </div>
            )}
          </div>

          {/* Zone List */}
          <div className="madar-panel rounded-2xl p-4 space-y-2">
            <div className="text-xs font-semibold text-sky-200">{ar ? 'قطاعات الأرض (اضغط للتحديد)' : 'Parcel Zones'}</div>
            {zones.map((z) => (
              <button
                key={z.code}
                onClick={() => setSelectedZone(z.code)}
                className={`w-full text-start p-2.5 rounded-xl border transition ${selectedZone === z.code ? 'bg-madar-card border-madar-leaf' : 'bg-madar-navy/60 border-madar-border hover:bg-madar-card/80'}`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-semibold text-white">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: z.color_hex }} />
                    {ar ? z.label_ar : z.label}
                  </span>
                  <span className="text-[11px] text-slate-400">{z.area_feddans} {ar ? 'ف' : 'fed'}</span>
                </div>
              </button>
            ))}

            <button
              onClick={() => onOpenSection('analytics')}
              className="w-full mt-2 flex items-center justify-center gap-1.5 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-200 text-xs font-semibold py-2.5 rounded-xl transition"
            >
              <BarChart3 size={14} />{ar ? 'افتح قسم التحليلات والتربة الكامل ←' : 'Open Full Analytics Section →'}
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="madar-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <Satellite size={16} className="text-sky-400" />
            <div><div className="text-[10px] text-slate-400">{ar ? 'قمر صناعي' : 'Satellite'}</div><b className="text-white">Sentinel-2 L2A</b></div>
          </div>
          <div><div className="text-[10px] text-slate-400">{ar ? 'العرض الحالي' : 'Projection'}</div><b className="text-sky-300">{viewMode === '3d' ? (ar ? 'كرة أرضية 3D' : '3D Globe') : (ar ? 'خريطة مسطحة 2D' : '2D Flat')}</b></div>
          <div><div className="text-[10px] text-slate-400">{ar ? 'المساحة' : 'Area'}</div><b className="text-madar-glow">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'}</b></div>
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
