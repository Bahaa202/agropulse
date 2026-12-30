import { useEffect, useState } from 'react';
import {
  Map, ShieldAlert, BarChart3, Sprout, Droplets, FileText, Bot, ShoppingBag, Building2,
  Globe, Award, Rocket,
} from 'lucide-react';
import { TEXT } from './i18n';
import { fetchSinaiDemo, fetchTelemetry, probeBackend } from './data/api';
import { buildParcelFromPoint } from './utils/coordinates';
import AtlasView from './components/AtlasView';
import RisksView from './components/RisksView';
import AnalyticsView from './components/AnalyticsView';
import CropsTargetView from './components/CropsTargetView';
import WaterWeedsView from './components/WaterWeedsView';
import DocumentsView from './components/DocumentsView';
import AiAdvisorView from './components/AiAdvisorView';
import MarketplaceView from './components/MarketplaceView';
import PartnersPricingView from './components/PartnersPricingView';
import OnboardingWizard from './components/OnboardingWizard';
import FloatingMadarAssistant from './components/FloatingMadarAssistant';

const NAV = [
  { id: 'atlas', Icon: Map },
  { id: 'risks', Icon: ShieldAlert },
  { id: 'analytics', Icon: BarChart3 },
  { id: 'crops', Icon: Sprout },
  { id: 'water', Icon: Droplets },
  { id: 'docs', Icon: FileText },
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
  const [documents, setDocuments] = useState([]);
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
    setDocuments((demo.lab_reports || []).map((l) => ({
      id: l.id,
      file_name: l.file_name,
      report_type: l.report_type,
      detected_metrics: l.parsed_metrics,
      uploaded_at: l.sample_date,
    })));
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

  const handleJumpToParcel = async (parsed) => {
    if (parsed.id === 'sinai-26-feddan') {
      await loadSinai();
      return;
    }
    const base = parsed.geometry_geojson ? parsed : buildParcelFromPoint(parsed.center_lat ?? parsed.lat, parsed.center_lng ?? parsed.lng, parsed.area_feddans || 20);
    const newFarm = {
      id: parsed.id || `jump-${Date.now()}`,
      slug: parsed.id || `plot-${Date.now()}`,
      name: parsed.name || `Plot (${base.center_lat.toFixed(3)}, ${base.center_lng.toFixed(3)})`,
      name_ar: parsed.name_ar || parsed.name || `قطعة أرض (${base.center_lat.toFixed(3)}, ${base.center_lng.toFixed(3)})`,
      region: 'Egypt',
      status: 'virgin_reclamation',
      area_feddans: base.area_feddans || 20,
      geometry_geojson: base.geometry_geojson,
      center_lat: base.center_lat,
      center_lng: base.center_lng,
      target_crop: 'olive',
      irrigation_system: 'drip',
      well_info: { has_well: true, lab_tested: false, estimated_ec_ds_m: 2.9, estimated_ph: 8.0 },
    };
    setFarms((prev) => [newFarm, ...prev.filter((f) => f.id !== newFarm.id)]);
    setFarm(newFarm);
    const tel = await fetchTelemetry(newFarm);
    setTelemetry(tel);
    setSelectedZone(tel?.soil_zones?.[0]?.code || 'A');
    setTab('atlas');
  };

  const handleCreateFarm = async (newFarm) => {
    setFarms((prev) => [newFarm, ...prev]);
    setFarm(newFarm);
    setDrawing(false);
    setDraftPts([]);
    setTelemetry(await fetchTelemetry(newFarm));
    setTab('atlas');
  };

  const handleAddDocument = (doc) => {
    setDocuments((prev) => [doc, ...prev]);
    if (doc.detected_metrics && Object.keys(doc.detected_metrics).length > 0) {
      setLabReports((prev) => [
        {
          id: doc.id,
          report_type: doc.report_type,
          file_name: doc.file_name,
          lab_name: ar ? 'ملف مرفوع' : 'Uploaded File',
          sample_date: new Date().toISOString().slice(0, 10),
          parsed_metrics: doc.detected_metrics,
        },
        ...prev,
      ]);
      if (doc.detected_metrics.ec_ds_m || doc.detected_metrics.ph) {
        setFarm((f) => ({
          ...f,
          well_info: { ...f.well_info, ...doc.detected_metrics, lab_tested: true },
        }));
      }
    }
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
      {/* Official Madar Header */}
      <header className="no-print sticky top-0 z-30 bg-[#061124]/92 backdrop-blur-md border-b border-madar-border">
        <div className="max-w-[1440px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-9 rounded-xl bg-white p-1 flex items-center justify-center shadow-orbit-glow shrink-0">
              <img src={`${import.meta.env.BASE_URL}madar-logo.png`} alt="مدار | MADAR" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-baseline gap-2 leading-none">
                <span className="font-black text-lg text-white">{t.brand}</span>
                <span className="text-madar-glow font-bold text-xs sm:text-sm tracking-wider">| {t.brandEn}</span>
              </div>
              <div className="text-[10px] text-sky-300 tracking-[0.12em] font-semibold mt-0.5">{t.tagline} · <span className="tracking-normal text-slate-300 hidden sm:inline">{t.slogan}</span></div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2.5 py-1 rounded-full border text-[11px] ${online ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-sky-500/40 bg-sky-500/10 text-sky-300'}`}>
              ● {online ? t.liveMode : t.demoMode}
            </span>
            <select value={role} onChange={(e) => setRole(e.target.value)} className="bg-madar-surface border border-madar-border rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
              {Object.entries(t.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button onClick={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))} className="flex items-center gap-1 madar-active-pill text-white font-bold rounded-lg px-3 py-1.5">
              <Globe size={13} />{ar ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>

        {/* Sinai Demo Ribbon */}
        <div className="border-t border-madar-border/70 bg-gradient-to-r from-[#041d38] via-[#072643] to-[#06322b]">
          <div className="max-w-[1440px] mx-auto px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 text-sky-100">
              <span className="flex items-center gap-1"><Award size={12} className="text-amber-400" />{t.nasaBadge}</span>
              <span className="hidden md:inline text-slate-500">|</span>
              <span className="hidden md:inline text-emerald-200">{t.sinaiBadge}</span>
            </div>
            <button onClick={loadSinai} className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-0.5 rounded-full transition">
              <Rocket size={12} />{t.trySinai}
            </button>
          </div>
        </div>

        {/* 9 Clean Dedicated Sections */}
        <nav className="max-w-[1440px] mx-auto px-3 py-2 flex overflow-x-auto custom-scroll gap-1 border-t border-madar-border/50">
          {NAV.map(({ id, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition ${tab === id ? 'madar-active-pill text-white' : 'text-slate-300 hover:bg-madar-card/80 hover:text-white'}`}
            >
              <Icon size={13} /><span>{t.tabs[id]}</span>
            </button>
          ))}
        </nav>
      </header>

      {/* Main Dedicated Section */}
      <main className="no-print flex-1 max-w-[1440px] w-full mx-auto px-4 py-4 pb-20">
        {farm && tab === 'atlas' && (
          <AtlasView
            locale={locale} t={t} farm={farm} farms={farms} telemetry={telemetry}
            selectedZone={selectedZone} setSelectedZone={setSelectedZone}
            onSelectFarm={handleSelectFarm}
            onOpenWizard={() => setWizardOpen(true)}
            onJumpToParcel={handleJumpToParcel}
            onOpenSection={setTab}
            drawing={drawing} draftPts={draftPts}
            onAddPoint={(pt) => setDraftPts((p) => [...p, pt])}
          />
        )}
        {farm && tab === 'risks' && <RisksView locale={locale} farm={farm} telemetry={telemetry} />}
        {farm && tab === 'analytics' && <AnalyticsView locale={locale} farm={farm} telemetry={telemetry} />}
        {farm && tab === 'crops' && <CropsTargetView locale={locale} t={t} farm={farm} onGoMarket={() => setTab('market')} />}
        {farm && tab === 'water' && (
          <WaterWeedsView
            locale={locale} farm={farm}
            onUpdateWell={(w) => setFarm((f) => ({ ...f, well_info: w }))}
            labReports={labReports}
            onAddLabReport={(rep) => {
              setLabReports((prev) => [rep, ...prev]);
              setDocuments((prev) => [{ id: rep.id, file_name: rep.file_name, report_type: rep.report_type, detected_metrics: rep.parsed_metrics, uploaded_at: rep.sample_date }, ...prev]);
            }}
          />
        )}
        {farm && tab === 'docs' && (
          <DocumentsView
            locale={locale}
            farm={farm}
            telemetry={telemetry}
            documents={documents}
            onAddDocument={handleAddDocument}
            onDeleteDocument={(id) => setDocuments((prev) => prev.filter((d) => d.id !== id))}
            onJumpToCoords={handleJumpToParcel}
          />
        )}
        {farm && tab === 'ai' && (
          <AiAdvisorView
            locale={locale}
            t={t}
            farm={farm}
            telemetry={telemetry}
            labReports={labReports}
            documents={documents}
            onAddDocument={handleAddDocument}
            onDeleteDocument={(id) => setDocuments((prev) => prev.filter((d) => d.id !== id))}
            onJumpToCoords={handleJumpToParcel}
          />
        )}
        {farm && tab === 'market' && <MarketplaceView locale={locale} farm={farm} role={role} />}
        {farm && tab === 'partners' && (
          <PartnersPricingView locale={locale} farm={farm} visits={visits} onPrint={() => setTab('docs')} onExportJson={handleExportJson} />
        )}
      </main>

      {/* Printable PDF Report Layout */}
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
          <p className="text-sm">{farm?.area_feddans} {ar ? 'فدان' : 'feddans'} · {Number(farm?.center_lat || 0).toFixed(5)}°N, {Number(farm?.center_lng || 0).toFixed(5)}°E · NDVI: {telemetry?.vegetation?.ndvi_mean} · NDMI: {telemetry?.vegetation?.ndmi_mean} · EC: {farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m} dS/m</p>
        </div>
        <div className="print-card p-4 rounded-lg">
          <h3 className="font-bold mb-2">{ar ? 'تحليل القطاعات المتباينة' : 'Parcel Zones'}</h3>
          {(telemetry?.soil_zones || []).map((z) => (
            <div key={z.code} className="text-sm py-1 border-b border-slate-200">
              <b>{ar ? z.label_ar : z.label}</b> ({z.area_feddans} fed) — Sand {z.soil_profile?.sand_pct}%, pH {z.soil_profile?.ph}, NDVI {z.health_metrics?.ndvi}, Survival {z.health_metrics?.survival_pct}%
            </div>
          ))}
        </div>
      </section>

      {/* Global Floating Voice-Enabled Madar AI Assistant (auto-jumps map if coordinates pasted!) */}
      {farm && tab !== 'ai' && (
        <FloatingMadarAssistant
          locale={locale}
          farm={farm}
          telemetry={telemetry}
          labReports={labReports}
          role={role}
          onJumpToCoords={handleJumpToParcel}
          documents={documents}
          onAddDocument={handleAddDocument}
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
