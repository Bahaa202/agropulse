import { useEffect, useRef, useState } from 'react';
import {
  Bot, Send, ShieldCheck, BookOpen, Paperclip, FileText,
  MapPin, Loader2, Trash2, X, Sparkles,
} from 'lucide-react';
import { askAiAdvisor } from '../data/api';
import { parseDocumentFile } from '../utils/reports';
import { renderBidiText } from '../utils/formatText';
import { parseAiCommands } from '../utils/aiCommands';

const QUICK_PROMPTS = {
  ar: [
    'وجهني على الإحداثيات في الخريطة',
    'فعّل طبقة رطوبة التربة على الخريطة',
    'افتح قسم الطقس والمخاطر',
    'حمّل التقرير الشامل المجمّع PDF',
    'هل المياه في الملف تناسب الفول السوداني؟',
  ],
  en: [
    'Fly to coordinates on the map',
    'Enable soil moisture layer on map',
    'Open live weather & risks section',
    'Export merged PDF report',
    'Does the water fit peanut?',
  ],
};

const METRIC_LABELS = {
  ec_ds_m: 'EC (dS/m)',
  ph: 'pH',
  tds_ppm: 'TDS (ppm)',
  sand_pct: 'رمل %',
  silt_pct: 'طمي %',
  clay_pct: 'طين %',
  lime_pct: 'جير %',
  organic_matter_pct: 'مادة عضوية %',
  sar: 'SAR',
  sodium_meq_l: 'Na',
  chloride_meq_l: 'Cl',
  boron_ppm: 'B (ppm)',
  nitrogen_ppm: 'N (ppm)',
  phosphorus_ppm: 'P (ppm)',
  potassium_ppm: 'K (ppm)',
  iron_ppm: 'Fe (ppm)',
  area_feddans: 'فدان',
};

