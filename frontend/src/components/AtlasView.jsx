import { useState } from 'react';
import {
  Globe2, Map as MapIcon, Navigation, Search, LocateFixed,
  Satellite, MapPin, Sprout, Plus, BarChart3, AlertTriangle,
  Crosshair, Copy, Check, ExternalLink, Play, Pause,
} from 'lucide-react';
import SatelliteMap from './SatelliteMap';
import {
  QUICK_LOCATIONS,
  parseCoordinatesInput,
  formatCoords,
  formatSignedCoords,
  toDms,
  googleMapsUrl,
} from '../utils/coordinates';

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
      <div className="text-xs space-y-1 min-w-0">
        <div className="font-bold text-white">{ar ? `${zones.length} قطاعات مكتشفة` : `${zones.length} Detected Zones`}</div>
        <div className="text-[11px] text-slate-400">{ar ? 'انقر أي قطاع أو اسحب الدبوس الأخضر لتعديل الموقع بدقة.' : 'Click any zone or drag the green pin to fine-tune.'}</div>
      </div>
    </div>
  );
}

export default function AtlasView({
  locale, t, farm, farms, telemetry, selectedZone, setSelectedZone,
  onSelectFarm, onOpenWizard, onJumpToParcel, onPickExactCoords, onOpenSection,
  drawing, draftPts, onAddPoint, jumpTarget,
}) {
  const ar = locale === 'ar';
  const [viewMode, setViewMode] = useState('3d');
  const [autoSpin, setAutoSpin] = useState(false); // OFF by default — 100% manual control!
  const [pickMode, setPickMode] = useState(false);
  const [coordText, setCoordText] = useState('');
  const [coordError, setCoordError] = useState('');
  const [cameraCommand, setCameraCommand] = useState(null);
  const [mapZoom, setMapZoom] = useState(2.0);
  const [liveCoords, setLiveCoords] = useState(null);
  const [copied, setCopied] = useState(false);
  const [zoneOpen, setZoneOpen] = useState(true);

  const zones = telemetry?.soil_zones || [];
  const activeZone = zones.find((z) => z.code === selectedZone) || zones[0];
  const avgSurvival = zones.length
    ? Math.round(zones.reduce((s, z) => s + Number(z.health_metrics?.survival_pct || 50), 0) / zones.length)
    : 62;

  const exactLat = Number(farm?.center_lat ?? 30.801488);
  const exactLng = Number(farm?.center_lng ?? 32.511731);

  const handleJump = (e) => {
    e?.preventDefault?.();
    setCoordError('');
    const parsed = parseCoordinatesInput(coordText);
    if (!parsed) {
      setCoordError(
        ar
          ? 'اكتب إحداثيات صحيحة مثل: 30.801488, 32.511731 أو DMS أو رابط Google Maps أو GeoJSON'
          : 'Enter valid coordinates (30.801488, 32.511731), DMS, Google Maps URL, or GeoJSON',
      );
      return;
    }
    setPickMode(false);
    setAutoSpin(false);
    onJumpToParcel({
      ...parsed,
      name: ar
        ? `أرض (${parsed.center_lat.toFixed(6)}, ${parsed.center_lng.toFixed(6)})`
        : `Plot (${parsed.center_lat.toFixed(6)}, ${parsed.center_lng.toFixed(6)})`,
      name_ar: `أرض (${parsed.center_lat.toFixed(6)}, ${parsed.center_lng.toFixed(6)})`,
    });
    setCoordText('');
  };

  const handleGps = () => {
    setCoordError('');
    if (!navigator.geolocation) {
      setCoordError(ar ? 'المتصفح لا يدعم GPS هنا.' : 'GPS unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const parsed = parseCoordinatesInput(`${lat}, ${lng}`);
        if (parsed) {
          setPickMode(false);
          setAutoSpin(false);
          onJumpToParcel({
            ...parsed,
            name: ar ? 'موقعي الحالي (GPS)' : 'My GPS Location',
            name_ar: 'موقعي الحالي (GPS)',
          });
        }
      },
      () => setCoordError(ar ? 'تعذّر قراءة موقع GPS — تأكد من منح إذن الموقع.' : 'Could not fetch GPS position.'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  };

  const handleCopyCoords = async () => {
    const val = formatSignedCoords(exactLat, exactLng, 6);
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = val;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePickFromMap = (lat, lng) => {
    onPickExactCoords?.(lat, lng);
    setPickMode(false);
  };

  return (
    <div className="space-y-3">
      {/* Instant Coordinate Bar + 3D/2D Mode Switch */}
      <div className="madar-panel rounded-2xl p-2.5 sm:p-3 space-y-2">
        <div className="flex flex-col lg:flex-row gap-2 items-stretch lg:items-center justify-between">
          <form onSubmit={handleJump} className="flex-1 flex flex-wrap sm:flex-nowrap gap-2 min-w-0">
            <div className="relative flex-1 min-w-[180px]">
              <Search size={15} className="text-sky-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                value={coordText}
                onChange={(e) => setCoordText(e.target.value)}
                dir="auto"
                placeholder={ar ? 'إحداثيات (30.801488, 32.511731) أو DMS أو رابط Google Maps...' : 'Paste coords (30.801488, 32.511731), DMS, or Google Maps URL...'}
                className="w-full bg-madar-navy border border-madar-border focus:border-madar-leaf rounded-xl ps-9 pe-3 py-2 text-base sm:text-xs text-white focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5 w-full sm:w-auto">
              <button type="submit" className="flex-1 sm:flex-none justify-center madar-active-pill text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap">
                <Navigation size={14} />{ar ? 'انطلق وحدد' : 'Fly & Lock'}
              </button>
              <button type="button" onClick={handleGps} title="GPS" className="bg-madar-navy hover:bg-madar-card border border-madar-border text-sky-300 px-3 py-2 rounded-xl flex items-center gap-1 text-xs shrink-0">
                <LocateFixed size={15} /><span className="hidden sm:inline">GPS</span>
              </button>
              <button
                type="button"
                onClick={() => { setPickMode((v) => !v); setAutoSpin(false); }}
                title={ar ? 'اضغط على الخريطة لتثبيت الموقع بدقة' : 'Tap map to lock exact coordinates'}
                className={`px-3 py-2 rounded-xl flex items-center gap-1 text-xs border shrink-0 transition ${pickMode ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-bold' : 'bg-madar-navy hover:bg-madar-card border-madar-border text-emerald-300'}`}
              >
                <Crosshair size={15} />
                <span className="hidden xl:inline">{pickMode ? (ar ? 'اضغط الخريطة' : 'Tap map') : (ar ? 'تثبيت بالنقر' : 'Pin')}</span>
              </button>
            </div>
          </form>

          {/* 3D/2D & Manual Camera Controls */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 pb-0.5 sm:pb-0">
            <div className="flex bg-madar-navy border border-madar-border rounded-xl p-0.5 text-[11px] sm:text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => { setViewMode('3d'); setAutoSpin(false); }}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg transition whitespace-nowrap ${viewMode === '3d' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
              >
                <Globe2 size={14} />3D {ar ? 'كرة أرضية' : 'Globe'}
              </button>
              <button
                type="button"
                onClick={() => { setViewMode('2d'); setAutoSpin(false); }}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg transition whitespace-nowrap ${viewMode === '2d' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
              >
                <MapIcon size={14} />2D {ar ? 'مسطح' : 'Flat'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAutoSpin((s) => !s)}
              disabled={viewMode !== '3d' || mapZoom >= 4.2}
              className={`flex items-center gap-1 text-[11px] px-2.5 py-2 rounded-xl border whitespace-nowrap shrink-0 disabled:opacity-40 ${autoSpin ? 'bg-sky-500/25 border-sky-400 text-sky-200' : 'bg-madar-navy hover:bg-madar-card border-madar-border text-slate-300'}`}
              title={ar ? 'تشغيل/إيقاف دوران الكرة الأرضية' : 'Toggle globe auto-rotation'}
            >
              {autoSpin ? <Pause size={13} /> : <Play size={13} />}
              <span>{ar ? 'دوران' : 'Spin'}</span>
            </button>
            <button
              type="button"
              onClick={() => { setAutoSpin(false); setCameraCommand({ type: 'space', ts: Date.now() }); }}
              className="bg-madar-navy hover:bg-madar-card border border-madar-border text-sky-300 text-[11px] sm:text-xs px-2.5 py-2 rounded-xl whitespace-nowrap shrink-0"
            >
              {ar ? 'من الفضاء' : 'Space'}
            </button>
            <button
              type="button"
              onClick={() => { setAutoSpin(false); setCameraCommand({ type: 'parcel', ts: Date.now() }); }}
              className="bg-madar-navy hover:bg-madar-card border border-madar-border text-madar-glow text-[11px] sm:text-xs px-2.5 py-2 rounded-xl whitespace-nowrap shrink-0"
            >
              {ar ? 'للقطعة' : 'Focus'}
            </button>
          </div>
        </div>

        {pickMode && (
          <div className="text-[11px] bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
            <span>{ar ? '🎯 وضع التحديد الدقيق مفعّل: اضغط/المس أي نقطة على صور القمر الصناعي لتحديث الإحداثيات فوراً.' : 'Tap anywhere on the satellite map to lock exact parcel coordinates.'}</span>
            <button type="button" onClick={() => setPickMode(false)} className="text-white underline shrink-0">{ar ? 'إلغاء' : 'Cancel'}</button>
          </div>
        )}

        {coordError && <div className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-1.5">{coordError}</div>}

        {/* Quick Preset Chips — single horizontal scroll on mobile */}
        <div className="flex items-center gap-1.5 text-[11px] overflow-x-auto no-scrollbar sm:flex-wrap">
          <span className="text-slate-400 shrink-0">{ar ? 'مواقع سريعة:' : 'Quick Jump:'}</span>
          {QUICK_LOCATIONS.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => {
                setPickMode(false);
                setAutoSpin(false);
                onJumpToParcel({
                  lat: loc.lat,
                  lng: loc.lng,
                  center_lat: loc.lat,
                  center_lng: loc.lng,
                  area_feddans: loc.feddans,
                  id: loc.id,
                  name: loc.label_en,
                  name_ar: loc.label_ar,
                  isPreset: true,
                });
              }}
              className="bg-madar-navy/80 hover:bg-madar-card border border-madar-border text-sky-200 px-2.5 py-1 rounded-full transition whitespace-nowrap shrink-0"
            >
              {ar ? loc.label_ar : loc.label_en}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Interactive 3D/2D Map + Exact Coordinates Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
        <section className="lg:col-span-8 flex flex-col">
          <div className="relative w-full h-[420px] sm:h-[520px] lg:h-[560px] border border-madar-border rounded-2xl overflow-hidden shadow-orbit-glow">
            <SatelliteMap
              farm={farm}
              zones={zones}
              selectedZone={selectedZone}
              onSelectZone={setSelectedZone}
              drawing={drawing}
              draftPts={draftPts}
              onAddPoint={onAddPoint}
              pickMode={pickMode}
              onPickCoords={handlePickFromMap}
              viewMode={viewMode}
              autoSpin={autoSpin}
              onAutoSpinChange={setAutoSpin}
              cameraCommand={cameraCommand}
              jumpTarget={jumpTarget}
              onZoomStateChange={setMapZoom}
              onLiveCoords={setLiveCoords}
            />

            {/* Floating Dive-to-Parcel CTA when viewing Earth from Space — placed cleanly at bottom so top HUD never collides on mobile! */}
            {mapZoom < 6 && !drawing && !pickMode && (
              <div className="absolute bottom-10 inset-x-10 sm:inset-x-16 flex flex-col items-center gap-1.5 z-10 pointer-events-none">
                <div className="hidden sm:block bg-madar-navy/85 backdrop-blur border border-sky-400/40 text-sky-100 text-[11px] font-semibold px-3 py-1 rounded-full shadow-orbit-glow text-center">
                  {ar ? '🌍 تحكّم كامل باللمس أو الماوس — اسحب للتدوير أو قرّب بالعجلة/إصبعين' : '🌍 Full touch & mouse control — drag to rotate, pinch/scroll to zoom'}
                </div>
                <button
                  type="button"
                  onClick={() => { setAutoSpin(false); setCameraCommand({ type: 'parcel', ts: Date.now() }); }}
                  className="pointer-events-auto madar-active-pill hover:scale-105 transition text-white text-[11px] sm:text-xs font-bold px-4 sm:px-5 py-2 rounded-full shadow-madar-glow flex items-center gap-1.5 max-w-[95%]"
                >
                  <Navigation size={14} className="shrink-0" />
                  <span className="truncate">{ar ? 'انزل إلى حدود الأرض' : 'Dive to Parcel'}</span>
                </button>
              </div>
            )}

            {drawing && (
              <div className="absolute top-12 sm:top-3 inset-x-12 flex justify-center pointer-events-none z-10">
                <div className="bg-sky-600 text-white text-[11px] sm:text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-lg text-center">
                  {ar ? `انقر لتحديد أركان الأرض (${draftPts.length} نقاط)` : `Tap corners (${draftPts.length} pts)`}
                </div>
              </div>
            )}

            {/* Live 6-Decimal Coordinates HUD (pointer-events-none so it NEVER blocks dragging!) */}
            {liveCoords && (
              <div
                dir="ltr"
                className="pointer-events-none absolute top-3 end-3 z-10 bg-madar-navy/88 backdrop-blur border border-sky-500/35 rounded-lg px-2 py-1 text-[10px] sm:text-[11px] font-mono tabular-nums text-sky-200 shadow-lg"
              >
                {liveCoords.lat.toFixed(6)}, {liveCoords.lng.toFixed(6)} · z{liveCoords.zoom}
              </div>
            )}

            {/* Compact NDVI Scale (desktop/tablet) */}
            <div className="hidden sm:block pointer-events-none absolute bottom-10 end-3 bg-madar-navy/90 backdrop-blur border border-madar-border rounded-xl px-3 py-2 text-[10px] w-40 shadow-xl z-10">
              <div className="text-slate-200 font-semibold mb-1">{ar ? 'مؤشر الصحة (NDVI)' : 'NDVI Scale'}</div>
              <div className="h-2 rounded-full bg-gradient-to-r from-red-500 via-yellow-400 to-green-500" />
              <div dir="ltr" className="flex justify-between text-slate-400 mt-1 font-mono"><span>0.0</span><span>0.5</span><span>1.0</span></div>
            </div>

            {/* Active Zone Compact Floating Card (collapsible on mobile so map stays freely draggable!) */}
            {activeZone && mapZoom >= 6 && (
              <div className="absolute bottom-10 start-3 end-3 sm:end-auto sm:max-w-[290px] bg-madar-navy/92 backdrop-blur border border-madar-border rounded-xl p-2.5 text-xs shadow-xl z-10">
                <button
                  type="button"
                  onClick={() => setZoneOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 font-bold text-white"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: activeZone.color_hex }} />
                    <span className="truncate">{ar ? activeZone.label_ar : activeZone.label}</span>
                  </span>
                  <span className="text-[10px] text-sky-300 shrink-0">{zoneOpen ? '−' : '+'}</span>
                </button>
                {zoneOpen && (
                  <div className="mt-1.5 space-y-1">
                    <p className="text-slate-300 text-[11px] leading-snug">{(ar ? activeZone.issues_ar : activeZone.issues_en)?.[0]}</p>
                    <div dir="ltr" className="flex gap-3 text-[11px] text-slate-400 font-mono tabular-nums justify-end sm:justify-start">
                      <span>NDVI: <b className="text-madar-glow">{activeZone.health_metrics?.ndvi}</b></span>
                      <span>NDMI: <b className="text-sky-400">{activeZone.health_metrics?.ndmi}</b></span>
                      <span>{activeZone.health_metrics?.moisture_pct}%</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Focused Right Summary + Precision WGS-84 Coordinates Box */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="madar-panel rounded-2xl p-3.5 sm:p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-bold text-sm sm:text-base text-white break-words">
                  {/^أرض \(|^Plot \(/.test(farm?.name_ar || '') ? (
                    <>{ar ? 'أرض' : 'Plot'} <bdi dir="ltr" className="font-mono text-xs sm:text-sm text-sky-200">({formatSignedCoords(exactLat, exactLng, 6)})</bdi></>
                  ) : (
                    ar ? farm?.name_ar : farm?.name
                  )}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'}</p>
              </div>
              <button type="button" onClick={onOpenWizard} className="shrink-0 flex items-center gap-1 madar-active-pill text-white text-xs font-semibold px-3 py-1.5 rounded-xl">
                <Plus size={14} />{ar ? 'رسم قطعة' : 'Draw'}
              </button>
            </div>

            {/* Exact 6-Decimal WGS-84 Coordinate Lock Card */}
            <div className="bg-madar-navy/90 border border-sky-500/35 rounded-xl p-2.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-sky-300 font-semibold flex items-center gap-1">
                  <MapPin size={12} className="text-madar-glow" />
                  {ar ? 'الإحداثيات الدقيقة (WGS-84 ±11 سم)' : 'Exact Coordinates (WGS-84)'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleCopyCoords}
                    className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-madar-card hover:bg-slate-800 border border-madar-border text-sky-200"
                  >
                    {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    <span>{copied ? (ar ? 'تم النسخ' : 'Copied') : (ar ? 'نسخ' : 'Copy')}</span>
                  </button>
                  <a
                    href={googleMapsUrl(exactLat, exactLng)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300"
                    title={ar ? 'تحقق من تطابق الموقع على خرائط جوجل' : 'Verify on Google Maps'}
                  >
                    <ExternalLink size={10} />
                    <span>{ar ? 'جوجل' : 'Maps'}</span>
                  </a>
                </div>
              </div>
              <div dir="ltr" className="font-mono tabular-nums text-[12px] font-bold text-white tracking-tight text-left">
                {formatSignedCoords(exactLat, exactLng, 6)}
              </div>
              <div dir="ltr" className="font-mono tabular-nums text-[10px] text-slate-400 text-left">
                {formatCoords(exactLat, exactLng, 6)} · {toDms(exactLat, exactLng)}
              </div>
            </div>

            {farms.length > 1 && (
              <select value={farm?.id} onChange={(e) => onSelectFarm(e.target.value)} className="w-full bg-madar-navy border border-madar-border rounded-lg px-3 py-1.5 text-xs text-slate-200">
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {/^أرض \(|^Plot \(/.test(f.name_ar || '') ? `${ar ? 'أرض' : 'Plot'} \u2066(${formatSignedCoords(f.center_lat, f.center_lng, 6)})\u2069` : (ar ? f.name_ar : f.name)} ({f.area_feddans} {ar ? 'ف' : 'fed'})
                  </option>
                ))}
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
          <div className="madar-panel rounded-2xl p-3.5 sm:p-4 space-y-2">
            <div className="text-xs font-semibold text-sky-200">{ar ? 'قطاعات الأرض (اضغط للتحديد)' : 'Parcel Zones'}</div>
            {zones.map((z) => (
              <button
                key={z.code}
                type="button"
                onClick={() => setSelectedZone(z.code)}
                className={`w-full text-start p-2.5 rounded-xl border transition ${selectedZone === z.code ? 'bg-madar-card border-madar-leaf' : 'bg-madar-navy/60 border-madar-border hover:bg-madar-card/80'}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-white min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: z.color_hex }} />
                    <span className="truncate">{ar ? z.label_ar : z.label}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">{z.area_feddans} {ar ? 'ف' : 'fed'}</span>
                </div>
              </button>
            ))}

            <button
              type="button"
              onClick={() => onOpenSection('analytics')}
              className="w-full mt-2 flex items-center justify-center gap-1.5 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-200 text-xs font-semibold py-2.5 rounded-xl transition"
            >
              <BarChart3 size={14} />{ar ? 'افتح قسم التحليلات والتربة الكامل ←' : 'Open Full Analytics Section →'}
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom Telemetry Strip (clear of floating launcher button!) */}
      <div className="madar-panel rounded-2xl px-3.5 sm:px-4 sm:pe-48 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2">
            <Satellite size={16} className="text-sky-400" />
            <div><div className="text-[10px] text-slate-400">{ar ? 'قمر صناعي' : 'Satellite'}</div><b className="text-white">Sentinel-2 L2A</b></div>
          </div>
          <div><div className="text-[10px] text-slate-400">{ar ? 'العرض الحالي' : 'Projection'}</div><b className="text-sky-300">{viewMode === '3d' ? (ar ? 'كرة أرضية 3D' : '3D Globe') : (ar ? 'خريطة مسطحة 2D' : '2D Flat')}</b></div>
          <div><div className="text-[10px] text-slate-400">{ar ? 'المساحة' : 'Area'}</div><b className="text-madar-glow">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'}</b></div>
          <div className="hidden sm:flex items-center gap-1.5">
            <MapPin size={14} className="text-madar-glow" />
            <div>
              <div className="text-[10px] text-slate-400">{ar ? 'الإحداثيات' : 'Coordinates'}</div>
              <b dir="ltr" className="text-white font-mono tabular-nums inline-block">{formatCoords(exactLat, exactLng, 6)}</b>
            </div>
          </div>
        </div>
        <div className="text-madar-glow font-semibold text-xs flex items-center gap-1.5">
          <Sprout size={14} /><span>{t.subtitle}</span>
        </div>
      </div>
    </div>
  );
}
