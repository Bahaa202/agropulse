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
import FloatingMadarAssistant from './components/FloatingMadarAssistant';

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
    <div className="min-h-screen madar-bg text-slate-100 flex flex-col">
      {/* Official Madar Space-Navy Header */}
      <header className="no-print sticky top-0 z-30 bg-[#061124]/92 backdrop-blur-md border-b border-madar-border">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Official Brand Logo + Wordmark */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-orbit-glow shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}madar-logo.png`}
                alt="مدار | MADAR"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-baseline gap-2 leading-none">
                <span className="font-black text-lg text-white">{t.brand}</span>
                <span className="text-madar-glow font-bold text-sm tracking-wider">| {t.brandEn}</span>
              </div>
              <div className="text-[10px] text-sky-300 tracking-[0.14em] font-semibold mt-0.5">{t.tagline} · <span className="tracking-normal text-slate-300">{t.slogan}</span></div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2.5 py-1 rounded-full border text-[11px] ${online ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-sky-500/40 bg-sky-500/10 text-sky-300'}`}>
              ● {online ? t.liveMode : t.demoMode}
            </span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="bg-madar-surface border border-madar-border rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
            >
              {Object.entries(t.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button
              onClick={() => window.print()}
              className="hidden sm:flex items-center gap-1 bg-madar-surface hover:bg-madar-card border border-madar-border rounded-lg px-2.5 py-1.5 text-slate-200"
            >
              <Printer size={13} /><span>{t.printReport}</span>
            </button>
            <button
              onClick={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="flex items-center gap-1 madar-active-pill text-white font-bold rounded-lg px-3 py-1.5"
            >
              <Globe size={13} />{ar ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>

        {/* Sinai Demo & NASA Recognition Ribbon */}
        <div className="border-t border-madar-border/70 bg-gradient-to-r from-[#041d38] via-[#072643] to-[#06322b]">
          <div className="max-w-[1440px] mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 text-sky-100">
              <span className="flex items-center gap-1"><Award size={12} className="text-amber-400" />{t.nasaBadge}</span>
              <span className="hidden md:inline text-slate-500">|</span>
              <span className="hidden md:inline text-emerald-200">{t.sinaiBadge}</span>
            </div>
            <button
              onClick={loadSinai}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1 rounded-full transition"
            >
              <Rocket size={12} />{t.trySinai}
            </button>
          </div>
        </div>

        {/* Glowing Pill Navigation */}
        <nav className="max-w-[1440px] mx-auto px-4 py-2 flex overflow-x-auto custom-scroll gap-1.5 border-t border-madar-border/50">
          {NAV.map(({ id, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${tab === id ? 'madar-active-pill text-white' : 'text-slate-300 hover:bg-madar-card/80 hover:text-white'}`}
            >
              <Icon size={14} /><span>{t.tabs[id]}</span>
            </button>
          ))}
        </nav>
      </header>

      {/* Main Workspace */}
      <main className="no-print flex-1 max-w-[1440px] w-full mx-auto px-4 py-4 pb-20">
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

      {/* Printable Farm Intelligence Report */}
      <section className="hidden print-only p-8 space-y-4">
        <div className="border-b-2 border-emerald-700 pb-3 flex items-center gap-4">
          <img src={`${import.meta.env.BASE_URL}madar-logo.png`} alt="Madar" className="w-16 h-12 object-contain" />
          <div>
            <h1 className="text-2xl font-black text-sky-900">مدار | MADAR — {ar ? 'تقرير ذكاء المزرعة الشامل' : 'Farm Intelligence Report'}</h1>
            <p className="text-xs text-slate-600">{t.tagline} · {t.slogan} · {t.nasaBadge}</p>
          </div>
        </div>
        <div className="print-card p-4 rounded-lg">
          <h2 className="font-bold text-lg">{ar ? farm?.name_ar : farm?.name}</h2>
          <p className="text-sm">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'} · Lat/Lng: {Number(farm?.center_lat || 30.8015).toFixed(4)}, {Number(farm?.center_lng || 32.5117).toFixed(4)} · NDVI: {telemetry?.vegetation?.ndvi_mean} · Well EC: {farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m} dS/m</p>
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

      {/* Global Floating Voice-Enabled AI Assistant */}
      {farm && (
        <FloatingMadarAssistant
          locale={locale}
          farm={farm}
          telemetry={telemetry}
          labReports={labReports}
          role={role}
        />
      )}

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
