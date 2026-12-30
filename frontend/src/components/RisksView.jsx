import { useState } from 'react';
import {
  ShieldAlert, Wind, ThermometerSun, Droplets, CloudRain, Snowflake,
  Mountain, Bug, CheckSquare, Square, Sprout,
} from 'lucide-react';

const DISASTERS = [
  {
    id: 'dust_wind',
    Icon: Wind,
    color: 'amber',
    title_ar: 'عواصف ترابية ورياح خماسين',
    title_en: 'Khamsin Dust & Wind Storms',
    score: 74,
    horizon_ar: 'إنذار متوسط خلال 48–72 ساعة',
    loss_pct: 22,
    recovery_pct: 84,
    triggers_ar: 'سرعة رياح متوقعة تتجاوز 32 كم/س — خطر تساقط أزهار وانجراف رمال حول الشتلات الفتية.',
    protocol_ar: [
      'إيقاف أي رش ورقي أو مبيدات قبل العاصفة بـ 24 ساعة لتجنب الانجراف.',
      'رية وقائية خفيفة مساء اليوم السابق لتثبيت سطح التربة الرملية وتقليل الإجهاد.',
      'تثبيت دعامات شتلات الزيتون الصغيرة وفحص مصدات الرياح في الاتجاه الشمالي الغربي.',
    ],
    cultivars_ar: 'زيتون بيكوال، جوجوبا، نخيل برحي',
  },
  {
    id: 'salinity_drought',
    Icon: Droplets,
    color: 'rose',
    title_ar: 'تملّح الجذور وإجهاد الجفاف',
    title_en: 'Root-Zone Salinity & Drought Spike',
    score: 82,
    horizon_ar: 'خطر مرتفع مستمر (سيناء / أراضي رملية)',
    loss_pct: 38,
    recovery_pct: 79,
    triggers_ar: 'ارتفاع ملوحة البئر التقديرية (EC 3.4 dS/m) مع سرعة فقد الرطوبة بالقطاع ب الرملي الخشن.',
    protocol_ar: [
      'تطبيق معامل غسيل 15%–20% إضافي فوق احتياج الري لطرد الأملاح خارج منطقة الجذور.',
      'حقن هيوميك وفولفيك أسيد شهرياً وتقسيم الري لنبضتين قصيرتين فجراً ومساءً.',
      'إيقاف التسميد باليوريا/الكلوريد واستبداله بسلفات البوتاسيوم وسلفات النشادر.',
    ],
    cultivars_ar: 'شعير جيزة 137، بنجر سكر، نخيل مجدول، جوجوبا',
  },
  {
    id: 'heatwave',
    Icon: ThermometerSun,
    color: 'orange',
    title_ar: 'موجات حر وارتفاع البخر (ET₀)',
    title_en: 'Heatwaves & ET₀ Spike',
    score: 68,
    horizon_ar: 'احتمال موسمي مرتفع (أبريل – سبتمبر)',
    loss_pct: 28,
    recovery_pct: 81,
    triggers_ar: 'تجاوز الحرارة العظمى 38°م يرفع فقد الماء ويحرق أوراق الشتلات الحديثة.',
    protocol_ar: [
      'تقديم موعد الري إلى ساعات الفجر الأولى وتجنب الري وقت الظهيرة.',
      'تغطية حلقات الأشجار بالملش العضوي (قش/كومبوست) لتخفيض حرارة التربة 4–6 درجات.',
      'رش سيليكات البوتاسيوم أو الكاولين قبل الموجة لرفع تحمل الإجهاد الحراري.',
    ],
    cultivars_ar: 'نخيل، جوجوبا، رمان منفلوطي',
  },
  {
    id: 'flood_logging',
    Icon: CloudRain,
    color: 'sky',
    title_ar: 'سيول وتجمّع مياه بالمنخفضات',
    title_en: 'Flash Flood & Waterlogging Risk',
    score: 49,
    horizon_ar: 'متوسط خلال موسم الشتاء بسيناء',
    loss_pct: 19,
    recovery_pct: 90,
    triggers_ar: 'القطاع ج منخفض طبوغرافياً وبه تجمع رطوبة موضعي يرفع احتمال تغدق الجذور وتعفنها.',
    protocol_ar: [
      'فتح وتطهير مصارف سطحية جانبية حول القطاع ج قبل أي نوة مطرية.',
      'فحص ضغط ووصلات شبكة التنقيط للتأكد من عدم وجود تسريب دائم في البقعة الرطبة.',
      'تخفيف الري 48 ساعة بعد الأمطار التي تتجاوز 5 مم.',
    ],
    cultivars_ar: 'أشجار ذات صرف محسن ومصاطب مرتفعة',
  },
  {
    id: 'frost',
    Icon: Snowflake,
    color: 'cyan',
    title_ar: 'الصقيع الليلي الشتوي',
    title_en: 'Winter Night Frost Alert',
    score: 36,
    horizon_ar: 'منخفض–متوسط (ديسمبر – فبراير فجراً)',
    loss_pct: 16,
    recovery_pct: 88,
    triggers_ar: 'انخفاض الحرارة الصغرى ليلاً تحت 4°م في المناطق الصحراوية المكشوفة.',
    protocol_ar: [
      'تفعيل رية دافئة خفيفة مساء الليالي الأشد برودة لرفع الكتلة الحرارية حول الجذور.',
      'تأجيل التسميد الأزوتي السريع في قلب الشتاء لتجنب النموات الغضة الحساسة.',
      'استخدام الأحماض الأمينية والطحالب البحرية لتقوية مقاومة الأنسجة.',
    ],
    cultivars_ar: 'قمح، شعير، زيتون، بنجر سكر',
  },
];

