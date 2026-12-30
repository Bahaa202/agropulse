import { useEffect, useRef, useState } from 'react';
import {
  Bot, Mic, MicOff, Sparkles, X, Send, CheckSquare, Square,
  MapPin, Satellite, History, Trash2, Printer, FileText, Paperclip, Loader2,
} from 'lucide-react';
import { askAiAdvisor } from '../data/api';
import { parseCoordinatesInput } from '../utils/coordinates';
import { parseDocumentFile } from '../utils/reports';

const STORAGE_KEY = 'madar_ai_field_records_v1';

const SEGMENTS = [
  { id: 'farmer', label_ar: 'مزارع / مستثمر', label_en: 'Farmer / Investor', focus_ar: 'خطوات بسيطة واضحة وتوفير التكاليف' },
  { id: 'agronomist', label_ar: 'مهندس زراعي', label_en: 'Agronomist', focus_ar: 'تحليل EC/pH، نسب NPK، ومعامل الغسيل FAO-56' },
  { id: 'partner', label_ar: 'شريك B2B2C', label_en: 'B2B2C Partner', focus_ar: 'مخاطر المحفظة والعائد على الفدان' },
  { id: 'supplier', label_ar: 'مورد مدخلات', label_en: 'Supplier', focus_ar: 'تقدير الاحتياج والباقات المناسبة للتوريد' },
];

const QUICK_GOALS = {
  ar: [
    'ألاحظ اصفراراً في القطاع د وأريد رفع بقاء الزيتون فوق 85% بأقل تكلفة.',
    'الفول السوداني فشل في القطاع ب، ما البديل الأنسب وما خطة تأهيل التربة؟',
    'انتشرت الحلفا والعاقول في القطاع ج وأريد جدول مكافحة عملي لمدة شهر.',
    'البئر غير محلل معملياً — ما هي التحاليل المطلوبة وخطة الري الحالية؟',
  ],
  en: [
    'I see yellowing in Zone D and want to raise olive survival above 85% cost-effectively.',
    'Peanut failed in Zone B — what crop fits best and how do we condition the soil?',
    'Halfa grass and camelthorn spread in Zone C — give me a 4-week control plan.',
    'Well water is untested — what lab tests and current irrigation protocol should I follow?',
  ],
};

