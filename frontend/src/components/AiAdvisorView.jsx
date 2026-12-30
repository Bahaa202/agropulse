import { useRef, useState } from 'react';
import { Bot, Send, ShieldCheck, BookOpen, Paperclip, FileText, MapPin, Loader2, Trash2 } from 'lucide-react';
import { askAiAdvisor } from '../data/api';
import { parseDocumentFile } from '../utils/reports';

const QUICK_PROMPTS = {
  ar: [
    'ليه الفول السوداني فشل في القطاع ب وإزاي أعالجه؟',
    'هل مياه البئر مناسبة للزيتون وما هي خطة الغسيل؟',
    'إزاي أقضي على الحلفا والعاقول في القطاع ج؟',
    'لخّص أهم النتائج والتوصيات في الملف المرفوع',
  ],
  en: [
    'Why did peanut fail in Zone B and how can we fix it?',
    'Is the groundwater suitable for olive with leaching?',
    'How do we control halfa grass and camelthorn in Zone C?',
    'Summarize key findings from the uploaded file',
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
  const [loading, setLoading] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      mode: 'rule_fallback',
      confidence_badge_ar: farm?.well_info?.lab_tested ? t.labCalibrated : t.satEstimate,
      sources: ['docs/agronomy-kb/crops.json', 'docs/agronomy-kb/water_salinity.json'],
      text: ar
        ? `أهلاً بك في **مساعد مدار الذكي**. يمكنك كتابة سؤالك أو **رفع ملف PDF أو Word (.docx/.doc) أو TXT** لتحليله مباشرة واستخراج القيم المعملية والإحداثيات والربط مع **${farm?.name_ar}**.`
        : `Welcome to **Madar AI**. Ask a question or **upload a PDF, Word (.docx/.doc), or TXT file** for instant extraction and agronomic analysis grounded in **${farm?.name}**.`,
    },
  ]);

  const handleFile = async (file) => {
    if (!file || parsingFile) return;
    setParsingFile(true);
    setMessages((m) => [
      ...m,
      { role: 'user', text: ar ? `📎 تم رفع ملف للتحليل: **${file.name}**` : `📎 Uploaded for analysis: **${file.name}**` },
    ]);
    try {
      const parsed = await parseDocumentFile(file);
      onAddDocument?.(parsed);
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          isDocAnalysis: true,
          doc: parsed,
          mode: 'rule_fallback',
          confidence_badge_ar: Object.keys(parsed.detected_metrics || {}).length > 0 ? t.labCalibrated : t.satEstimate,
          sources: [`${parsed.file_name} (${parsed.parser})`],
        },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          mode: 'rule_fallback',
          confidence_badge_ar: t.satEstimate,
          text: ar
            ? `تعذّر فتح "${file.name}". تأكد أن الملف غير محمي بكلمة مرور وجرّب صيغة **PDF نصي** أو **Word (.docx)** أو **TXT**.`
            : `Could not open "${file.name}". Ensure it is not password-protected and try PDF, DOCX, or TXT.`,
        },
      ]);
    }
    setParsingFile(false);
  };

  const send = async (q) => {
    const question = (q ?? input).trim();
    if (!question || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setLoading(true);
    const res = await askAiAdvisor(question, farm, telemetry, labReports, locale, documents);
    setMessages((m) => [
      ...m,
      { role: 'assistant', text: res.answer, mode: res.mode, confidence_badge_ar: ar ? res.confidence_badge_ar : res.confidence_badge, sources: res.sources || [] },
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
        const f = e.dataTransfer.files?.[0];
        if (f) handleFile(f);
      }}
      className={`madar-panel rounded-2xl p-4 flex flex-col h-[calc(100vh-205px)] min-h-[500px] transition ${dragActive ? 'ring-2 ring-madar-leaf' : ''}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-madar-border">
        <div className="flex items-center gap-2 text-madar-glow font-bold">
          <Bot size={20} />
          <h3>{ar ? 'مساعد مدار الذكي — شات + تحليل PDF و Word' : 'Madar AI — Chat + PDF & Word Analyzer'}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={parsingFile}
            className="flex items-center gap-1.5 bg-sky-600/20 hover:bg-sky-600/35 border border-sky-400/40 text-sky-200 px-3 py-1.5 rounded-full font-semibold transition"
          >
            {parsingFile ? <Loader2 size={13} className="animate-spin" /> : <Paperclip size={13} />}
            <span>{parsingFile ? (ar ? 'جاري تحليل الملف...' : 'Analyzing...') : (ar ? 'رفع PDF / Word للتحليل' : 'Upload PDF / Word')}</span>
          </button>
          <span className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-madar-navy border border-madar-border text-slate-300">
            <ShieldCheck size={13} className="text-madar-glow" />
            {ar ? 'مانع الهلوسة مفعّل' : 'Anti-Hallucination'}
          </span>
        </div>
      </div>

      {/* Attached Documents Strip */}
      {documents.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 py-2 border-b border-madar-border/50 text-[11px]">
          <span className="text-slate-400">{ar ? 'الملفات المرتبطة بالمحادثة:' : 'Attached files:'}</span>
          {documents.slice(0, 5).map((d) => (
            <span key={d.id} className="flex items-center gap-1.5 bg-madar-navy border border-madar-border rounded-full px-2.5 py-0.5 text-sky-200">
              <FileText size={11} />
              <span className="max-w-[160px] truncate">{d.file_name}</span>
              {onDeleteDocument && (
                <button type="button" onClick={() => onDeleteDocument(d.id)} className="text-slate-500 hover:text-rose-400"><Trash2 size={11} /></button>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto custom-scroll py-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
            {m.isDocAnalysis && m.doc ? (
              <div className="max-w-3xl w-full bg-madar-card border border-sky-500/40 rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm flex items-center gap-1.5">
                      <FileText size={16} className="text-sky-400" />
                      {ar ? `تم تحليل الملف: ${m.doc.file_name}` : `Analyzed: ${m.doc.file_name}`}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {m.doc.extension?.toUpperCase()} · {m.doc.size_kb} KB
                      {m.doc.page_count ? ` · ${m.doc.page_count} ${ar ? 'صفحة' : 'pages'}` : ''}
                      {` · ${m.doc.word_count || 0} ${ar ? 'كلمة' : 'words'}`}
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                    m.doc.analysis?.quality?.color === 'emerald'
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                      : m.doc.analysis?.quality?.color === 'sky'
                      ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                  }`}>
                    {ar ? m.doc.analysis?.quality?.label_ar : m.doc.analysis?.quality?.label_en}
                  </span>
                </div>

                {m.doc.detected_metrics && Object.keys(m.doc.detected_metrics).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(m.doc.detected_metrics).map(([k, v]) => (
                      <div key={k} className="bg-madar-navy border border-madar-border rounded-xl p-2 text-center">
                        <div className="text-[10px] text-slate-400">{METRIC_LABELS[k] || k}</div>
                        <div className="font-bold text-emerald-300 text-sm">{v}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="bg-madar-navy/70 rounded-xl p-3 space-y-1">
                  <b className="text-sky-300 block">{ar ? '🔍 أبرز ما تم اكتشافه في الملف:' : 'Key Findings:'}</b>
                  {(m.doc.analysis?.findings || []).map((f, j) => (
                    <div key={j} className="text-slate-200 text-[11px]">• {f}</div>
                  ))}
                </div>

                <div className="space-y-1">
                  <b className="text-emerald-300 block">{ar ? '🎯 التوصيات والخطوات المقترحة:' : 'Recommended Actions:'}</b>
                  {(m.doc.analysis?.actions || []).map((a, j) => (
                    <div key={j} className="text-slate-300 text-[11px]">✓ {a}</div>
                  ))}
                </div>

                {m.doc.detected_coords && onJumpToCoords && (
                  <button
                    type="button"
                    onClick={() => onJumpToCoords(m.doc.detected_coords)}
                    className="flex items-center gap-1.5 bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-xl font-semibold text-[11px]"
                  >
                    <MapPin size={13} />
                    {ar ? `اعرض الأرض على الخريطة 3D (${m.doc.detected_coords.center_lat}, ${m.doc.detected_coords.center_lng})` : 'Fly to Detected Coordinates on 3D Globe'}
                  </button>
                )}

                {m.doc.extracted_preview && (
                  <details className="text-[10px] text-slate-400 pt-1">
                    <summary className="cursor-pointer hover:text-sky-300">{ar ? 'عرض مقتطف من النص المستخرج' : 'Preview extracted text'}</summary>
                    <p className="mt-1 p-2 bg-madar-navy rounded-lg whitespace-pre-line text-slate-300">{m.doc.extracted_preview}</p>
                  </details>
                )}
              </div>
            ) : (
              <div className={`max-w-3xl rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${m.role === 'user' ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-100' : 'bg-madar-card border border-madar-border text-slate-100'}`}>
                <div>{renderFormatted(m.text)}</div>
                {m.role === 'assistant' && m.confidence_badge_ar && (
                  <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-madar-border/70 text-[10px] text-slate-400">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">{m.confidence_badge_ar}</span>
                    <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">{m.mode === 'gemini_rag' ? t.geminiRag : t.ruleFallback}</span>
                    {m.sources?.length > 0 && (
                      <span className="flex items-center gap-1"><BookOpen size={11} />{m.sources.join(' · ')}</span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {(loading || parsingFile) && (
          <div className="flex items-center gap-2 text-xs text-sky-300 px-2">
            <Loader2 size={14} className="animate-spin" />
            <span>{parsingFile ? (ar ? 'جاري قراءة ملف PDF / Word واستخراج القيم المعملية بدقة...' : 'Extracting text and lab metrics from file...') : (ar ? 'جاري تحليل بيانات الستالايت والملفات المرفوعة...' : 'Analyzing telemetry and uploaded documents...')}</span>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2 pb-2.5">
        {QUICK_PROMPTS[locale].map((p) => (
          <button key={p} onClick={() => send(p)} className="text-[11px] bg-madar-navy hover:bg-madar-card border border-madar-border rounded-full px-3 py-1 text-slate-200 transition">
            {p}
          </button>
        ))}
      </div>

      {/* Input + Paperclip Upload */}
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.csv,.md,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={parsingFile}
          title={ar ? 'رفع PDF أو Word أو TXT للتحليل' : 'Upload PDF / Word / TXT'}
          className="bg-madar-navy hover:bg-madar-card border border-madar-border text-sky-300 hover:text-white px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Paperclip size={16} />
          <span className="hidden sm:inline">PDF / Word</span>
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={ar ? 'اسأل عن التربة أو الملف المرفوع، أو اسحب PDF/Word هنا...' : 'Ask about soil, water, or your uploaded file...'}
          className="flex-1 bg-madar-navy border border-madar-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-madar-leaf"
        />
        <button type="submit" className="madar-active-pill text-white px-4 py-2.5 rounded-xl flex items-center gap-1.5 font-semibold text-sm shrink-0">
          <Send size={15} /><span>{ar ? 'إرسال' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
