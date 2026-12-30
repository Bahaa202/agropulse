import { useCallback, useEffect, useState } from 'react';
import {
  Map, ShieldAlert, BarChart3, Sprout, Droplets, FileText, Bot, ShoppingBag, Building2,
  Globe, Award, Rocket, Menu, X, FileDown, CloudRain, Sparkles,
} from 'lucide-react';
import { TEXT } from './i18n';
import { fetchSinaiDemo, fetchTelemetry, probeBackend } from './data/api';
import {
  buildParcelFromPoint,
  findZoneAtPoint,
  isPointInsideFarm,
  round6,
  shiftParcelGeometry,
} from './utils/coordinates';
import { fetchLiveWeather } from './utils/weather';
import { printPdfReport } from './utils/reports';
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
import PrintReportSheet from './components/PrintReportSheet';

const NAV_GROUPS = [
  {
    id: 'monitor',
    title_ar: 'الرصد والخرائط',
    title_en: 'Monitoring & GIS',
    items: [
      { id: 'atlas', Icon: Map },
      { id: 'risks', Icon: ShieldAlert },
      { id: 'analytics', Icon: BarChart3 },
    ],
  },
  {
    id: 'decision',
    title_ar: 'الذكاء والقرار',
    title_en: 'Agronomy & AI',
    items: [
      { id: 'ai', Icon: Bot },
      { id: 'crops', Icon: Sprout },
      { id: 'water', Icon: Droplets },
    ],
  },
  {
    id: 'business',
    title_ar: 'التقارير والأعمال',
    title_en: 'Reports & Business',
    items: [
      { id: 'docs', Icon: FileText },
      { id: 'market', Icon: ShoppingBag },
      { id: 'partners', Icon: Building2 },
    ],
  },
];

