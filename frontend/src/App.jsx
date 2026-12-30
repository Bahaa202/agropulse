import { useEffect, useState } from 'react';
import {
  Map, Sprout, Droplets, Bot, ShoppingBag, Building2,
  Globe, Printer, Award, Rocket,
} from 'lucide-react';
import { TEXT } from './i18n';
import { fetchSinaiDemo, fetchTelemetry, probeBackend } from './data/api';
import AtlasView from './components/AtlasView';
import CropsTargetView from './components/CropsTargetView';
import WaterWeedsView from './components/WaterWeedsView';
import AiAdvisorView from './components/AiAdvisorView';
import MarketplaceView from './components/MarketplaceView';
import PartnersPricingView from './components/PartnersPricingView';
import OnboardingWizard from './components/OnboardingWizard';

const NAV = [
  { id: 'atlas', Icon: Map },
  { id: 'crops', Icon: Sprout },
  { id: 'water', Icon: Droplets },
  { id: 'ai', Icon: Bot },
  { id: 'market', Icon: ShoppingBag },
  { id: 'partners', Icon: Building2 },
];

export default function App() {
  const [locale, setLocale] = useState('ar');
  const [tab, setTab] = useState('atlas');
  const [role, setRole] = useState('farmer');
  const [online, setOnline] = useState(false);
  const [farms, setFarms] = useState([]);
  const [farm, setFarm] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [visits, setVisits] = useState([]);
  const [labReports, setLabReports] = useState([]);
  const [selectedZone, setSelectedZone] = useState('B');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [draftPts, setDraftPts] = useState([]);

  const t = TEXT[locale];
  const ar = locale === 'ar';

  useEffect(() => {
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [locale, ar]);

  const loadSinai = async () => {
    const demo = await fetchSinaiDemo();
    setFarm(demo.farm);
    setFarms((prev) => (prev.some((f) => f.id === demo.farm.id) ? prev : [demo.farm, ...prev]));
    setVisits(demo.visits || []);
    setLabReports(demo.lab_reports || []);
    setSelectedZone('B');
    const tel = await fetchTelemetry(demo.farm);
    setTelemetry(tel);
    setTab('atlas');
  };

  useEffect(() => {
    probeBackend().then((res) => setOnline(Boolean(res.online)));
    loadSinai();
  }, []);

  const handleSelectFarm = async (id) => {
    const next = farms.find((f) => f.id === id);
    if (!next) return;
    setFarm(next);
    setTelemetry(await fetchTelemetry(next));
  };

  const handleCreateFarm = async (newFarm) => {
    setFarms((prev) => [newFarm, ...prev]);
    setFarm(newFarm);
    setDrawing(false);
    setDraftPts([]);
    setTelemetry(await fetchTelemetry(newFarm));
    setTab('atlas');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ generated_at: new Date().toISOString(), farm, telemetry, visits, labReports }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `madar-report-${farm?.slug || 'farm'}.json`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center font-black text-slate-950 text-lg">م</div>
            <div>
              <div className="font-black text-sm sm:text-base leading-tight text-white">{t.brand}</div>
              <div className="text-[11px] text-slate-400">{t.subtitle}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2.5 py-1 rounded-full border text-[11px] ${online ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-sky-500/40 bg-sky-500/10 text-sky-300'}`}>
              ● {online ? t.liveMode : t.demoMode}
            </span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
            >
              {Object.entries(t.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button
              onClick={() => window.print()}
              className="hidden sm:flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
            >
              <Printer size={13} /><span>{ar ? 'تقرير' : 'Report'}</span>
            </button>
            <button
              onClick={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg px-3 py-1.5"
            >
              <Globe size={13} />{ar ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>

        {/* One-Click Sinai Demo & Recognition Strip */}
        <div className="border-t border-slate-800/80 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-emerald-950/80">
          <div className="max-w-[1440px] mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 text-emerald-200">
              <span className="flex items-center gap-1"><Award size={12} className="text-amber-400" />{t.nasaBadge}</span>
              <span className="hidden md:inline text-slate-500">|</span>
              <span className="hidden md:inline text-slate-300">{t.sinaiBadge}</span>
            </div>
            <button
              onClick={loadSinai}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1 rounded-full transition"
            >
              <Rocket size={12} />{t.trySinai}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-[1440px] mx-auto px-4 flex overflow-x-auto custom-scroll gap-1 border-t border-slate-800/60">
          {NAV.map(({ id, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition ${tab === id ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
            >
              <Icon size={15} /><span>{t.tabs[id]}</span>
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 max-w-[1440px] w-full mx-auto px-4 py-4">
        {farm && tab === 'atlas' && (
          <AtlasView
            locale={locale} t={t} farm={farm} farms={farms} telemetry={telemetry}
            selectedZone={selectedZone} setSelectedZone={setSelectedZone}
            onSelectFarm={handleSelectFarm}
            onOpenWizard={() => setWizardOpen(true)}
            drawing={drawing} draftPts={draftPts}
            onAddPoint={(pt) => setDraftPts((p) => [...p, pt])}
          />
        )}
        {farm && tab === 'crops' && (
          <CropsTargetView locale={locale} t={t} farm={farm} onGoMarket={() => setTab('market')} />
        )}
        {farm && tab === 'water' && (
          <WaterWeedsView
            locale={locale} farm={farm}
            onUpdateWell={(w) => setFarm((f) => ({ ...f, well_info: w }))}
            labReports={labReports}
            onAddLabReport={(rep) => setLabReports((prev) => [rep, ...prev])}
          />
        )}
        {farm && tab === 'ai' && (
          <AiAdvisorView locale={locale} t={t} farm={farm} telemetry={telemetry} labReports={labReports} />
        )}
        {farm && tab === 'market' && (
          <MarketplaceView locale={locale} farm={farm} role={role} />
        )}
        {farm && tab === 'partners' && (
          <PartnersPricingView
            locale={locale} farm={farm} visits={visits}
            onPrint={() => window.print()} onExportJson={handleExportJson}
          />
        )}
      </main>

      {/* Printable / Exportable Farm Intelligence Report */}
      <section className="hidden print-only p-8 space-y-4">
        <div className="border-b-2 border-emerald-700 pb-3">
          <h1 className="text-2xl font-black text-emerald-800">{t.brand} — {ar ? 'تقرير ذكاء المزرعة الشامل' : 'Farm Intelligence Report'}</h1>
          <p className="text-sm text-slate-600">{t.nasaBadge} · {t.sinaiBadge}</p>
        </div>
        <div className="print-card p-4 rounded-lg">
          <h2 className="font-bold text-lg">{ar ? farm?.name_ar : farm?.name}</h2>
          <p className="text-sm">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'} · NDVI: {telemetry?.vegetation?.ndvi_mean} · NDMI: {telemetry?.vegetation?.ndmi_mean} · Well EC: {farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m} dS/m</p>
        </div>
        <div className="print-card p-4 rounded-lg">
          <h3 className="font-bold mb-2">{ar ? 'تحليل القطاعات المتباينة' : 'Parcel Zones'}</h3>
          {(telemetry?.soil_zones || []).map((z) => (
            <div key={z.code} className="text-sm py-1 border-b border-slate-200">
              <b>{ar ? z.label_ar : z.label}</b> ({z.area_feddans} fed) — Sand {z.soil_profile?.sand_pct}%, pH {z.soil_profile?.ph}, NDVI {z.health_metrics?.ndvi}
            </div>
          ))}
        </div>
      </section>

      {wizardOpen && (
        <OnboardingWizard
          locale={locale}
          draftPts={draftPts}
          onStartDraw={() => { setDrawing(true); setWizardOpen(false); setTab('atlas'); }}
          onClearDraw={() => { setDraftPts([]); setDrawing(false); }}
          onCreateFarm={handleCreateFarm}
          onClose={() => setWizardOpen(false)}
        />
      )}
    </div>
  );
}
