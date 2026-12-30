import { useEffect, useState } from 'react';
import { Building2, Calculator, ClipboardList, Printer, Download } from 'lucide-react';
import { calculatePricing, fetchPartnerPortfolio } from '../data/api';
import { CROPS } from '../data/localEngine';

export default function PartnersPricingView({ locale, farm, visits, onPrint, onExportJson }) {
  const ar = locale === 'ar';
  const [portfolio, setPortfolio] = useState({ portfolio: [], summary: {} });
  const [feddans, setFeddans] = useState(farm?.area_feddans || 26);
  const [cropId, setCropId] = useState(farm?.target_crop || 'olive');
  const [sharePct, setSharePct] = useState(20);
  const [pricing, setPricing] = useState(null);

  useEffect(() => {
    fetchPartnerPortfolio().then(setPortfolio);
  }, []);

  useEffect(() => {
    calculatePricing(feddans, cropId, sharePct / 100).then(setPricing);
  }, [feddans, cropId, sharePct]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Exact Tiered Seasonal Pricing Engine (EGP) */}
        <section className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-2 text-emerald-400 font-bold">
            <Calculator size={18} />
            <h3>{ar ? 'حاسبة التسعير الموسمي والسنوي (بالجنيه المصري)' : 'Tiered Seasonal SaaS Pricing Engine (EGP)'}</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400">{ar ? 'المساحة (فدان)' : 'Area (Feddans)'}</label>
              <input type="number" min="1" value={feddans} onChange={(e) => setFeddans(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white" />
            </div>
            <div>
              <label className="text-slate-400">{ar ? 'المحصول (كشف الدورة تلقائياً)' : 'Crop (Auto Cycle)'}</label>
              <select value={cropId} onChange={(e) => setCropId(e.target.value)} className="w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2">
                {CROPS.map((c) => <option key={c.id} value={c.id}>{ar ? c.name_ar : c.name_en} ({c.cycle_months}m)</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-400">{ar ? `عمولة الشريك (${sharePct}%)` : `Reseller Share (${sharePct}%)`}</label>
              <input type="range" min="15" max="25" value={sharePct} onChange={(e) => setSharePct(Number(e.target.value))} className="w-full mt-3 accent-emerald-500" />
            </div>
          </div>

          {pricing && (
            <div className="bg-slate-800/70 border border-emerald-500/30 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="font-bold text-emerald-400">{pricing.tier} {pricing.custom_quote ? (ar ? '(تعاقد مخصص)' : '(Custom)') : ''}</span>
                <span className="text-xs bg-sky-500/15 text-sky-300 px-2.5 py-0.5 rounded-full">{ar ? (pricing.cycle_label_ar || `${pricing.cycle_months} شهور`) : (pricing.cycle_label_en || `${pricing.cycle_months}-month cycle`)}</span>
              </div>
              <div className="text-2xl font-black text-white">
                {pricing.estimated_annual_egp.toLocaleString()} {ar ? 'ج.م / سنوياً' : 'EGP / yr'}
              </div>
              <div className="text-xs text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                <span>{ar ? `اشتراك الدورة (${pricing.cycle_months} شهور):` : 'Cycle price:'} <b>{pricing.estimated_cycle_egp.toLocaleString()} EGP</b></span>
                <span>{ar ? 'تكلفة الفدان سنوياً:' : 'Per feddan:'} <b>{pricing.per_feddan_annual_egp.toLocaleString()} EGP</b></span>
                <span className="text-amber-300">{ar ? `عائد الشريك B2B2C:` : 'Partner rev-share:'} <b>{pricing.partner_commission_annual_egp.toLocaleString()} EGP</b></span>
              </div>
            </div>
          )}

          <div className="overflow-x-auto text-[11px]">
            <table className="w-full text-start border-collapse">
              <thead><tr className="text-slate-400 border-b border-slate-700"><th className="py-1.5 text-start">{ar ? 'الفئة' : 'Tier'}</th><th className="text-start">{ar ? 'المساحة' : 'Acreage'}</th><th className="text-end">{ar ? 'النطاق السنوي (ج.م)' : 'Annual Band (EGP)'}</th></tr></thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                <tr><td className="py-1.5">Starter</td><td>10–50 {ar ? 'فدان' : 'fed'}</td><td className="text-end">15,000 – 35,000</td></tr>
                <tr><td className="py-1.5">Mid-Size</td><td>50–100 {ar ? 'فدان' : 'fed'}</td><td className="text-end">50,000 – 75,000</td></tr>
                <tr><td className="py-1.5">Commercial</td><td>100–500 {ar ? 'فدان' : 'fed'}</td><td className="text-end">100,000 – 150,000</td></tr>
                <tr><td className="py-1.5">Large</td><td>500–1,000 {ar ? 'فدان' : 'fed'}</td><td className="text-end">200,000 – 350,000</td></tr>
                <tr><td className="py-1.5">Mega Enterprise</td><td>+1,000 {ar ? 'فدان' : 'fed'}</td><td className="text-end">500,000 – 1,000,000+</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* B2B2C Multi-Farm Partner Portfolio */}
        <section className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sky-400 font-bold">
              <Building2 size={18} />
              <h3>{ar ? 'لوحة شركاء B2B2C (إدارة 15–500 مزرعة)' : 'B2B2C Partner Portfolio'}</h3>
            </div>
            <span className="text-[11px] bg-amber-500/15 text-amber-300 px-2.5 py-0.5 rounded-full">{ar ? 'عمولة 15%–25%' : '15%–25% rev-share'}</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="bg-slate-800/70 rounded-xl p-3"><div className="text-lg font-black text-white">{portfolio.summary.managed_farms || 0}</div><div className="text-slate-400">{ar ? 'مزارع مُدارة' : 'Farms'}</div></div>
            <div className="bg-slate-800/70 rounded-xl p-3"><div className="text-lg font-black text-emerald-400">{portfolio.summary.total_feddans || 0}</div><div className="text-slate-400">{ar ? 'إجمالي الأفدنة' : 'Feddans'}</div></div>
            <div className="bg-slate-800/70 rounded-xl p-3"><div className="text-lg font-black text-amber-300">{Number(portfolio.summary.partner_commission_egp || 0).toLocaleString()}</div><div className="text-slate-400">{ar ? 'عائد الشريك (ج.م)' : 'Rev-Share EGP'}</div></div>
          </div>

          <div className="space-y-2 text-xs">
            {portfolio.portfolio.map((row) => (
              <div key={row.id || row.farm_id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">{ar ? row.farm_name_ar || row.name_ar : row.farm_name || row.name}</div>
                  <div className="text-slate-400">{row.area_feddans} {ar ? 'فدان' : 'fed'} · {row.tier} · {Math.round(Number(row.reseller_share_pct) * 100)}%</div>
                </div>
                <div className="text-end">
                  <div className="text-emerald-400 font-bold">{Number(row.commission_egp).toLocaleString()} {ar ? 'ج.م' : 'EGP'}</div>
                  <div className="text-[10px] text-slate-500">{Number(row.annual_price_egp).toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
            <button onClick={onPrint} className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-xl"><Printer size={14} />{ar ? 'طباعة التقرير الشامل (PDF)' : 'Print Intelligence Report'}</button>
            <button onClick={onExportJson} className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-4 py-2 rounded-xl"><Download size={14} />{ar ? 'تصدير JSON' : 'Export JSON'}</button>
          </div>
        </section>
      </div>

      {/* Field Visits Log */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
        <div className="flex items-center gap-2 font-bold text-slate-200"><ClipboardList size={16} className="text-emerald-400" />{ar ? 'سجل الزيارات الميدانية للمزرعة' : 'Field Visits Log'}</div>
        {(visits || []).map((v) => (
          <div key={v.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 flex flex-wrap justify-between gap-2">
            <div>
              <div className="font-bold text-white">{v.purpose} — {v.agronomist_name}</div>
              <div className="text-slate-300 mt-0.5">{v.notes}</div>
              <div className="text-emerald-300 mt-0.5">{v.recommendations}</div>
            </div>
            <div className="text-end text-slate-400">
              <div>NDVI: {v.ndvi_snapshot} · NDMI: {v.ndmi_snapshot}</div>
              <div className="mt-1 px-2 py-0.5 inline-block rounded bg-emerald-500/15 text-emerald-300">
                {ar ? (v.status === 'done' ? 'مكتملة' : v.status === 'scheduled' ? 'مجدولة' : v.status === 'cancelled' ? 'ملغاة' : v.status) : v.status}
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