function buildStructuredReport({ note, segment, farm, telemetry, labReports, aiResponse, ar }) {
  const zones = telemetry?.soil_zones || [];
  const worst = [...zones].sort((a, b) => (a.health_metrics?.ndvi ?? 1) - (b.health_metrics?.ndvi ?? 1))[0];
  const ndvi = telemetry?.vegetation?.ndvi_mean ?? 0.24;
  const ndmi = telemetry?.vegetation?.ndmi_mean ?? -0.09;
  const sm = telemetry?.soil_moisture?.sm_0_7_pct ?? 14.2;
  const ec = Number(farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);
  const ph = Number(farm?.well_info?.ph ?? farm?.well_info?.estimated_ph ?? 8.1);
  const lab = Boolean(farm?.well_info?.lab_tested) || (labReports?.length || 0) > 0;
  const lower = (note || '').toLowerCase();
  const isWeed = lower.includes('حلفا') || lower.includes('حش') || lower.includes('عاقول') || lower.includes('سعد') || lower.includes('weed');
  const isWater = lower.includes('بئر') || lower.includes('ماء') || lower.includes('مياه') || lower.includes('ملوح') || lower.includes('water') || lower.includes('ec');
  const isYellow = lower.includes('اصفرار') || lower.includes('حديد') || lower.includes('جيري') || lower.includes('yellow') || lower.includes('د');

  const segNoteAr =
    segment === 'agronomist'
      ? `تحليل تقني: NDVI=${ndvi} · NDMI=${ndmi} · رطوبة=${sm}% · EC≈${ec} dS/m · pH≈${ph} · أسوأ قطاع: ${worst?.label_ar || 'القطاع ب'}`
      : segment === 'supplier'
      ? `فرصة توريد لـ ${farm?.area_feddans || 26} فدان: كبريت زراعي + جبس + حديد Fe-EDDHA + هيوميك + مبيد حشائش اختياري`
      : segment === 'partner'
      ? `ملخص قرار للمحفظة: الأرض تُظهر تبايناً عالياً يستدعي أولوية تدخل في ${worst?.label_ar || 'القطاع ب'} لحماية عائد الاستثمار.`
      : `خلاصة بسيطة لأرضك: جزء من الأرض سليم والجزء الأضعف هو **${worst?.label_ar || 'القطاع ب'}** ويحتاج معالجة محددة بدل الصرف العشوائي.`;

  const diagnosis = ar
    ? `${segNoteAr}. بناءً على الإحداثيات (${Number(farm?.center_lat || 30.8015).toFixed(4)}°N, ${Number(farm?.center_lng || 32.5117).toFixed(4)}°E) وقراءة القمر الصناعي الأخيرة (${telemetry?.scene?.scene_date || '2026-12-22'})، السبب الأساسي هو ${
        isWeed
          ? 'منافسة الحشائش الصحراوية الغازية (الحلفا/العاقول) للشتلات على المياه مع احتمال تسريب موضعي بالشبكة.'
          : isWater
          ? `ارتفاع ملوحة البئر التقديرية (${ec} dS/m) وقلوية المياه (pH ${ph}) دون معايرة معملية مؤكدة.`
          : isYellow
          ? 'ارتفاع نسبة الجير النشط والقلوية في القطاع د مما يثبت الحديد والفوسفور ويسبب الاصفرار.'
          : 'تباين حاد في قوام التربة (رمل خشن سريع الصرف) مع ملوحة مياه فوق المثالي للمحاصيل الحساسة.'
      }`
    : `Based on coordinates (${Number(farm?.center_lat || 30.8015).toFixed(4)}°N, ${Number(farm?.center_lng || 32.5117).toFixed(4)}°E) and Sentinel-2 NDVI ${ndvi} / NDMI ${ndmi}, primary stress centers around ${worst?.label || 'Zone B'} (EC ${ec} dS/m, pH ${ph}).`;

  const stepsAr = isWeed
    ? [
        'تحديد بؤر الحلفا والعاقول بالقطاع ج وفحص شبكة التنقيط لمنع التسريب الموضعي.',
        'حرث/تقطيع ميكانيكي للريزومات وتعريضها للشمس قبل الزراعة أو التوسع.',
        'رش موضعي محمي بمبيد اختياري للحشائش الرفيعة حول الأشجار دون رياح.',
        'إعادة تصوير ومراجعة مؤشر NDVI بعد 21 يوماً لقياس تراجع البقعة.',
      ]
    : isYellow
    ? [
        'إضافة كبريت زراعي ميكروني (150 كجم/فدان) + جبس زراعي (1.2 طن/فدان) في القطاع د.',
        'حقن حديد مخلّب Fe-EDDHA 6% (2 كجم/فدان) لأن الصورة العادية لا تُمتص فوق pH 7.5.',
        'حقن حمض فوسفوريك معاير في مياه الري لخفض pH حول الجذور إلى 6.5.',
        'مقارنة اللون الأخضر ومؤشر EVI/NDVI بعد 3 أسابيع لتأكيد التعافي.',
      ]
    : [
        lab ? 'مراجعة قيم المعمل المرفوعة وتعديل جرعة الغسيل في النقاطات.' : 'سحب عينة مياه من البئر بعد 30 دقيقة تشغيل وإرسالها للمعمل لتحليل EC/pH/Na/Cl/B.',
        'التركيز بالمعالجة أولاً على القطاع الأضعف (جبس + كومبوست + هيوميك أسيد) لتقليل الهدر.',
        'تقسيم الري لنبضتين قصيرتين يومياً مع معامل غسيل 15%–20% لطرد الأملاح.',
        'مقارنة تحسن النمو عبر مدار بعد 30 يوماً ورفع التقرير في سجل المزرعة.',
      ];

  const stepsEn = [
    lab ? 'Review uploaded lab report and confirm leaching fraction.' : 'Collect groundwater sample after 30 min pumping (EC, pH, Na, Cl, B).',
    `Prioritize conditioning on ${worst?.label || 'Zone B'} (sulfur, gypsum, compost, humic acid).`,
    'Split drip irrigation into two short daily pulses with 15%–20% leaching fraction.',
    'Re-check Sentinel-2 NDVI/NDMI in 21–30 days to verify recovery.',
  ];

  const recs = ar
    ? [
        segment === 'supplier' ? 'تجهيز باقة استصلاح متكاملة للقطاعات الضعيفة بخصم 14%–18% عبر سوق مدار.' : 'استهداف القطاعات الأضعف فقط (التدخل الذكي بالمنطقة) لتوفير 25%–40% من تكلفة الأسمدة.',
        `تفضيل محاصيل متحملة (جوجوبا، شعير، نخيل، زيتون) على الفول السوداني قبل معالجة البئر (EC ${ec} dS/m).`,
        'متابعة الرطوبة السطحية وتوقيت أمان الرش أسبوعياً من تبويب الخريطة.',
      ]
    : [
        'Apply zone-targeted amendments instead of blanket parcel dosing to save 25%–40% cost.',
        `Favor tolerant crops (jojoba, barley, date palm, olive) at EC ${ec} dS/m.`,
        'Monitor 12-month NDVI/NDMI trend and 7-day spray safety window.',
      ];

  return {
    id: `rec-${Date.now()}`,
    created_at: new Date().toISOString(),
    farm_name: ar ? farm?.name_ar : farm?.name,
    coords: `${Number(farm?.center_lat || 30.8015).toFixed(4)}°N, ${Number(farm?.center_lng || 32.5117).toFixed(4)}°E`,
    segment,
    user_note: note,
    confidence_ar: lab ? 'معايرة معملية' : 'تقدير ستالايت',
    confidence_en: lab ? 'Lab-Calibrated' : 'Satellite Estimate',
    ndvi,
    ndmi,
    ec,
    diagnosis,
    recommendations: recs,
    steps: (ar ? stepsAr : stepsEn).map((text, idx) => ({ id: idx, text, done: false })),
    rag_summary: aiResponse?.answer || '',
    sources: aiResponse?.sources || ['docs/agronomy-kb/crops.json', 'Sentinel-2 telemetry'],
  };
}

