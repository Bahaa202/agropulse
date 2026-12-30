import { useEffect, useState } from 'react';
import { Sprout, Target, ShoppingBag, Droplets } from 'lucide-react';
import { getTargetCropPlan, rankCrops } from '../data/api';
import { CROPS } from '../data/localEngine';

export default function CropsTargetView({ locale, t, farm, onGoMarket }) {
  const ar = locale === 'ar';
  const ec = Number(farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);
  const [ranked, setRanked] = useState([]);
  const [targetId, setTargetId] = useState(farm?.target_crop || 'peanut');
  const [plan, setPlan] = useState(null);

  useEffect(() => {
    rankCrops(ec).then(setRanked);
  }, [ec]);

  useEffect(() => {
    getTargetCropPlan(targetId, farm?.area_feddans || 26, ec).then(setPlan);
  }, [targetId, farm?.area_feddans, ec]);

  const badgeColor = (cls) =>
    cls === 'High' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      : cls === 'Moderate' ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : cls === 'Marginal' ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
      : 'bg-rose-500/20 text-rose-300 border-rose-500/40';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section className="xl:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-emerald-400 font-bold">
          <Sprout size={18} />
          <h3>{ar ? `أفضل محاصيل السنة الأولى (عند ملوحة EC ${ec})` : `Year-1 Ranked Crops (EC ${ec} dS/m)`}</h3>
        </div>
        <p className="text-xs text-slate-400">{ar ? 'انقر على أي محصول لتفعيل "وضع المحصول المستهدف" وحساب خطة تكييف التربة.' : 'Click any crop to launch Target Crop Mode soil conditioning.'}</p>
        <div className="space-y-2 max-h-[540px] overflow-y-auto custom-scroll pe-1">
          {ranked.map((c) => (
            <button
              key={c.crop_id}
              onClick={() => setTargetId(c.crop_id)}
              className={`w-full text-start p-3 rounded-xl border transition ${targetId === c.crop_id ? 'border-emerald-400 bg-slate-800' : 'border-slate-800 bg-slate-800/40 hover:bg-slate-800'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-white">{ar ? c.name_ar : c.name_en}</span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full border ${badgeColor(c.class)}`}>{c.score}% · {ar ? c.class_ar : c.class}</span>
              </div>
              <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden my-2">
                <div className="h-full bg-emerald-500" style={{ width: `${c.score}%` }} />
              </div>
              <div className="text-[11px] text-slate-400 flex justify-between">
                <span>{ar ? `الدورة: ${c.cycle_months} شهور` : `Cycle: ${c.cycle_months}m`}</span>
                <span>{ar ? `حد الملوحة: ${c.water_max_ec ?? c.max_ec} dS/m` : `Max EC: ${c.water_max_ec ?? c.max_ec}`}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="xl:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold">
            <Target size={18} />
            <h3>{ar ? 'وضع المحصول المستهدف (Target Crop Mode)' : 'Target Crop Conditioning Mode'}</h3>
          </div>
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm">
            {CROPS.map((c) => <option key={c.id} value={c.id}>{ar ? c.name_ar : c.name_en}</option>)}
          </select>
        </div>

        {plan && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3">
                <div className="text-slate-400">{ar ? 'الاحتياج السمادي (NPK/فدان)' : 'NPK per Feddan'}</div>
                <div className="font-bold text-sm text-white mt-1">N {plan.npk_per_feddan_kg.N} · P {plan.npk_per_feddan_kg.P2O5} · K {plan.npk_per_feddan_kg.K2O}</div>
              </div>
              <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3">
                <div className="text-slate-400">{ar ? 'البدائل التجارية (فدان/موسم)' : 'Commercial Equivalents'}</div>
                <div className="font-semibold text-[11px] text-emerald-300 mt-1">
                  {ar ? `سلفات نشادر ${plan.commercial_equivalents_per_feddan.ammonium_sulfate_20_6_kg} كجم · فوسفوريك ${plan.commercial_equivalents_per_feddan.phosphoric_acid_85_l} لتر · بوتاسيوم ${plan.commercial_equivalents_per_feddan.potassium_sulfate_50_kg} كجم`
                    : `AS ${plan.commercial_equivalents_per_feddan.ammonium_sulfate_20_6_kg}kg · H3PO4 ${plan.commercial_equivalents_per_feddan.phosphoric_acid_85_l}L · SOP ${plan.commercial_equivalents_per_feddan.potassium_sulfate_50_kg}kg`}
                </div>
              </div>
              <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3">
                <div className="flex items-center gap-1 text-sky-400"><Droplets size={13} />{ar ? 'جدول الري FAO-56' : 'FAO-56 Irrigation'}</div>
                <div className="font-bold text-sm text-white mt-1">{plan.irrigation_schedule.daily_m3_per_feddan} {ar ? 'م³/ف/يوم' : 'm³/fed/d'}</div>
                <div className="text-[10px] text-slate-400">{ar ? `معامل غسيل ${plan.irrigation_schedule.leaching_fraction_pct}% · الإجمالي ${plan.irrigation_schedule.total_parcel_m3_day} م³/يوم` : `Leaching ${plan.irrigation_schedule.leaching_fraction_pct}%`}</div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-xs text-slate-300 mb-2">{ar ? `نسب معالجة وتأهيل التربة لـ ${farm?.area_feddans || 26} فدان` : 'Soil Conditioning Amendments'}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {plan.amendments.map((a, idx) => (
                  <div key={idx} className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 text-xs">
                    <div className="font-bold text-white">{a.item_ar || a.item_en}</div>
                    <div className="text-emerald-400 font-semibold mt-0.5">{a.rate_per_feddan} · ({ar ? 'الإجمالي:' : 'Total:'} {a.total_for_parcel})</div>
                    <p className="text-slate-400 mt-1 text-[11px]">{a.reason_ar}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-xs text-slate-300 mb-2">{ar ? 'الجدول الأسبوعي للتسميد (4 أسابيع)' : '4-Week Fertigation Cycle'}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {plan.weekly_schedule.map((w) => (
                  <div key={w.week} className="bg-slate-800/40 border border-slate-800 rounded-xl p-2.5 text-xs">
                    <div className="font-bold text-emerald-300">{w.week} — {w.stage_ar}</div>
                    <div className="text-slate-300 text-[11px] mt-0.5">{w.action_ar}</div>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={onGoMarket}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm px-5 py-2.5 rounded-xl"
            >
              <ShoppingBag size={16} />{t.orderBundle}
            </button>

            {/* Smart Crop Rotation, Water Balance & Year-1 Savings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-800 text-xs">
              <div className="bg-slate-800/50 border border-emerald-500/30 rounded-xl p-3 space-y-1.5">
                <div className="font-bold text-emerald-300">{ar ? '🔄 الدورة الزراعية الذكية (كسر الحشائش + تثبيت أزوت)' : 'Smart Crop Rotation'}</div>
                <p className="text-[11px] text-slate-300">
                  {ar
                    ? 'الموسم 1: شعير/برسيم مصري (كسر دورة الزمير البري + تثبيت +25 كجم أزوت/فدان) ← الموسم 2: زيتون/جوجوبا في القطاعات ب ود ← الموسم 3: بقوليات/سمسم في الفراغات.'
                    : 'Season 1: Barley/Berseem (+25 kg N/fed credit, breaks wild oat) → Season 2: Olive/Jojoba on stressed Zones B & D → Season 3: Sesame/Legume intercrop.'}
                </p>
              </div>
              <div className="bg-slate-800/50 border border-amber-500/30 rounded-xl p-3 space-y-1.5">
                <div className="font-bold text-amber-300">{ar ? '💰 وفر السنة الأولى وميزان المياه' : 'Year-1 Savings & Water Balance'}</div>
                <p className="text-[11px] text-slate-300">
                  {ar
                    ? `استبدال التسميد العشوائي بخطة مدار للقطاعات يوفّر تقريباً ${Math.round((farm?.area_feddans || 26) * 2400).toLocaleString()}–${Math.round((farm?.area_feddans || 26) * 3800).toLocaleString()} ج.م/سنة (25%–40% خفض هدر أسمدة ومياه).`
                    : `Zone-targeted conditioning saves est. ${Math.round((farm?.area_feddans || 26) * 2400).toLocaleString()}–${Math.round((farm?.area_feddans || 26) * 3800).toLocaleString()} EGP/yr (25–40% input savings).`}
                </p>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