export default function AiAdvisorView({
  locale, t, farm, telemetry, labReports,
  documents = [], onAddDocument, onDeleteDocument, onJumpToCoords,
  selectedPoint = null, onExecuteActions, onExportMergedPdf,
}) {
  const ar = locale === 'ar';
  const [input, setInput] = useState('');
  const [stagedDocs, setStagedDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [parseError, setParseError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);
  const threadEndRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      mode: 'rule_fallback',
      confidence_badge_ar: farm?.well_info?.lab_tested ? t.labCalibrated : t.satEstimate,
      sources: ['docs/agronomy-kb/crops.json', 'docs/agronomy-kb/water_salinity.json'],
      text: ar
        ? `أهلاً بك في **مساعد مدار الذكي**.\nأرفق ملف **PDF / Word / JSON / TXT** داخل رسالتك أو اطلب أوامر مباشرة:\n• «وجهني على الإحداثيات على الخريطة» أو اكتب إحداثيات جديدة\n• «فعّل طبقة رطوبة التربة / الملوحة / NDVI / الطقس»\n• «افتح قسم المخاطر / المحاصيل / المياه»\n• «حمّل التقرير الشامل المجمّع PDF»`
        : `Welcome to **Madar AI**.\nAttach **PDF / Word / JSON / TXT** or run live actions:\n• "Show coordinates on the map"\n• "Enable moisture / salinity / NDVI / weather layer"\n• "Open risks / crops / water section"\n• "Export merged PDF report"`,
    },
  ]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  const stageFile = async (file) => {
    if (!file || parsingFile) return;
    setParsingFile(true);
    setParseError('');
    try {
      const parsed = await parseDocumentFile(file);
      onAddDocument?.(parsed);
      setStagedDocs((prev) => [...prev.filter((d) => d.file_name !== parsed.file_name), parsed]);
    } catch {
      setParseError(ar ? `تعذّر قراءة "${file.name}". جرّب PDF نصي أو Word (.docx) أو JSON أو TXT.` : `Could not read "${file.name}".`);
    }
    setParsingFile(false);
  };

  const attachExistingDoc = (doc) => {
    setStagedDocs((prev) => (prev.some((d) => d.id === doc.id) ? prev : [...prev, doc]));
  };

  const removeStaged = (id) => {
    setStagedDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const send = async (q) => {
    const rawText = (q ?? input).trim();
    const attached = [...stagedDocs];
    if ((!rawText && attached.length === 0) || loading) return;

    const question = rawText || (ar
      ? `حلل الملف المرفق (${attached.map((d) => d.file_name).join('، ')}) ووجّهني على الخريطة وأعطني خطة عمل شاملة`
      : `Analyze attached file (${attached.map((d) => d.file_name).join(', ')}), locate on map, and give full plan`);

    setInput('');
    setStagedDocs([]);
    setMessages((m) => [
      ...m,
      {
        role: 'user',
        text: question,
        attached: attached.map((d) => ({
          id: d.id,
          file_name: d.file_name,
          extension: d.extension,
          metricsCount: Object.keys(d.detected_metrics || {}).length,
        })),
      },
    ]);
    setLoading(true);

    // Execute live UI/Map actions directly from the user's message & attached file!
    const plannedActions = parseAiCommands(question, { attachedDocs: attached, selectedPoint, farm });
    const executed = onExecuteActions ? await onExecuteActions(plannedActions) : [];

    const contextDocs = attached.length ? attached : documents;
    const enrichedFarm = selectedPoint?.inside && selectedPoint.zone
      ? { ...farm, well_info: { ...farm?.well_info, ec_ds_m: selectedPoint.zone.soil_profile?.ec_ds_m ?? farm?.well_info?.ec_ds_m, ph: selectedPoint.zone.soil_profile?.ph ?? farm?.well_info?.ph } }
      : farm;
    const res = await askAiAdvisor(question, enrichedFarm, telemetry, labReports, locale, documents, contextDocs);
    const docWithMetrics = attached[0] || null;

    setMessages((m) => [
      ...m,
      {
        role: 'assistant',
        text: res.answer,
        mode: res.mode,
        confidence_badge_ar: ar ? res.confidence_badge_ar : res.confidence_badge,
        sources: res.sources || [],
        docCard: docWithMetrics,
        executedActions: executed || [],
      },
    ]);
    setLoading(false);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const files = Array.from(e.dataTransfer.files || []);
        if (files[0]) stageFile(files[0]);
      }}
      className={`madar-panel rounded-2xl p-2.5 sm:p-4 flex flex-col h-[calc(100dvh-215px)] sm:h-[calc(100dvh-195px)] min-h-[470px] max-h-[820px] overflow-hidden min-w-0 transition ${dragActive ? 'ring-2 ring-madar-leaf' : ''}`}
    >
      {/* Compact Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-2.5 border-b border-madar-border">
        <div className="flex items-center gap-2 min-w-0">
          <Bot size={20} className="text-madar-glow shrink-0" />
          <div className="min-w-0">
            <h3 className="font-bold text-sm sm:text-base text-white truncate">{ar ? 'مساعد مدار الذكي' : 'Madar AI Advisor'}</h3>
            <p className="text-[10px] text-sky-300 truncate">{ar ? 'تحليل مباشر لملفات PDF · Word · JSON · TXT' : 'PDF · Word · JSON · TXT inside chat'}</p>
          </div>
        </div>
        <span className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-madar-navy border border-madar-border text-[11px] text-slate-300 shrink-0">
          <ShieldCheck size={13} className="text-madar-glow" />
          {ar ? 'تحليل مبني على بيانات الملف' : 'File-Grounded'}
        </span>
      </div>

      {/* Vault Quick-Attach Bar (single-row scroll on mobile) */}
      {documents.length > 0 && (
        <div className="shrink-0 flex items-center gap-1.5 py-2 border-b border-madar-border/50 text-[11px] overflow-x-auto no-scrollbar sm:flex-wrap">
          <span className="text-slate-400 shrink-0">{ar ? 'ملفاتك:' : 'Vault:'}</span>
          {documents.slice(0, 6).map((d) => (
            <div key={d.id} className="flex items-center gap-1 bg-madar-navy border border-madar-border rounded-full px-2.5 py-0.5 text-sky-200 shrink-0">
              <button type="button" onClick={() => attachExistingDoc(d)} className="flex items-center gap-1 hover:text-emerald-300">
                <FileText size={11} className="shrink-0" />
                <bdi dir="ltr" className="max-w-[130px] sm:max-w-[160px] truncate">{d.file_name}</bdi>
              </button>
              {onDeleteDocument && (
                <button type="button" onClick={() => onDeleteDocument(d.id)} className="text-slate-500 hover:text-rose-400 ms-0.5"><Trash2 size={10} /></button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Scrollable Conversation Thread */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scroll py-3 space-y-3 pe-0.5">
        {messages.map((m, i) => (
          <div key={i} className={`flex min-w-0 ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
            <div
              className={`min-w-0 max-w-[94%] sm:max-w-[86%] lg:max-w-3xl rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 text-[13px] sm:text-sm leading-6 sm:leading-7 space-y-2 break-words [overflow-wrap:anywhere] ${
                m.role === 'user'
                  ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-50'
                  : 'bg-madar-card border border-madar-border text-slate-100'
              }`}
            >
              {/* Attached file badges inside USER message */}
              {m.role === 'user' && m.attached?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pb-1.5 border-b border-emerald-500/30">
                  {m.attached.map((a) => (
                    <span key={a.id} className="flex items-center gap-1.5 text-[11px] bg-madar-navy/90 border border-sky-400/40 text-sky-200 px-2 py-0.5 rounded-lg max-w-full">
                      <FileText size={12} className="text-sky-400 shrink-0" />
                      <bdi dir="ltr" className="font-bold truncate">{a.file_name}</bdi>
                      <span className="text-[10px] text-emerald-300 shrink-0">({a.metricsCount > 0 ? `${a.metricsCount} قيم` : a.extension?.toUpperCase()})</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Metrics KPI strip inside AI reply if message analyzed an attached doc */}
              {m.role === 'assistant' && m.docCard?.detected_metrics && Object.keys(m.docCard.detected_metrics).length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 pb-1">
                  {Object.entries(m.docCard.detected_metrics).map(([k, v]) => (
                    <div key={k} className="bg-madar-navy border border-emerald-500/30 rounded-xl p-1.5 sm:p-2 text-center min-w-0">
                      <div className="text-[10px] text-slate-400 truncate">{METRIC_LABELS[k] || k}</div>
                      <bdi dir="ltr" className="block font-bold font-mono tabular-nums text-emerald-300 text-xs sm:text-sm">{v}</bdi>
                    </div>
                  ))}
                </div>
              )}

              <div className="whitespace-pre-line">{renderBidiText(m.text)}</div>

              {m.executedActions?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.executedActions.map((act, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1 text-[11px] bg-sky-500/15 border border-sky-400/40 text-sky-200 px-2.5 py-1 rounded-full font-semibold">
                      ✅ {act}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {m.docCard?.detected_coords && onJumpToCoords && (
                  <button
                    type="button"
                    onClick={() => onJumpToCoords(m.docCard.detected_coords)}
                    className="flex items-center gap-1.5 bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-xl font-semibold text-xs max-w-full"
                  >
                    <MapPin size={13} className="shrink-0" />
                    <span className="truncate">
                      {ar ? 'انتقل للإحداثيات: ' : 'Fly to: '}
                      <bdi dir="ltr" className="font-mono tabular-nums">
                        {Number(m.docCard.detected_coords.center_lat).toFixed(6)}, {Number(m.docCard.detected_coords.center_lng).toFixed(6)}
                      </bdi>
                    </span>
                  </button>
                )}
                {m.role === 'assistant' && m.docCard && onExportMergedPdf && (
                  <button
                    type="button"
                    onClick={onExportMergedPdf}
                    className="flex items-center gap-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 px-3 py-1.5 rounded-xl font-semibold text-xs"
                  >
                    📄 {ar ? 'تحميل التقرير المجمّع PDF' : 'Export Merged PDF'}
                  </button>
                )}
              </div>

              {m.docCard?.extracted_preview && (
                <details className="text-[11px] text-slate-400">
                  <summary className="cursor-pointer hover:text-sky-300">
                    {ar ? 'عرض النص المستخرج من ' : 'Preview extracted text: '}
                    <bdi dir="ltr">{m.docCard.file_name}</bdi>
                  </summary>
                  <p dir="auto" className="mt-1 p-2 bg-madar-navy rounded-lg whitespace-pre-line text-slate-300 max-h-40 overflow-y-auto break-words">
                    {m.docCard.extracted_preview}
                  </p>
                </details>
              )}

              {m.role === 'assistant' && m.confidence_badge_ar && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-madar-border/70 text-[10px] text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">{m.confidence_badge_ar}</span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">{m.mode === 'gemini_rag' ? t.geminiRag : t.ruleFallback}</span>
                  {m.sources?.length > 0 && (
                    <span dir="ltr" className="flex items-center gap-1 max-w-full truncate">
                      <BookOpen size={11} className="shrink-0" />
                      <span className="truncate">{m.sources.join(' · ')}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-sky-300 px-2">
            <Loader2 size={14} className="animate-spin" />
            <span>{ar ? 'جاري تحليل الرسالة والبيانات المرفقة...' : 'Analyzing message and attached files...'}</span>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {/* Quick Prompts (single horizontal strip on mobile so messages stay spacious!) */}
      <div className="shrink-0 flex items-center gap-1.5 pb-2 overflow-x-auto no-scrollbar sm:flex-wrap">
        {QUICK_PROMPTS[locale].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => send(p)}
            className="text-[11px] bg-madar-navy hover:bg-madar-card border border-madar-border rounded-full px-3 py-1 text-slate-200 transition whitespace-nowrap shrink-0"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Staged Attachment Chips INSIDE Message Composer */}
      {parseError && (
        <div className="shrink-0 mb-2 text-xs bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl px-3 py-1.5">{parseError}</div>
      )}
      {(stagedDocs.length > 0 || parsingFile) && (
        <div className="shrink-0 mb-2 flex flex-wrap items-center gap-2 bg-madar-navy/90 border border-sky-500/40 rounded-xl px-2.5 py-1.5">
          {parsingFile && (
            <span className="flex items-center gap-1.5 text-xs text-sky-300">
              <Loader2 size={14} className="animate-spin" />
              {ar ? 'جاري استخراج بيانات الملف...' : 'Extracting file...'}
            </span>
          )}
          {stagedDocs.map((d) => (
            <div key={d.id} className="flex items-center gap-2 bg-madar-card border border-emerald-500/40 rounded-lg px-2 py-1 text-xs max-w-full">
              <FileText size={13} className="text-sky-400 shrink-0" />
              <div className="min-w-0">
                <bdi dir="ltr" className="block font-bold text-white leading-tight truncate max-w-[170px] sm:max-w-[260px]">{d.file_name}</bdi>
                <div className="text-[10px] text-emerald-300">
                  {Object.keys(d.detected_metrics || {}).length > 0
                    ? `${Object.keys(d.detected_metrics).length} ${ar ? 'قيمة جاهزة للتحليل' : 'metrics ready'}`
                    : `${d.word_count || 0} ${ar ? 'كلمة جاهزة' : 'words ready'}`}
                </div>
              </div>
              <button type="button" onClick={() => removeStaged(d.id)} className="text-slate-400 hover:text-rose-400 shrink-0"><X size={14} /></button>
            </div>
          ))}
          {stagedDocs.length > 0 && (
            <span className="hidden sm:flex text-[10px] text-sky-300 items-center gap-1 ms-auto">
              <Sparkles size={11} />
              {ar ? 'اكتب سؤالك واضغط إرسال' : 'Type prompt & Send'}
            </span>
          )}
        </div>
      )}

      {/* Pinned Composer Input */}
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="shrink-0 flex items-center gap-1.5 sm:gap-2 min-w-0 pt-1">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.csv,.md,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) stageFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={parsingFile}
          title={ar ? 'إرفاق PDF أو Word أو JSON أو TXT داخل الرسالة' : 'Attach PDF / Word / JSON / TXT'}
          className="bg-madar-navy hover:bg-madar-card border border-sky-500/40 text-sky-300 hover:text-white px-2.5 sm:px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          {parsingFile ? <Loader2 size={15} className="animate-spin" /> : <Paperclip size={15} />}
          <span className="hidden sm:inline">{ar ? 'إرفاق ملف' : 'Attach'}</span>
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          dir="auto"
          placeholder={
            stagedDocs.length
              ? (ar ? 'اكتب سؤالك حول الملف...' : 'Ask about the attached file...')
              : (ar ? 'اكتب رسالتك أو أرفق ملفاً...' : 'Message or attach PDF/Word/JSON/TXT...')
          }
          className="flex-1 min-w-0 bg-madar-navy border border-madar-border rounded-xl px-3 sm:px-4 py-2.5 text-base sm:text-sm text-white focus:outline-none focus:border-madar-leaf"
        />
        <button
          type="submit"
          disabled={(!input.trim() && stagedDocs.length === 0) || loading || parsingFile}
          className="madar-active-pill text-white px-3 sm:px-4 py-2.5 rounded-xl flex items-center gap-1.5 font-semibold text-xs sm:text-sm shrink-0 disabled:opacity-40"
        >
          <Send size={15} /><span className="hidden sm:inline">{ar ? 'إرسال' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
