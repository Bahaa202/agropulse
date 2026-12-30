import { useRef, useState } from 'react';
import {
  Bot, Send, ShieldCheck, BookOpen, Paperclip, FileText,
  MapPin, Loader2, Trash2, X, Sparkles,
} from 'lucide-react';
import { askAiAdvisor } from '../data/api';
import { parseDocumentFile } from '../utils/reports';

const QUICK_PROMPTS = {
  ar: [
    'حلل الملف المرفق وأعطني خطة عمل مفصّلة',
    'هل المياه في الملف تناسب الفول السوداني أم الزيتون؟',
    'إيه أهم المخاطر والعناصر الناقصة حسب التقرير؟',
    'لخّص أهم النتائج والتوصيات في الملف المرفوع',
  ],
  en: [
    'Analyze the attached file and give me a detailed action plan',
    'Does the water in this file fit peanut or olive?',
    'What are the key risks and nutrient deficits?',
    'Summarize findings and recommendations from the file',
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

const renderFormatted = (text) =>
  String(text || '')
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={idx} className="font-bold text-white">{part.slice(2, -2)}</strong>;
      if (part.startsWith('`') && part.endsWith('`')) return <code key={idx} className="px-1 py-0.5 rounded bg-madar-navy text-madar-glow text-[0.9em]">{part.slice(1, -1)}</code>;
      return <span key={idx}>{part}</span>;
    });