const PEST_RADAR = [
  { id: 'spider_mite', kind: 'insect', name_ar: 'العنكبوت الأحمر', risk: 76, trigger_ar: 'طقس جاف حار + غبار على الأوراق', scout_ar: 'افحص السطح السفلي للأوراق بعدسة يدوية بحثاً عن خيوط دقيقة.', prev_ar: 'غسيل الأوراق صباحاً وكبريت ميكروني أو أكاروسات اختيارية عند اللزوم.' },
  { id: 'olive_fly', kind: 'insect', name_ar: 'ذبابة ثمار الزيتون', risk: 61, trigger_ar: 'حرارة معتدلة (20–28°م) ورطوبة صباحية', scout_ar: 'نصب مصائد فورمونية/غذائية أسبوعياً (1 مصيدة/5 فدان).', prev_ar: 'الرش الموضعي الجزئي بالطعوم الجاذبة وجمع الثمار المصابة.' },
  { id: 'powdery_mildew', kind: 'fungal', name_ar: 'البياض الدقيقي', risk: 52, trigger_ar: 'تباين حرارة ليل/نهار مع رطوبة نسبية عالية', scout_ar: 'مراقبة ظهور مسحوق أبيض على البراعم الجديدة والنموات الطرفية.', prev_ar: 'تحسين التهوية بالتقليم والوقاية بالكبريت الزراعي.' },
  { id: 'root_rot', kind: 'fungal', name_ar: 'أعفان الجذور (القطاع ج)', risk: 67, trigger_ar: 'رطوبة زائدة متكررة في المنخفضات مع ملوحة', scout_ar: 'فحص الشعيرات الجذرية في البقعة الرطبة عند اصفرار مفاجئ.', prev_ar: 'ضبط الري ومنع التسريب وحقن ترايكودرما حيوية بعد تجفيف جزئي.' },
  { id: 'aphids', kind: 'insect', name_ar: 'المنّ والذبابة البيضاء', risk: 58, trigger_ar: 'وجود حشائش حدّية (نجيل/حلفا) تستضيف الآفة', scout_ar: 'مصائد صفراء لاصقة وفحص القمم النامية أسبوعياً.', prev_ar: 'إزالة الحشائش المحيطة بالحدود واستخدام زيوت معدنية صيفية/صابون بوتاسي.' },
  { id: 'leaf_miner', kind: 'insect', name_ar: 'صانعات الأنفاق', risk: 44, trigger_ar: 'نموات خضرية غضة في الربيع والخريف', scout_ar: 'رصد الخطوط الفضية الملتوية على الأوراق الصغيرة.', prev_ar: 'موازنة الأزوت وتجنب الإفراط في التسميد الخضري.' },
];

