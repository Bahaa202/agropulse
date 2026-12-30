import { useState } from 'react';
import { Bot, Send, ShieldCheck, BookOpen } from 'lucide-react';
import { askAiAdvisor } from '../data/api';

const QUICK_PROMPTS = {
  ar: [
    'ليه الفول السوداني فشل في القطاع ب وإزاي أعالجه؟',
    'هل مياه البئر مناسبة للزيتون وما هي خطة الغسيل؟',
    'إزاي أقضي على الحلفا والعاقول في القطاع ج؟',
    'أعطني برنامج التسميد وتعديل التربة لأول شهر',
  ],
  en: [
    'Why did peanut fail in Zone B and how can we fix it?',
    'Is the groundwater suitable for olive with leaching?',
    'How do we control halfa grass and camelthorn in Zone C?',
    'Give me the Year-1 first-month soil conditioning plan',
  ],
};

const renderFormatted = (text) =>
  String(text || '')
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-bold text-white">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={idx} className="px-1 py-0.5 rounded bg-slate-900/80 text-emerald-300 text-[0.9em]">{part.slice(1, -1)}</code>;
      }
      return <span key={idx}>{part}</span>;
    });

export default function AiAdvisorView({ locale, t, farm, telemetry, labReports }) {
  const ar = locale === 'ar';
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      mode: 'rule_fallback',
      confidence_badge_ar: farm?.well_info?.lab_tested ? t.labCalibrated : t.satEstimate,
      sources: ['docs/agronomy-kb/crops.json', 'docs/agronomy-kb/water_salinity.json'],
      text: ar
        ? `أهلاً بك في المستشار الزراعي الذكي لمدار (RAG). كل إجاباتي مُقيّدة ببيانات **${farm?.name_ar}** وقاعدة المعرفة الزراعية المصرية لتفادي أي معلومات غير دقيقة.`
        : `Welcome to the Madar grounded RAG advisor. Responses are strictly grounded in **${farm?.name}** telemetry, uploaded lab reports, and our Egyptian agronomy KB.`,
    },
  ]);

  const send = async (q) => {
    const question = (q ?? input).trim();
    if (!question || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setLoading(true);
    const res = await askAiAdvisor(question, farm, telemetry, labReports, locale);
    setMessages((m) => [
      ...m,
      { role: 'assistant', text: res.answer, mode: res.mode, confidence_badge_ar: ar ? res.confidence_badge_ar : res.confidence_badge, sources: res.sources || [] },
    ]);
    setLoading(false);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col h-[calc(100vh-200px)] min-h-[480px]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2 text-emerald-400 font-bold">
          <Bot size={20} />
          <h3>{ar ? 'المستشار الزراعي الذكي — Gemini RAG + Fallback حتمي' : 'Grounded AI Advisor — Gemini RAG'}</h3>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
            <ShieldCheck size={13} className="text-emerald-400" />
            {ar ? 'مانع الهلوسة مفعّل' : 'Anti-Hallucination Active'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll py-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-3xl rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${m.role === 'user' ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-100' : 'bg-slate-800 border border-slate-700 text-slate-100'}`}>
              <div>{renderFormatted(m.text)}</div>
              {m.role === 'assistant' && (
                <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-slate-700/70 text-[10px] text-slate-400">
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
        {loading && <div className="text-xs text-slate-400 px-2">{ar ? 'جاري تحليل بيانات الستالايت وقاعدة المعرفة...' : 'Analyzing telemetry and agronomy KB...'}</div>}
      </div>

      <div className="flex flex-wrap gap-2 pb-2.5">
        {QUICK_PROMPTS[locale].map((p) => (
          <button key={p} onClick={() => send(p)} className="text-[11px] bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-full px-3 py-1 text-slate-200 transition">
            {p}
          </button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={ar ? 'اسأل عن التربة، ملوحة البئر، الحشائش، أو التسميد...' : 'Ask about soil zones, groundwater EC, weeds, or NPK...'}
          className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
        />
        <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-xl flex items-center gap-1.5 font-semibold text-sm">
          <Send size={15} /><span>{ar ? 'إرسال' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
