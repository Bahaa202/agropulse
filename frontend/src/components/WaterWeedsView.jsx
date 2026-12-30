import { useEffect, useState } from 'react';
import { Droplets, Upload, ShieldAlert, Bug } from 'lucide-react';
import { evaluateGroundwater, getWeedsGuide } from '../data/api';
import { CROPS } from '../data/localEngine';

export default function WaterWeedsView({ locale, farm, onUpdateWell, labReports, onAddLabReport }) {
  const ar = locale === 'ar';
  const well = farm?.well_info || {};
  const [ec, setEc] = useState(well.ec_ds_m ?? well.estimated_ec_ds_m ?? 3.4);
  const [ph, setPh] = useState(well.ph ?? well.estimated_ph ?? 8.1);
  const [cropId, setCropId] = useState(farm?.target_crop || 'olive');
  const [labTested, setLabTested] = useState(Boolean(well.lab_tested));
  const [result, setResult] = useState(null);
  const [weeds, setWeeds] = useState([]);

  useEffect(() => {
    evaluateGroundwater({ ec_ds_m: Number(ec), ph: Number(ph), lab_tested: labTested }, cropId).then(setResult);
  }, [ec, ph, labTested, cropId]);

  useEffect(() => {
    getWeedsGuide(cropId).then(setWeeds);
  }, [cropId]);

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLabTested(true);
    onAddLabReport({
      id: `lab-${Date.now()}`,
      report_type: 'water',
      file_name: file.name,
      lab_name: ar ? 'تقرير معملي مرفوع' : 'Uploaded Lab Report',
      sample_date: new Date().toISOString().slice(0, 10),
      parsed_metrics: { ec_ds_m: Number(ec), ph: Number(ph), tds_ppm: Math.round(Number(ec) * 640) },
    });
    onUpdateWell({ ...well, ec_ds_m: Number(ec), ph: Number(ph), lab_tested: true });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sky-400 font-bold">
            <Droplets size={18} />
            <h3>{ar ? 'توافق مياه البئر الجوفي وخطة العلاج' : 'Groundwater Compatibility & Treatment'}</h3>
          </div>
          <span className={`text-[11px] px-2.5 py-1 rounded-full border ${labTested ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' : 'border-amber-500/40 bg-amber-500/15 text-amber-300'}`}>
            {labTested ? (ar ? 'معايرة معملية' : 'Lab-Calibrated') : (ar ? 'تقدير أولي' : 'Estimated')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-slate-400">{ar ? 'الملوحة EC (dS/m)' : 'Salinity EC (dS/m)'}</label>
            <input type="number" step="0.1" value={ec} onChange={(e) => { setEc(e.target.value); onUpdateWell({ ...well, ec_ds_m: Number(e.target.value), ph: Number(ph), lab_tested: labTested }); }} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white" />
          </div>
          <div>
            <label className="text-slate-400">{ar ? 'الحموضة pH' : 'pH'}</label>
            <input type="number" step="0.1" value={ph} onChange={(e) => { setPh(e.target.value); onUpdateWell({ ...well, ec_ds_m: Number(ec), ph: Number(e.target.value), lab_tested: labTested }); }} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white" />
          </div>
          <div>
            <label className="text-slate-400">{ar ? 'المحصول المستهدف' : 'Target Crop'}</label>
            <select value={cropId} onChange={(e) => setCropId(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
              {CROPS.map((c) => <option key={c.id} value={c.id}>{ar ? c.name_ar : c.name_en}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center justify-center gap-2 border border-dashed border-slate-600 hover:border-sky-400 rounded-xl p-3 text-xs text-slate-300 cursor-pointer transition">
          <Upload size={15} className="text-sky-400" />
          <span>{ar ? 'رفع تحليل مياه أو تربة (PDF / CSV / صورة) لتفعيل المعايرة المعملية' : 'Upload Soil/Water Lab Report (PDF/CSV/Image)'}</span>
          <input type="file" accept=".pdf,.csv,.png,.jpg,.jpeg" onChange={handleUpload} className="hidden" />
        </label>

        {result && (
          <div className="space-y-3">
            <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">{ar ? `درجة التوافق مع ${result.crop_name_ar}` : 'Crop Compatibility'}</div>
                <div className="text-base font-bold text-white mt-0.5">{ar ? result.compatibility_ar : result.compatibility_en}</div>
                <div className="text-[11px] text-slate-400 mt-1">TDS: ~{result.metrics.tds_ppm} ppm · {ar ? `معامل غسيل: ${result.leaching_fraction_pct}%` : `Leaching: ${result.leaching_fraction_pct}%`}</div>
              </div>
              <div className={`text-2xl font-black px-4 py-2 rounded-xl ${result.compatibility_score >= 70 ? 'bg-emerald-500/20 text-emerald-300' : result.compatibility_score >= 45 ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300'}`}>
                {result.compatibility_score}%
              </div>
            </div>

            <div className="space-y-2">
              {result.treatments.map((tx, i) => (
                <div key={i} className="bg-slate-800/40 border border-slate-700 rounded-xl p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1"><ShieldAlert size={14} />{tx.title_ar || tx.title_en}</div>
                  <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px]">
                    {(tx.actions_ar || tx.actions_en || []).map((a, j) => <li key={j}>{a}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {labReports?.length > 0 && (
          <div className="text-[11px] text-slate-400 pt-1">
            <div className="font-semibold text-slate-300 mb-1">{ar ? 'التقارير المرفوعة:' : 'Uploaded Lab Reports:'}</div>
            {labReports.map((l) => <div key={l.id}>• {l.file_name} — {l.sample_date}</div>)}
          </div>
        )}
      </section>

      <section className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-orange-400 font-bold">
          <Bug size={18} />
          <h3>{ar ? 'دليل التعرف ومكافحة الحشائش الصحراوية الغازية' : 'Desert Reclamation Invasive Weed Control'}</h3>
        </div>
        <div className="space-y-2.5 max-h-[580px] overflow-y-auto custom-scroll pe-1">
          {weeds.map((w) => (
            <div key={w.id} className="bg-slate-800/50 border border-slate-700/80 rounded-xl p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{ar ? w.name_ar : w.name_en}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${w.severity === 'high' ? 'bg-rose-500/20 text-rose-300' : w.severity === 'medium' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {w.severity === 'high' ? (ar ? 'خطورة عالية' : 'High') : w.severity === 'medium' ? (ar ? 'متوسطة' : 'Medium') : (ar ? 'منخفضة' : 'Low')}
                </span>
              </div>
              <p className="text-slate-300 text-[11px]"><b>{ar ? 'التشخيص:' : 'ID:'}</b> {w.id_ar || w.identification_ar}</p>
              <p className="text-slate-300 text-[11px]"><b>{ar ? 'ميكانيكياً:' : 'Mechanical:'}</b> {w.mech_ar || w.mechanical_ar}</p>
              <p className="text-slate-300 text-[11px]"><b>{ar ? 'زراعياً:' : 'Cultural:'}</b> {w.cult_ar || w.cultural_ar}</p>
              <p className="text-emerald-300 text-[11px]"><b>{ar ? 'المبيد المقترح:' : 'Targeted Active:'}</b> {w.chem_ar || w.chemical_class_ar}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