export default function App() {
  const [locale, setLocale] = useState('ar');
  const [tab, setTab] = useState('atlas');
  const [role, setRole] = useState('farmer');
  const [online, setOnline] = useState(false);
  const [farms, setFarms] = useState([]);
  const [farm, setFarm] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [visits, setVisits] = useState([]);
  const [labReports, setLabReports] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedZone, setSelectedZone] = useState('B');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [draftPts, setDraftPts] = useState([]);
  const [jumpTarget, setJumpTarget] = useState(null);
  const [viewMode, setViewMode] = useState('3d');
  const [mapLayer, setMapLayer] = useState('zones');
  const [cameraCommand, setCameraCommand] = useState(null);
  const [inspectedPoint, setInspectedPoint] = useState(null);
  const [drawerOpenTrigger, setDrawerOpenTrigger] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionToast, setActionToast] = useState('');

  const t = TEXT[locale];
  const ar = locale === 'ar';

  const notifyAction = useCallback((msg) => {
    setActionToast(msg);
    window.clearTimeout(window.__madarToastTimer);
    window.__madarToastTimer = window.setTimeout(() => setActionToast(''), 4200);
  }, []);

  useEffect(() => {
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [locale, ar]);

  const loadWeather = useCallback(async (lat, lng, force = false) => {
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return;
    setWeatherLoading(true);
    const data = await fetchLiveWeather(lat, lng, force);
    setWeather(data);
    setWeatherLoading(false);
  }, []);

  useEffect(() => {
    if (farm?.center_lat && farm?.center_lng) {
      loadWeather(farm.center_lat, farm.center_lng, false);
    }
  }, [farm?.center_lat, farm?.center_lng, loadWeather]);

  const loadSinai = async ({ fly = false } = {}) => {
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
    setInspectedPoint(null);
    const tel = await fetchTelemetry(demo.farm);
    setTelemetry(tel);
    setTab('atlas');
    setMobileMenuOpen(false);
    if (fly) {
      setJumpTarget({
        center_lat: demo.farm.center_lat,
        center_lng: demo.farm.center_lng,
        geometry_geojson: demo.farm.geometry_geojson,
        mode: 'polygon',
        ts: Date.now(),
      });
    }
  };

  useEffect(() => {
    probeBackend().then((res) => setOnline(Boolean(res.online)));
    loadSinai({ fly: false });
  }, []);

  const handleSelectFarm = async (id) => {
    const next = farms.find((f) => f.id === id);
    if (!next) return;
    setFarm(next);
    setInspectedPoint(null);
    setTelemetry(await fetchTelemetry(next));
    setJumpTarget({
      center_lat: next.center_lat,
      center_lng: next.center_lng,
      geometry_geojson: next.geometry_geojson,
      mode: 'polygon',
      ts: Date.now(),
    });
  };

  const handleJumpToParcel = async (parsed) => {
    if (parsed.id === 'sinai-26-feddan') {
      await loadSinai({ fly: true });
      return;
    }
    const base = parsed.geometry_geojson
      ? parsed
      : buildParcelFromPoint(parsed.center_lat ?? parsed.lat, parsed.center_lng ?? parsed.lng, parsed.area_feddans || 20);
    const cLat = round6(base.center_lat);
    const cLng = round6(base.center_lng);
    const newFarm = {
      id: parsed.id || `jump-${Date.now()}`,
      slug: parsed.id || `plot-${Date.now()}`,
      name: parsed.name || `Plot (${cLat.toFixed(6)}, ${cLng.toFixed(6)})`,
      name_ar: parsed.name_ar || parsed.name || `أرض \u2066(${cLat.toFixed(6)}, ${cLng.toFixed(6)})\u2069`,
      region: 'Egypt',
      status: 'virgin_reclamation',
      area_feddans: base.area_feddans || 20,
      geometry_geojson: base.geometry_geojson,
      center_lat: cLat,
      center_lng: cLng,
      target_crop: 'olive',
      irrigation_system: 'drip',
      well_info: { has_well: true, lab_tested: false, estimated_ec_ds_m: 2.9, estimated_ph: 8.0 },
    };
    setFarms((prev) => [newFarm, ...prev.filter((f) => f.id !== newFarm.id)]);
    setFarm(newFarm);
    setInspectedPoint(null);
    setTab('atlas');
    setJumpTarget({
      center_lat: cLat,
      center_lng: cLng,
      geometry_geojson: base.geometry_geojson,
      mode: base.mode === 'polygon' ? 'polygon' : 'point',
      ts: Date.now(),
    });
    const tel = await fetchTelemetry(newFarm);
    setTelemetry(tel);
    setSelectedZone(tel?.soil_zones?.[0]?.code || 'A');
  };

  const handlePickExactCoords = async (lat, lng) => {
    if (!farm) return;
    const cLat = round6(lat);
    const cLng = round6(lng);
    const shiftedGeom = shiftParcelGeometry(farm.geometry_geojson, farm.center_lat, farm.center_lng, cLat, cLng);
    const isCustomLabel = /^قطعة أرض|^أرض \(|^Plot \(/.test(farm.name_ar || '');
    const updated = {
      ...farm,
      center_lat: cLat,
      center_lng: cLng,
      geometry_geojson: shiftedGeom,
      name: isCustomLabel ? `Plot (${cLat.toFixed(6)}, ${cLng.toFixed(6)})` : farm.name,
      name_ar: isCustomLabel ? `أرض (${cLat.toFixed(6)}, ${cLng.toFixed(6)})` : farm.name_ar,
    };
    setFarm(updated);
    setFarms((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    setInspectedPoint(null);
    const tel = await fetchTelemetry(updated);
    setTelemetry(tel);
  };

  // STRICT tenant / neighbor privacy check whenever user taps ANY point on the map
  const handleInspectPoint = (lat, lng) => {
    if (!farm) return null;
    const inside = isPointInsideFarm(lat, lng, farm);
    if (inside) {
      const zone = findZoneAtPoint(lat, lng, telemetry?.soil_zones || []);
      if (zone?.code) setSelectedZone(zone.code);
      const pt = { lat: round6(lat), lng: round6(lng), inside: true, zone };
      setInspectedPoint(pt);
      return pt;
    }
    const locked = { lat: round6(lat), lng: round6(lng), inside: false, zone: null };
    setInspectedPoint(locked);
    return locked;
  };

  const handleCreateFarm = async (newFarm) => {
    setFarms((prev) => [newFarm, ...prev]);
    setFarm(newFarm);
    setDrawing(false);
    setDraftPts([]);
    setInspectedPoint(null);
    setTab('atlas');
    setJumpTarget({
      center_lat: newFarm.center_lat,
      center_lng: newFarm.center_lng,
      geometry_geojson: newFarm.geometry_geojson,
      mode: 'polygon',
      ts: Date.now(),
    });
    setTelemetry(await fetchTelemetry(newFarm));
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

  // Bi-directional AI -> App/Map Action Executor
  const executeAiActions = async (actions = []) => {
    const done = [];
    for (const act of actions) {
      if (act.type === 'fly_to' && act.target) {
        await handleJumpToParcel(act.target);
        done.push(act.reason_ar);
      } else if (act.type === 'set_layer' && act.layer) {
        setMapLayer(act.layer);
        setTab('atlas');
        done.push(act.reason_ar);
      } else if (act.type === 'set_view') {
        if (act.viewMode === 'space') {
          setViewMode('3d');
          setTab('atlas');
          setCameraCommand({ type: 'space', ts: Date.now() });
        } else {
          setViewMode(act.viewMode);
          setTab('atlas');
        }
        done.push(act.reason_ar);
      } else if (act.type === 'open_section' && act.tab) {
        setTab(act.tab);
        done.push(act.reason_ar);
      } else if (act.type === 'export_pdf') {
        setTimeout(() => printPdfReport(), 300);
        done.push(act.reason_ar);
      }
    }
    if (done.length) notifyAction(done[done.length - 1]);
    return done;
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ generated_at: new Date().toISOString(), farm, telemetry, weather, visits, labReports }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `madar-report-${farm?.slug || 'farm'}.json`;
    a.click();
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full p-3 space-y-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-9 rounded-xl bg-white p-1 flex items-center justify-center shadow-orbit-glow shrink-0">
            <img src={`${import.meta.env.BASE_URL}madar-logo.png`} alt="مدار | MADAR" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-black text-lg text-white">{t.brand}</span>
              <span className="text-madar-glow font-bold text-[11px] tracking-wider">| {t.brandEn}</span>
            </div>
            <div className="text-[9px] text-sky-300 tracking-[0.08em] mt-0.5 truncate">{t.tagline}</div>
          </div>
        </div>
        <button type="button" onClick={() => setMobileMenuOpen(false)} className="lg:hidden text-slate-400 hover:text-white p-1"><X size={19} /></button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll space-y-4 pe-0.5">
        {NAV_GROUPS.map((grp) => (
          <div key={grp.id} className="space-y-1">
            <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400/90">
              {ar ? grp.title_ar : grp.title_en}
            </div>
            {grp.items.map(({ id, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => { setTab(id); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  tab === id
                    ? 'madar-active-pill text-white shadow'
                    : 'text-slate-300 hover:bg-madar-card/80 hover:text-white'
                }`}
              >
                <Icon size={16} className="shrink-0" />
                <span className="truncate">{t.tabs[id]}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="shrink-0 space-y-2 pt-3 border-t border-madar-border/70">
        <button
          type="button"
          onClick={() => loadSinai({ fly: true })}
          className="w-full flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-2 rounded-xl transition"
        >
          <Rocket size={13} />
          <span>{ar ? 'مزرعة سيناء — 26 فدان' : 'Sinai 26-Fed Demo'}</span>
        </button>
        <div className="bg-madar-navy/80 border border-madar-border rounded-xl p-2 text-[10px] text-slate-300 space-y-1">
          <div className="flex items-center gap-1 text-amber-300 font-semibold">
            <Award size={12} className="shrink-0" />
            <span className="truncate">{t.nasaBadge}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400">
            <span className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-sky-400'}`} />
            <span>{online ? t.liveMode : t.demoMode}</span>
          </div>
        </div>
      </div>
    </div>
  );

  const activeNavLabel = t.tabs[tab] || t.brand;

  return (
    <div className="min-h-[100dvh] madar-bg text-slate-100 flex overflow-x-clip">
      {/* Desktop Executive Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[236px] shrink-0 bg-[#050f20]/95 border-e border-madar-border sticky top-0 h-[100dvh]">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex bg-slate-950/70 backdrop-blur-sm">
          <div className="w-72 max-w-[85vw] h-[100dvh] bg-[#050f20] border-e border-madar-border shadow-2xl">
            {renderSidebarContent()}
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Slim Executive Top Header */}
        <header className="no-print sticky top-0 z-30 bg-[#061124]/92 backdrop-blur-md border-b border-madar-border px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg bg-madar-navy border border-madar-border text-slate-200"
              aria-label="Menu"
            >
              <Menu size={19} />
            </button>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base text-white truncate">{activeNavLabel}</div>
              {farm && (
                <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-sky-300 truncate">
                  <span className="truncate">{ar ? farm.name_ar : farm.name}</span>
                  <span>·</span>
                  <span>{farm.area_feddans} {ar ? 'فدان' : 'fed'}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {weather?.current && (
              <button
                type="button"
                onClick={() => setTab('risks')}
                dir="ltr"
                className="hidden md:flex items-center gap-1.5 bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/35 text-sky-200 text-[11px] font-mono px-2.5 py-1.5 rounded-lg"
              >
                <CloudRain size={13} className="text-sky-400" />
                <span>{weather.current.temp_c}°C</span>
                <span>·</span>
                <span>{weather.current.humidity_pct}%</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => printPdfReport()}
              className="hidden sm:flex items-center gap-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg"
              title={ar ? 'تصدير التقرير الشامل المجمّع PDF' : 'Export Merged PDF'}
            >
              <FileDown size={13} />
              <span>{ar ? 'PDF مجمع' : 'Merged PDF'}</span>
            </button>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="bg-madar-surface border border-madar-border rounded-lg px-2 py-1.5 text-[11px] text-slate-200 max-w-[115px] sm:max-w-none"
            >
              {Object.entries(t.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button
              type="button"
              onClick={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="flex items-center gap-1 madar-active-pill text-white font-bold rounded-lg px-2.5 py-1.5 text-[11px]"
            >
              <Globe size={13} />{ar ? 'EN' : 'عربي'}
            </button>
          </div>
        </header>

        {/* Live AI Execution Confirmation Toast */}
        {actionToast && (
          <div className="no-print fixed top-16 inset-x-4 flex justify-center z-40 pointer-events-none">
            <div className="bg-sky-600/95 backdrop-blur border border-sky-300 text-white text-xs font-bold px-4 py-2 rounded-full shadow-2xl flex items-center gap-2">
              <Sparkles size={14} />
              <span>{actionToast}</span>
            </div>
          </div>
        )}

        {/* Main Workspace Section */}
        <main className="no-print flex-1 w-full max-w-[1380px] mx-auto px-2.5 sm:px-5 py-3 sm:py-4 pb-24 min-w-0">
          {farm && tab === 'atlas' && (
            <AtlasView
              locale={locale} t={t} farm={farm} farms={farms} telemetry={telemetry} weather={weather}
              selectedZone={selectedZone} setSelectedZone={setSelectedZone}
              onSelectFarm={handleSelectFarm}
              onOpenWizard={() => setWizardOpen(true)}
              onJumpToParcel={handleJumpToParcel}
              onPickExactCoords={handlePickExactCoords}
              onOpenSection={setTab}
              drawing={drawing} draftPts={draftPts}
              onAddPoint={(pt) => setDraftPts((p) => [...p, pt])}
              jumpTarget={jumpTarget}
              viewMode={viewMode} setViewMode={setViewMode}
              mapLayer={mapLayer} setMapLayer={setMapLayer}
              cameraCommand={cameraCommand} setCameraCommand={setCameraCommand}
              inspectedPoint={inspectedPoint}
              onInspectPoint={handleInspectPoint}
              onClearInspected={() => setInspectedPoint(null)}
              onAskAboutPoint={(pt) => {
                setInspectedPoint(pt);
                setDrawerOpenTrigger((n) => n + 1);
              }}
            />
          )}
          {farm && tab === 'risks' && (
            <RisksView
              locale={locale}
              farm={farm}
              telemetry={telemetry}
              weather={weather}
              weatherLoading={weatherLoading}
              onRefreshWeather={() => loadWeather(farm.center_lat, farm.center_lng, true)}
            />
          )}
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
              weather={weather}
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
              selectedPoint={inspectedPoint}
              onExecuteActions={executeAiActions}
              onExportMergedPdf={() => printPdfReport()}
            />
          )}
          {farm && tab === 'market' && <MarketplaceView locale={locale} farm={farm} role={role} />}
          {farm && tab === 'partners' && (
            <PartnersPricingView locale={locale} farm={farm} visits={visits} onPrint={() => setTab('docs')} onExportJson={handleExportJson} />
          )}
        </main>
      </div>

      {/* Full Executive Merged Arabic RTL Print/PDF Sheet */}
      <PrintReportSheet
        locale={locale}
        farm={farm}
        telemetry={telemetry}
        weather={weather}
        documents={documents}
        labReports={labReports}
      />

      {/* Global Floating Voice-Enabled Madar AI Co-Pilot (with exact selected point context & live actions!) */}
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
          selectedPoint={inspectedPoint}
          openTrigger={drawerOpenTrigger}
          onOpenHandled={() => setDrawerOpenTrigger(0)}
          onExecuteActions={executeAiActions}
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