export default function RisksView({ locale, farm, telemetry }) {
  const ar = locale === 'ar';
  const [pestFilter, setPestFilter] = useState('all');
  const [checked, setChecked] = useState({});
  const forecast = telemetry?.climate_risk?.forecast_14d || [];
  const overallScore = Math.round(DISASTERS.reduce((s, d) => s + d.score, 0) / DISASTERS.length);
  const filteredPests = pestFilter === 'all' ? PEST_RADAR : PEST_RADAR.filter((p) => p.kind === pestFilter);

  const toggle = (key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-4">
      {/* Header Summary */}
      <div className="madar-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldAlert size={22} className="text-amber-400" />
            {ar ? 'منظومة الإنذار المبكر وتوقع المخاطر المناخية والجغرافية' : 'Early Warning & Climate/Geographic Risk Forecast'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {ar ? `${farm?.name_ar} · تنبؤ استباقي لـ 14 يوماً لحماية المحصول وتقليل الخسائر` : `${farm?.name} · 14-day proactive protection forecast`}
          </p>
        </div>
        <div className="flex items-center gap-3 bg-madar-navy border border-amber-500/40 rounded-2xl px-4 py-2.5">
          <div>
            <div className="text-[10px] text-slate-400">{ar ? 'مؤشر المخاطر العام' : 'Overall Risk'}</div>
            <div className="text-xs font-bold text-amber-300">{ar ? 'متوسط إلى مرتفع' : 'Moderate–High'}</div>
          </div>
          <div className="text-2xl font-black text-amber-400">{overallScore}/100</div>
        </div>
      </div>

      {/* 5 Climate Disaster Early-Warning Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {DISASTERS.map((d) => {
          const Icon = d.Icon;
          return (
            <div key={d.id} className="madar-panel rounded-2xl p-4 space-y-3 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-madar-navy border border-madar-border flex items-center justify-center text-amber-400 shrink-0">
                    <Icon size={18} />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-white">{ar ? d.title_ar : d.title_en}</div>
                    <div className="text-[10px] text-sky-300">{d.horizon_ar}</div>
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-black px-2.5 py-1 rounded-full ${d.score >= 70 ? 'bg-rose-500/20 text-rose-300' : d.score >= 50 ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {d.score}%
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{d.triggers_ar}</p>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-center">
                <div className="bg-rose-500/10 border border-rose-500/25 rounded-lg p-1.5 text-rose-200">
                  {ar ? `خسارة محتملة: -${d.loss_pct}%` : `Est. Loss: -${d.loss_pct}%`}
                </div>
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-1.5 text-emerald-200">
                  {ar ? `حماية/تعافٍ: ${d.recovery_pct}%` : `Recovery: ${d.recovery_pct}%`}
                </div>
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="text-[11px] font-semibold text-emerald-300">{ar ? 'بروتوكول الاستعداد (اضغط للتنفيذ):' : 'Preparedness Checklist:'}</div>
                {d.protocol_ar.map((step, i) => {
                  const key = `${d.id}-${i}`;
                  const done = Boolean(checked[key]);
                  return (
                    <button
                      key={key}
                      onClick={() => toggle(key)}
                      className={`w-full text-start flex items-start gap-2 text-[11px] p-2 rounded-lg border transition ${done ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 line-through' : 'bg-madar-navy/70 border-madar-border text-slate-300'}`}
                    >
                      {done ? <CheckSquare size={13} className="shrink-0 mt-0.5 text-emerald-400" /> : <Square size={13} className="shrink-0 mt-0.5 text-slate-500" />}
                      <span>{step}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-madar-border/60 text-[10px] text-slate-400 flex items-center gap-1.5">
                <Sprout size={12} className="text-madar-glow" />
                <span>{ar ? `أصناف مقاومة: ${d.cultivars_ar}` : `Resilient: ${d.cultivars_ar}`}</span>
              </div>
            </div>
          );
        })}

        {/* Geographic / Topographic Risk Card */}
        <div className="madar-panel rounded-2xl p-4 space-y-3 border border-sky-500/35">
          <div className="flex items-center gap-2 font-bold text-sm text-sky-300">
            <Mountain size={18} />
            <span>{ar ? 'المخاطر الجغرافية والطوبوغرافية للقطعة' : 'Geographic & Topographic Profile'}</span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5">
              <b className="text-orange-300 block">{ar ? '• ميل وتجمع رطوبة (القطاع ج):' : '• Drainage Depression (Zone C):'}</b>
              <span className="text-slate-300 text-[11px]">{ar ? 'منخفض موضعي يشجع نمو الحلفا والسعد وتراكم الأملاح بعد الأمطار أو تسريب النقاطات.' : 'Low pocket collects moisture, weeds, and salt.'}</span>
            </div>
            <div className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5">
              <b className="text-amber-300 block">{ar ? '• مرتفع جيري نشط (القطاع د):' : '• Calcareous Ridge (Zone D):'}</b>
              <span className="text-slate-300 text-[11px]">{ar ? 'نسبة كربونات كالسيوم عالية (24%) تثبت الفوسفور والحديد دون كبريت وFe-EDDHA.' : '24% active lime locks P and Fe.'}</span>
            </div>
            <div className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5">
              <b className="text-rose-300 block">{ar ? '• انجراف رمال وغسل سريع (القطاع ب):' : '• Coarse Sand Drift (Zone B):'}</b>
              <span className="text-slate-300 text-[11px]">{ar ? 'رمل 87% يفقد المياه والسماد سريعاً — يُوصى بمصدات رياح شمال غرب وكومبوست.' : '87% sand drains fast — add NW windbreaks & compost.'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 14-Day Weather & Spray Safety Strip */}
      <section className="madar-panel rounded-2xl p-4 space-y-3">
        <div className="text-sm font-bold text-white flex items-center gap-2">
          <CloudRain size={17} className="text-sky-400" />
          {ar ? 'توقعات الـ 14 يوماً القادمة ونافذة أمان الرش' : '14-Day Forecast & Pesticide Spray Safety'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-center text-[11px]">
          {forecast.map((d) => (
            <div key={d.date} className={`rounded-xl p-2.5 border ${d.spray_safe ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100' : 'bg-rose-500/10 border-rose-500/35 text-rose-100'}`}>
              <div className="text-[10px] text-slate-300 font-semibold">{d.date.slice(5)}</div>
              <div className="font-black text-sm mt-0.5">{d.temp_max_c}° <span className="text-[10px] font-normal text-slate-400">/ {d.temp_min_c}°</span></div>
              <div className="text-[10px] text-slate-300 mt-0.5">💨 {d.wind_kmh} · ET₀ {d.et0_mm}</div>
              <div className={`mt-1 text-[10px] font-bold rounded-full py-0.5 ${d.spray_safe ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                {d.spray_safe ? (ar ? 'آمن للرش' : 'Safe') : (ar ? 'تجنب الرش' : 'Avoid')}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pest & Disease Radar */}
      <section className="madar-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm text-white">
            <Bug size={18} className="text-rose-400" />
            <span>{ar ? 'رادار الآفات والأمراض المبكر (حرارة + رطوبة + رياح)' : 'Early Pest & Disease Radar'}</span>
          </div>
          <div className="flex gap-1.5 text-xs">
            {[
              { id: 'all', label: ar ? 'الكل' : 'All' },
              { id: 'insect', label: ar ? 'حشرية' : 'Insect' },
              { id: 'fungal', label: ar ? 'فطرية' : 'Fungal' },
            ].map((f) => (
              <button key={f.id} onClick={() => setPestFilter(f.id)} className={`px-3 py-1 rounded-full border transition ${pestFilter === f.id ? 'bg-emerald-600 border-emerald-400 text-white' : 'border-madar-border text-slate-300 hover:text-white'}`}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredPests.map((p) => (
            <div key={p.id} className="bg-madar-navy/70 border border-madar-border rounded-xl p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{p.name_ar}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.risk >= 65 ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>{p.risk}%</span>
              </div>
              <p className="text-[11px] text-slate-400"><b>{ar ? 'المحفّز:' : 'Trigger:'}</b> {p.trigger_ar}</p>
              <p className="text-[11px] text-sky-200"><b>{ar ? 'الفحص الميداني:' : 'Scouting:'}</b> {p.scout_ar}</p>
              <p className="text-[11px] text-emerald-300"><b>{ar ? 'الوقاية:' : 'Prevention:'}</b> {p.prev_ar}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