export default function AiAdvisorView({
  locale, t, farm, telemetry, labReports,
  documents = [], onAddDocument, onDeleteDocument, onJumpToCoords,
}) {
  const ar = locale === 'ar';
  const [input, setInput] = useState('');
  const [stagedDocs, setStagedDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [parseError, setParseError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      mode: 'rule_fallback',
      confidence_badge_ar: farm?.well_info?.lab_tested ? t.labCalibrated : t.satEstimate,
      sources: ['docs/agronomy-kb/crops.json', 'docs/agronomy-kb/water_salinity.json'],
      text: ar
        ? `أهلاً بك في **مساعد مدار الذكي**.\n**طريقة العمل:** اضغط **📎 PDF / Word / JSON / TXT** لإرفاق ملفك **داخل رسالتك**، اكتب سؤالك أو هدفك، ثم اضغط **إرسال** — وسيقوم المساعد بتحليل **البيانات الفعلية داخل الملف** وتوليد خطة وتوصيات مخصّصة.`
        : `Welcome to **Madar AI**.\nAttach a **PDF, Word (.docx/.doc), JSON, or TXT** file **right inside your message**, type your question, and hit **Send** — the AI will analyze the **actual numbers and text in your file**.`,
    },
  ]);

  const stageFile = async (file) => {
    if (!file || parsingFile) return;
    setParsingFile(true);
    setParseError('');
    try {
      const parsed = await parseDocumentFile(file);
      onAddDocument?.(parsed);
      setStagedDocs((prev) => [...prev.filter((d) => d.file_name !== parsed.file_name), parsed]);
    } catch (err) {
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
    if (!rawText && attached.length === 0) return;
    if (loading) return;

    const question = rawText || (ar
      ? `حلل الملف المرفق (${attached.map((d) => d.file_name).join('، ')}) وأعطني تشخيصاً دقيقاً وخطة عمل مخصّصة`
      : `Analyze the attached file (${attached.map((d) => d.file_name).join(', ')}) and give me a tailored action plan`);

    setInput('');
    setStagedDocs([]);
    setMessages((m) => [
      ...m,
      { role: 'user', text: question, attached: attached.map((d) => ({ id: d.id, file_name: d.file_name, extension: d.extension, metricsCount: Object.keys(d.detected_metrics || {}).length })) },
    ]);
    setLoading(true);

    // Combine current attachments with farm doc library so follow-ups stay grounded
    const contextDocs = attached.length ? attached : documents;
    const res = await askAiAdvisor(question, farm, telemetry, labReports, locale, documents, contextDocs);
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
      className={`madar-panel rounded-2xl p-4 flex flex-col h-[calc(100vh-205px)] min-h-[520px] transition ${dragActive ? 'ring-2 ring-madar-leaf' : ''}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-madar-border">
        <div className="flex items-center gap-2 text-madar-glow font-bold">
          <Bot size={20} />
          <h3>{ar ? 'مساعد مدار الذكي — أرفق PDF / Word / JSON / TXT داخل رسالتك' : 'Madar AI — Attach PDF / Word / JSON / TXT in Chat'}</h3>
        </div>
        <span className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-madar-navy border border-madar-border text-[11px] text-slate-300">
          <ShieldCheck size={13} className="text-madar-glow" />
          {ar ? 'تحليل مبني على بيانات الملف' : 'Strictly File-Grounded'}
        </span>
      </div>

      {/* Vault Quick-Attach Bar */}
      {documents.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 py-2 border-b border-madar-border/50 text-[11px]">
          <span className="text-slate-400">{ar ? 'ملفات المزرعة (اضغط لإرفاقها برسالتك):' : 'Click to attach to message:'}</span>
          {documents.slice(0, 6).map((d) => (
            <div key={d.id} className="flex items-center gap-1 bg-madar-navy border border-madar-border rounded-full px-2.5 py-0.5 text-sky-200">
              <button type="button" onClick={() => attachExistingDoc(d)} className="flex items-center gap-1 hover:text-emerald-300">
                <FileText size={11} />
                <span className="max-w-[150px] truncate">{d.file_name}</span>
              </button>
              {onDeleteDocument && (
                <button type="button" onClick={() => onDeleteDocument(d.id)} className="text-slate-500 hover:text-rose-400 ms-1"><Trash2 size={10} /></button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Conversation Thread */}
      <div className="flex-1 overflow-y-auto custom-scroll py-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-3xl rounded-2xl px-4 py-3 text-sm space-y-2.5 ${m.role === 'user' ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-50' : 'bg-madar-card border border-madar-border text-slate-100'}`}>
              {/* Attached file badges inside USER message */}
              {m.role === 'user' && m.attached?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pb-1.5 border-b border-emerald-500/30">
                  {m.attached.map((a) => (
                    <span key={a.id} className="flex items-center gap-1.5 text-[11px] bg-madar-navy/90 border border-sky-400/40 text-sky-200 px-2.5 py-1 rounded-lg">
                      <FileText size={12} className="text-sky-400" />
                      <b>{a.file_name}</b>
                      <span className="text-[10px] text-emerald-300">({a.metricsCount > 0 ? `${a.metricsCount} قيم` : a.extension?.toUpperCase()})</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Metrics KPI strip inside AI reply if message analyzed an attached doc */}
              {m.role === 'assistant' && m.docCard?.detected_metrics && Object.keys(m.docCard.detected_metrics).length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pb-1">
                  {Object.entries(m.docCard.detected_metrics).map(([k, v]) => (
                    <div key={k} className="bg-madar-navy border border-emerald-500/30 rounded-xl p-2 text-center">
                      <div className="text-[10px] text-slate-400">{METRIC_LABELS[k] || k}</div>
                      <div className="font-bold text-emerald-300 text-sm">{v}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="whitespace-pre-line leading-relaxed">{renderFormatted(m.text)}</div>

              {m.docCard?.detected_coords && onJumpToCoords && (
                <button
                  type="button"
                  onClick={() => onJumpToCoords(m.docCard.detected_coords)}
                  className="flex items-center gap-1.5 bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-xl font-semibold text-xs"
                >
                  <MapPin size={13} />
                  {ar ? `انتقل إلى إحداثيات الملف (${m.docCard.detected_coords.center_lat}, ${m.docCard.detected_coords.center_lng})` : 'Fly to File Coordinates'}
                </button>
              )}

              {m.docCard?.extracted_preview && (
                <details className="text-[10px] text-slate-400">
                  <summary className="cursor-pointer hover:text-sky-300">{ar ? `عرض النص المستخرج من ${m.docCard.file_name}` : 'Preview extracted text'}</summary>
                  <p className="mt-1 p-2 bg-madar-navy rounded-lg whitespace-pre-line text-slate-300">{m.docCard.extracted_preview}</p>
                </details>
              )}

              {m.role === 'assistant' && m.confidence_badge_ar && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-madar-border/70 text-[10px] text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">{m.confidence_badge_ar}</span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">{m.mode === 'gemini_rag' ? t.geminiRag : t.ruleFallback}</span>
                  {m.sources?.length > 0 && (
                    <span className="flex items-center gap-1"><BookOpen size={11} />{m.sources.join(' · ')}</span>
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
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 pb-2">
        {QUICK_PROMPTS[locale].map((p) => (
          <button key={p} onClick={() => send(p)} className="text-[11px] bg-madar-navy hover:bg-madar-card border border-madar-border rounded-full px-3 py-1 text-slate-200 transition">
            {p}
          </button>
        ))}
      </div>

      {/* Staged Attachment Chips INSIDE Message Composer */}
      {parseError && (
        <div className="mb-2 text-xs bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl px-3 py-1.5">{parseError}</div>
      )}
      {(stagedDocs.length > 0 || parsingFile) && (
        <div className="mb-2 flex flex-wrap items-center gap-2 bg-madar-navy/90 border border-sky-500/40 rounded-xl px-3 py-2">
          {parsingFile && (
            <span className="flex items-center gap-1.5 text-xs text-sky-300">
              <Loader2 size={14} className="animate-spin" />
              {ar ? 'جاري استخراج نص وبيانات الملف...' : 'Extracting file contents...'}
            </span>
          )}
          {stagedDocs.map((d) => (
            <div key={d.id} className="flex items-center gap-2 bg-madar-card border border-emerald-500/40 rounded-lg px-2.5 py-1 text-xs">
              <FileText size={14} className="text-sky-400" />
              <div>
                <div className="font-bold text-white leading-tight">{d.file_name}</div>
                <div className="text-[10px] text-emerald-300">
                  {Object.keys(d.detected_metrics || {}).length > 0
                    ? `${Object.keys(d.detected_metrics).length} ${ar ? 'قيمة مستخرجة جاهزة للتحليل' : 'metrics ready'}`
                    : `${d.word_count || 0} ${ar ? 'كلمة جاهزة' : 'words ready'}`}
                </div>
              </div>
              <button type="button" onClick={() => removeStaged(d.id)} className="text-slate-400 hover:text-rose-400"><X size={14} /></button>
            </div>
          ))}
          {stagedDocs.length > 0 && (
            <span className="text-[10px] text-sky-300 flex items-center gap-1 ms-auto">
              <Sparkles size={11} />
              {ar ? 'اكتب سؤالك واضغط إرسال لتحليل الملف' : 'Type your prompt and click Send'}
            </span>
          )}
        </div>
      )}

      {/* Composer Input */}
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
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
          className="bg-madar-navy hover:bg-madar-card border border-sky-500/40 text-sky-300 hover:text-white px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          {parsingFile ? <Loader2 size={15} className="animate-spin" /> : <Paperclip size={15} />}
          <span className="hidden sm:inline">{ar ? 'إرفاق ملف' : 'Attach'}</span>
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            stagedDocs.length
              ? (ar ? 'اكتب سؤالك حول الملف المرفق واضغط إرسال...' : 'Ask about the attached file and press Send...')
              : (ar ? 'اكتب رسالتك أو اضغط إرفاق PDF/Word/JSON/TXT...' : 'Type a message or attach PDF/Word/JSON/TXT...')
          }
          className="flex-1 bg-madar-navy border border-madar-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-madar-leaf"
        />
        <button type="submit" disabled={(!input.trim() && stagedDocs.length === 0) || loading || parsingFile} className="madar-active-pill text-white px-4 py-2.5 rounded-xl flex items-center gap-1.5 font-semibold text-sm shrink-0 disabled:opacity-40">
          <Send size={15} /><span>{ar ? 'إرسال' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
