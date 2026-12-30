import { useMemo, useState } from 'react';
import { X, MapPin, Sprout, CheckCircle2 } from 'lucide-react';
import { CROPS } from '../data/localEngine';
import {
  buildParcelFromPoint,
  buildParcelFromPolygonLngLat,
  normalizeCoordText,
  parseCoordinatesInput,
  round6,
} from '../utils/coordinates';

export default function OnboardingWizard({ locale, draftPts, onStartDraw, onClearDraw, onCreateFarm, onClose }) {
  const ar = locale === 'ar';
  const [step, setStep] = useState(1);
  const [name, setName] = useState(ar ? 'أرض استصلاح جديدة' : 'New Reclamation Plot');
  const [lat, setLat] = useState('30.801488');
  const [lng, setLng] = useState('32.511731');
  const [pasteBox, setPasteBox] = useState('');
  const [status, setStatus] = useState('virgin_reclamation');
  const [area, setArea] = useState('25');
  const [targetCrop, setTargetCrop] = useState('olive');
  const [historyNote, setHistoryNote] = useState('');
  const [wellTested, setWellTested] = useState(false);
  const [wellEc, setWellEc] = useState('2.8');

  const drawnParcel = useMemo(
    () => (draftPts?.length >= 3 ? buildParcelFromPolygonLngLat(draftPts) : null),
    [draftPts],
  );

  const handlePaste = (val) => {
    setPasteBox(val);
    const parsed = parseCoordinatesInput(val);
    if (parsed) {
      setLat(String(parsed.center_lat.toFixed(6)));
      setLng(String(parsed.center_lng.toFixed(6)));
      if (parsed.mode === 'polygon' && parsed.area_feddans) setArea(String(parsed.area_feddans));
    }
  };

  const submit = () => {
    const cleanLat = Number(normalizeCoordText(lat));
    const cleanLng = Number(normalizeCoordText(lng));
    const fallbackLat = Number.isFinite(cleanLat) && cleanLat >= -90 && cleanLat <= 90 ? cleanLat : 30.801488;
    const fallbackLng = Number.isFinite(cleanLng) && cleanLng >= -180 && cleanLng <= 180 ? cleanLng : 32.511731;
    const parcelArea = Math.max(0.25, Number(normalizeCoordText(area)) || 10);

    const built = drawnParcel || buildParcelFromPoint(fallbackLat, fallbackLng, parcelArea);
    onCreateFarm({
      id: `local-${Date.now()}`,
      slug: `custom-${Date.now()}`,
      name,
      name_ar: name,
      region: 'Egypt',
      status,
      area_feddans: drawnParcel ? drawnParcel.area_feddans : parcelArea,
      geometry_geojson: built.geometry_geojson,
      center_lat: round6(built.center_lat),
      center_lng: round6(built.center_lng),
      target_crop: targetCrop,
      irrigation_system: 'drip',
      crop_history: historyNote ? [{ year: 2026, crop: targetCrop, outcome_ar: historyNote }] : [],
      well_info: { has_well: true, lab_tested: wellTested, ec_ds_m: Number(wellEc) || 2.8, estimated_ec_ds_m: Number(wellEc) || 2.8, ph: 8.0 },
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto p-4 sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-base sm:text-lg text-emerald-400">{ar ? 'إضافة أرض جديدة (3 خطوات بسيطة)' : 'Add New Farm (3 Simple Steps)'}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white"><X size={20} /></button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 mb-5 text-[11px] sm:text-xs">
          {[
            { n: 1, label: ar ? 'الموقع' : 'Location', Icon: MapPin },
            { n: 2, label: ar ? 'بيانات الأرض' : 'Details', Icon: Sprout },
            { n: 3, label: ar ? 'تشغيل التحليل' : 'Launch', Icon: CheckCircle2 },
          ].map(({ n, label, Icon }) => (
            <div key={n} className={`flex-1 flex items-center justify-center sm:justify-start gap-1.5 px-2 sm:px-3 py-2 rounded-lg border ${step === n ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 text-slate-400'}`}>
              <Icon size={14} className="shrink-0" /><span className="truncate">{n}. {label}</span>
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-3 text-sm">
            <div>
              <label className="text-xs text-slate-400">{ar ? 'اسم المزرعة أو القطعة' : 'Farm Name'}</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-sm text-white" />
            </div>
            <div>
              <label className="text-xs text-slate-400">{ar ? 'الصق إحداثيات أو رابط Google Maps (اختياري)' : 'Paste coords or Google Maps link (optional)'}</label>
              <input value={pasteBox} onChange={(e) => handlePaste(e.target.value)} dir="ltr" placeholder="30.801488, 32.511731" className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-xs font-mono text-sky-200" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">{ar ? 'خط العرض (Latitude)' : 'Latitude'}</label>
                <input dir="ltr" value={lat} onChange={(e) => setLat(e.target.value)} disabled={Boolean(drawnParcel)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-xs font-mono text-white disabled:opacity-50" />
              </div>
              <div>
                <label className="text-xs text-slate-400">{ar ? 'خط الطول (Longitude)' : 'Longitude'}</label>
                <input dir="ltr" value={lng} onChange={(e) => setLng(e.target.value)} disabled={Boolean(drawnParcel)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-xs font-mono text-white disabled:opacity-50" />
              </div>
            </div>
            {drawnParcel && (
              <div className="text-[11px] bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 rounded-lg p-2">
                {ar ? `تم حساب المركز والمساحة الجيوديسية تلقائياً: ` : 'Computed geodesic parcel: '}
                <bdi dir="ltr" className="font-mono">{drawnParcel.center_lat.toFixed(6)}, {drawnParcel.center_lng.toFixed(6)}</bdi>
                {ar ? ` · ${drawnParcel.area_feddans} فدان` : ` · ${drawnParcel.area_feddans} feddans`}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="button" onClick={onStartDraw} className="text-xs bg-sky-600/20 text-sky-300 border border-sky-500/40 rounded-lg px-3 py-2 hover:bg-sky-600/30">
                {ar ? `رسم الحدود على الخريطة (${draftPts.length} نقاط)` : `Draw on Map (${draftPts.length} pts)`}
              </button>
              {draftPts.length > 0 && <button type="button" onClick={onClearDraw} className="text-xs text-slate-400 underline">{ar ? 'مسح' : 'Clear'}</button>}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">{ar ? 'حالة الأرض' : 'Land Status'}</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-sm">
                  <option value="virgin_reclamation">{ar ? 'أرض صحراوية جديدة (استصلاح)' : 'Virgin Desert Reclamation'}</option>
                  <option value="active_farm">{ar ? 'مزرعة قائمة' : 'Active Farm'}</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">{ar ? 'المساحة (فدان)' : 'Area (Feddans)'}</label>
                <input type="number" step="0.1" value={drawnParcel ? drawnParcel.area_feddans : area} disabled={Boolean(drawnParcel)} onChange={(e) => setArea(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-sm disabled:opacity-60" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">{ar ? 'المحصول المستهدف' : 'Target Crop'}</label>
                <select value={targetCrop} onChange={(e) => setTargetCrop(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-sm">
                  {CROPS.map((c) => <option key={c.id} value={c.id}>{ar ? c.name_ar : c.name_en}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">{ar ? 'ملوحة البئر EC (dS/m)' : 'Well EC (dS/m)'}</label>
                <input type="number" step="0.1" value={wellEc} onChange={(e) => setWellEc(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-sm" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={wellTested} onChange={(e) => setWellTested(e.target.checked)} />
              {ar ? 'لدي تحليل معملي حقيقي للبئر (معايرة معملية)' : 'I have a lab-tested well report'}
            </label>
            <input placeholder={ar ? 'تاريخ الزراعة السابق (اختياري)' : 'Previous crop history (optional)'} value={historyNote} onChange={(e) => setHistoryNote(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-base sm:text-xs" />
          </div>
        )}

        {step === 3 && (
          <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-4 text-sm space-y-2">
            <div className="font-semibold text-emerald-400">{ar ? 'جاهز لتشغيل التحليل الفوري بدقة WGS-84!' : 'Ready to launch WGS-84 analysis!'}</div>
            <p className="text-slate-300 text-xs">
              {ar ? `المزرعة: ${name} · المساحة: ${drawnParcel ? drawnParcel.area_feddans : area} فدان · المركز: ` : `Farm: ${name} · Area: ${drawnParcel ? drawnParcel.area_feddans : area} fed · `}
              <bdi dir="ltr" className="font-mono text-sky-300">
                {drawnParcel ? `${drawnParcel.center_lat.toFixed(6)}, ${drawnParcel.center_lng.toFixed(6)}` : `${Number(normalizeCoordText(lat) || 30.801488).toFixed(6)}, ${Number(normalizeCoordText(lng) || 32.511731).toFixed(6)}`}
              </bdi>
            </p>
            <p className="text-slate-400 text-xs">{ar ? 'سيتم تقسيم الأرض لقطاعات تربة ورطوبة، وحساب توافق المياه، وترتيب محاصيل السنة الأولى.' : 'Will generate soil/moisture zones, water compatibility, and Year-1 crop ranking.'}</p>
          </div>
        )}

        <div className="flex justify-between mt-5">
          <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1} className="px-4 py-2 text-xs rounded-lg border border-slate-700 text-slate-300 disabled:opacity-40">{ar ? 'السابق' : 'Back'}</button>
          {step < 3 ? (
            <button type="button" onClick={() => setStep((s) => s + 1)} className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white">{ar ? 'التالي' : 'Next'}</button>
          ) : (
            <button type="button" onClick={submit} className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950">{ar ? 'إطلاق التحليل الآن' : 'Launch Analysis'}</button>
          )}
        </div>
      </div>
    </div>
  );
}