const renderFormatted = (text) =>
  String(text || '')
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={idx} className="font-bold text-white">{part.slice(2, -2)}</strong>;
      if (part.startsWith('`') && part.endsWith('`')) return <code key={idx} className="px-1 rounded bg-madar-navy text-madar-glow text-[0.9em]">{part.slice(1, -1)}</code>;
      return <span key={idx}>{part}</span>;
    });

export default function FloatingMadarAssistant({ locale, farm, telemetry, labReports, role, onJumpToCoords, documents = [], onAddDocument }) {
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('record'); // record | chat | history
  const [segment, setSegment] = useState(role === 'partner' ? 'partner' : role === 'supplier' ? 'supplier' : 'farmer');
  const [note, setNote] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [speechNotice, setSpeechNotice] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [activeReport, setActiveReport] = useState(null);
  const fileInputRef = useRef(null);
  const [records, setRecords] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState([]);

  const recognitionRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {}
  }, [records]);

  useEffect(() => {
    if (role === 'partner') setSegment('partner');
    else if (role === 'supplier') setSegment('supplier');
    else if (role === 'farmer') setSegment('farmer');
  }, [role]);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    recognitionRef.current?.stop?.();
  }, []);

  const toggleRecording = () => {
    if (recording) {
      clearInterval(timerRef.current);
      recognitionRef.current?.stop?.();
      setRecording(false);
      return;
    }
    setSpeechNotice('');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechNotice(
        ar
          ? 'المتصفح لا يدعم التحويل الصوتي المباشر هنا — يمكنك كتابة التقرير أو لصقه في الخانة بالأسفل وسيتم تحليله بنفس الكفاءة.'
          : 'Live speech recognition is unavailable in this browser — type or paste your field note below to analyze.',
      );
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = ar ? 'ar-EG' : 'en-US';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .slice(event.resultIndex)
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) setNote((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onerror = () => {
        setSpeechNotice(ar ? 'تعذّر الوصول للميكروفون — اكتب الملاحظة أو جرّب منح إذن الصوت.' : 'Mic access error — type your note or allow microphone access.');
        setRecording(false);
        clearInterval(timerRef.current);
      };
      rec.onend = () => {
        setRecording(false);
        clearInterval(timerRef.current);
      };
      recognitionRef.current = rec;
      rec.start();
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setSpeechNotice(ar ? 'تعذّر بدء التسجيل الصوتي — يمكنك الكتابة مباشرة.' : 'Could not start recording — please type your note.');
    }
  };

  const analyzeRecord = async () => {
    const clean = note.trim();
    if (!clean || analyzing) return;
    setAnalyzing(true);
    if (recording) toggleRecording();
    let activeFarm = farm;
    const detected = parseCoordinatesInput(clean);
    if (detected && onJumpToCoords) {
      onJumpToCoords({
        ...detected,
        name: ar ? `أرض (${detected.center_lat.toFixed(3)}, ${detected.center_lng.toFixed(3)})` : `Plot (${detected.center_lat.toFixed(3)}, ${detected.center_lng.toFixed(3)})`,
      });
      activeFarm = { ...farm, center_lat: detected.center_lat, center_lng: detected.center_lng, area_feddans: detected.area_feddans };
    }
    const aiResponse = await askAiAdvisor(`[Segment: ${segment}] ${clean}`, activeFarm, telemetry, labReports, locale, documents);
    const rep = buildStructuredReport({ note: clean, segment, farm: activeFarm, telemetry, labReports, aiResponse, ar });
    setActiveReport(rep);
    setRecords((prev) => [rep, ...prev]);
    setAnalyzing(false);
  };

  const handleUploadFile = async (file) => {
    if (!file || parsingFile) return;
    setParsingFile(true);
    try {
      const parsed = await parseDocumentFile(file);
      onAddDocument?.(parsed);
      const summary = [
        `تم تحليل ملف **${parsed.file_name}** (${parsed.extension?.toUpperCase()} · ${parsed.word_count || 0} كلمة${parsed.page_count ? ` · ${parsed.page_count} صفحة` : ''})`,
        ...(parsed.analysis?.findings || []),
        ...(parsed.analysis?.actions || []).map((a) => `✓ ${a}`),
      ].join('\n');
      setMessages((m) => [
        ...m,
        { role: 'user', text: ar ? `📎 رفع ملف للتحليل: **${file.name}**` : `📎 Uploaded: **${file.name}**` },
        { role: 'assistant', text: summary, badge: ar ? parsed.analysis?.quality?.label_ar : parsed.analysis?.quality?.label_en },
      ]);
      if (parsed.detected_coords && onJumpToCoords) onJumpToCoords(parsed.detected_coords);
      setNote((prev) => prev || (ar ? `تحليل ملف ${parsed.file_name}: ${(parsed.analysis?.findings || []).slice(0, 2).join(' ')}` : `Analysis of ${parsed.file_name}`));
      if (view !== 'chat') setView('chat');
    } catch {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: ar ? `تعذّر فتح "${file.name}" — جرّب PDF نصي أو Word (.docx) أو TXT.` : `Could not open "${file.name}".` },
      ]);
      if (view !== 'chat') setView('chat');
    }
    setParsingFile(false);
  };

  const toggleStep = (reportId, stepId) => {
    const updater = (r) =>
      r.id === reportId ? { ...r, steps: r.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)) } : r;
    setRecords((prev) => prev.map(updater));
    if (activeReport?.id === reportId) setActiveReport((prev) => updater(prev));
  };

  const deleteRecord = (id) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    if (activeReport?.id === id) setActiveReport(null);
  };

  const sendChat = async (q) => {
    const text = (q ?? chatInput).trim();
    if (!text || chatLoading) return;
    setChatInput('');
    setMessages((m) => [...m, { role: 'user', text }]);
    setChatLoading(true);
    const res = await askAiAdvisor(`[Segment: ${segment}] ${text}`, farm, telemetry, labReports, locale, documents);
    setMessages((m) => [...m, { role: 'assistant', text: res.answer, badge: ar ? res.confidence_badge_ar : res.confidence_badge }]);
    setChatLoading(false);
  };

  return (
    <>
      {/* Floating Glowing Madar AI Button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="no-print fixed bottom-5 end-5 z-40 flex items-center gap-2.5 bg-gradient-to-l from-emerald-500 to-sky-600 hover:from-emerald-400 hover:to-sky-500 text-white font-bold px-4 py-3 rounded-full shadow-madar-glow border border-emerald-300/40 transition transform hover:scale-105"
        aria-label={ar ? 'مساعد مدار الذكي' : 'Madar AI Assistant'}
      >
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-200" />
        </span>
        <Bot size={19} />
        <span className="text-xs sm:text-sm hidden sm:inline">{ar ? 'مساعد مدار الذكي' : 'Madar AI'}</span>
      </button>

      {/* Slide-in Drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-50 flex justify-start bg-slate-950/60 backdrop-blur-[2px]">
          <div className="w-full max-w-md h-full madar-panel shadow-2xl flex flex-col border-e border-madar-border">
            {/* Header */}
            <div className="p-4 border-b border-madar-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-orbit-glow">
                  <img src={`${import.meta.env.BASE_URL}madar-logo.png`} alt="Madar" className="w-full h-full object-contain" />
                </div>
                <div>
                  <div className="font-bold text-sm text-white flex items-center gap-1.5">
                    {ar ? 'مساعد مدار الذكي' : 'Madar AI Co-Pilot'}
                    <Sparkles size={13} className="text-madar-glow" />
                  </div>
                  <div className="text-[10px] text-sky-300 flex items-center gap-1">
                    <MapPin size={10} />
                    <span>{Number(farm?.center_lat || 30.8015).toFixed(4)}°N, {Number(farm?.center_lng || 32.5117).toFixed(4)}°E</span>
                    <span>·</span>
                    <Satellite size={10} />
                    <span>NDVI {telemetry?.vegetation?.ndvi_mean ?? 0.24}</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white p-1"><X size={20} /></button>
            </div>

            {/* Segmentation Picker */}
            <div className="px-4 py-2.5 border-b border-madar-border/70 bg-madar-navy/70">
              <div className="text-[10px] text-slate-400 mb-1.5">{ar ? 'اختر دورك لتخصيص التحليل والتوصيات:' : 'Select your role segment:'}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {SEGMENTS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSegment(s.id)}
                    className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition ${segment === s.id ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'border-madar-border text-slate-400 hover:text-slate-200'}`}
                  >
                    {ar ? s.label_ar : s.label_en}
                  </button>
                ))}
              </div>
            </div>

            {/* Internal Mode Tabs */}
            <div className="flex border-b border-madar-border text-xs font-semibold">
              {[
                { id: 'record', Icon: Mic, label: ar ? 'تسجيل وتحليل' : 'Record & Analyze' },
                { id: 'chat', Icon: Send, label: ar ? 'محادثة' : 'Chat' },
                { id: 'history', Icon: History, label: ar ? `السجل (${records.length})` : `History (${records.length})` },
              ].map(({ id, Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setView(id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition ${view === id ? 'border-madar-leaf text-madar-glow bg-emerald-500/10' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                  <Icon size={13} />{label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.csv,.md,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadFile(f);
                  e.target.value = '';
                }}
              />
              {view === 'record' && (
                <>
                  <div className="bg-madar-navy/80 border border-madar-border rounded-2xl p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">
                        {ar ? 'سجّل ملاحظتك أو ارفع ملفاً' : 'Record note or upload file'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={parsingFile}
                          className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-full bg-madar-card hover:bg-slate-800 border border-sky-500/40 text-sky-300"
                        >
                          {parsingFile ? <Loader2 size={12} className="animate-spin" /> : <Paperclip size={12} />}
                          <span>PDF/Word</span>
                        </button>
                        <button
                          type="button"
                          onClick={toggleRecording}
                          className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-full transition ${recording ? 'bg-rose-600 text-white animate-pulse' : 'bg-sky-600 hover:bg-sky-500 text-white'}`}
                        >
                          {recording ? <><MicOff size={12} />{ar ? `إيقاف (${recSeconds}ث)` : `Stop (${recSeconds}s)`}</> : <><Mic size={12} />{ar ? 'صوت' : 'Mic'}</>}
                        </button>
                      </div>
                    </div>
                    {speechNotice && <div className="text-[11px] bg-amber-500/10 border border-amber-500/30 text-amber-200 rounded-lg p-2">{speechNotice}</div>}
                    <textarea
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={ar ? 'مثال: لاحظت ضعف نمو الزيتون في القطاع ب وأريد خطة تسميد وري واضحة لأول شهر...' : 'Example: Olive growth is weak in Zone B and I want a clear 30-day plan...'}
                      className="w-full bg-madar-card border border-madar-border rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-madar-leaf"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_GOALS[locale].map((g) => (
                        <button key={g} onClick={() => setNote(g)} className="text-[10px] text-start bg-madar-card hover:bg-slate-800 border border-madar-border rounded-lg px-2 py-1 text-sky-200">
                          {g}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={analyzeRecord}
                      disabled={!note.trim() || analyzing}
                      className="w-full madar-active-pill text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-40"
                    >
                      <Sparkles size={15} />
                      {analyzing
                        ? (ar ? 'جاري دمج إحداثيات الأرض والستالايت...' : 'Fusing coordinates & satellite data...')
                        : (ar ? 'تحليل التقرير وربطه بصور الستالايت' : 'Analyze with Live Satellite Data')}
                    </button>
                  </div>

                  {activeReport && (
                    <div className="bg-madar-card border border-emerald-500/40 rounded-2xl p-3.5 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                            <FileText size={14} />{ar ? 'تقرير مدار التنفيذي المخصّص' : 'Madar Actionable Field Report'}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{activeReport.coords} · {SEGMENTS.find((s) => s.id === activeReport.segment)?.[ar ? 'label_ar' : 'label_en']}</div>
                        </div>
                        <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                          {ar ? activeReport.confidence_ar : activeReport.confidence_en}
                        </span>
                      </div>

                      <div className="bg-madar-navy/70 rounded-xl p-2.5 text-slate-200 leading-relaxed">
                        <b className="text-sky-300 block mb-1">{ar ? '🔍 التشخيص الميداني:' : 'Diagnosis:'}</b>
                        {renderFormatted(activeReport.diagnosis)}
                      </div>

                      <div>
                        <b className="text-amber-300 block mb-1">{ar ? '🎯 التوصيات ذات الأولوية:' : 'Priority Recommendations:'}</b>
                        <ul className="list-disc list-inside space-y-1 text-slate-200 text-[11px]">
                          {activeReport.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                        </ul>
                      </div>

                      <div>
                        <b className="text-emerald-300 block mb-1.5">{ar ? '📋 خطوات التطبيق على الأرض (اضغط للتعليم):' : 'Ground Execution Checklist:'}</b>
                        <div className="space-y-1.5">
                          {activeReport.steps.map((st) => (
                            <button
                              key={st.id}
                              onClick={() => toggleStep(activeReport.id, st.id)}
                              className={`w-full text-start flex items-start gap-2 p-2 rounded-lg border transition ${st.done ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 line-through' : 'bg-madar-navy/60 border-madar-border text-slate-200'}`}
                            >
                              {st.done ? <CheckSquare size={14} className="shrink-0 mt-0.5 text-emerald-400" /> : <Square size={14} className="shrink-0 mt-0.5 text-slate-400" />}
                              <span className="text-[11px]">{st.text}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t border-madar-border/70">
                        <span className="text-[10px] text-slate-400">{ar ? 'تم حفظ التقرير في السجل' : 'Saved to field history'}</span>
                        <button onClick={() => window.print()} className="flex items-center gap-1 text-[11px] text-sky-300 hover:text-white"><Printer size={12} />{ar ? 'طباعة' : 'Print'}</button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {view === 'chat' && (
                <div className="flex flex-col h-full space-y-2">
                  <div className="flex-1 space-y-2">
                    {messages.length === 0 && (
                      <div className="text-xs text-slate-400 text-center py-6">
                        {ar ? `اسأل عن ${farm?.name_ar} أو الإحداثيات أو المياه والحشائش...` : `Ask anything about ${farm?.name}...`}
                      </div>
                    )}
                    {messages.map((m, i) => (
                      <div key={i} className={`rounded-xl px-3 py-2 text-xs whitespace-pre-line ${m.role === 'user' ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-100 ms-6' : 'bg-madar-card border border-madar-border text-slate-100 me-4'}`}>
                        {renderFormatted(m.text)}
                        {m.badge && <div className="text-[10px] text-emerald-300 mt-1">{m.badge}</div>}
                      </div>
                    ))}
                  </div>
                  <form onSubmit={(e) => { e.preventDefault(); sendChat(); }} className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={parsingFile}
                      title={ar ? 'رفع PDF أو Word للتحليل' : 'Upload PDF / Word'}
                      className="bg-madar-card hover:bg-slate-800 border border-madar-border px-2.5 rounded-xl text-sky-300"
                    >
                      {parsingFile ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />}
                    </button>
                    <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder={ar ? 'اكتب سؤالك أو ارفع PDF/Word...' : 'Ask or upload PDF/Word...'} className="flex-1 bg-madar-card border border-madar-border rounded-xl px-3 py-2 text-xs text-white" />
                    <button type="submit" className="madar-active-pill px-3 rounded-xl text-white"><Send size={14} /></button>
                  </form>
                </div>
              )}

              {view === 'history' && (
                <div className="space-y-2">
                  {records.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-10">
                      {ar ? 'لا توجد تقارير محفوظة بعد. سجّل أول ملاحظة من تبويب "تسجيل وتحليل".' : 'No saved records yet.'}
                    </div>
                  ) : (
                    records.map((rec) => (
                      <div key={rec.id} className="bg-madar-card border border-madar-border rounded-xl p-3 text-xs space-y-1.5">
                        <div className="flex justify-between items-start gap-2">
                          <button onClick={() => { setActiveReport(rec); setView('record'); }} className="text-start font-bold text-white hover:text-emerald-300 line-clamp-2">
                            {rec.user_note}
                          </button>
                          <button onClick={() => deleteRecord(rec.id)} className="text-slate-500 hover:text-rose-400"><Trash2 size={14} /></button>
                        </div>
                        <div className="text-[10px] text-slate-400 flex justify-between">
                          <span>{rec.coords}</span>
                          <span>{rec.steps.filter((s) => s.done).length}/{rec.steps.length} {ar ? 'منفذ' : 'done'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
