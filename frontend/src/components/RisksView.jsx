import { useState } from 'react';
import {
  ShieldAlert, Wind, ThermometerSun, Droplets, CloudRain, Snowflake,
  Mountain, Bug, CheckSquare, Square, Sprout, RefreshCw, Gauge, MapPin, AlertTriangle,
} from 'lucide-react';
import { formatCoords } from '../utils/coordinates';

const PEST_RADAR = [
  { id: 'spider_mite', kind: 'insect', name_ar: 'العنكبوت الأحمر', risk: 76, trigger_ar: 'طقس جاف حار + غبار على الأوراق', scout_ar: 'افحص السطح السفلي للأوراق بعدسة يدوية بحثاً عن خيوط دقيقة.', prev_ar: 'غسيل الأوراق صباحاً وكبريت ميكروني أو أكاروسات اختيارية عند اللزوم.' },
  { id: 'olive_fly', kind: 'insect', name_ar: 'ذبابة ثمار الزيتون', risk: 61, trigger_ar: 'حرارة معتدلة (20–28°م) ورطوبة صباحية', scout_ar: 'نصب مصائد فورمونية/غذائية أسبوعياً (1 مصيدة/5 فدان).', prev_ar: 'الرش الموضعي الجزئي بالطعوم الجاذبة وجمع الثمار المصابة.' },
  { id: 'powdery_mildew', kind: 'fungal', name_ar: 'البياض الدقيقي', risk: 52, trigger_ar: 'تباين حرارة ليل/نهار مع رطوبة نسبية عالية', scout_ar: 'مراقبة ظهور مسحوق أبيض على البراعم الجديدة والنموات الطرفية.', prev_ar: 'تحسين التهوية بالتقليم والوقاية بالكبريت الزراعي.' },
  { id: 'root_rot', kind: 'fungal', name_ar: 'أعفان الجذور (القطاع المنخفض)', risk: 67, trigger_ar: 'رطوبة زائدة متكررة في المنخفضات مع ملوحة', scout_ar: 'فحص الشعيرات الجذرية في البقعة الرطبة عند اصفرار مفاجئ.', prev_ar: 'ضبط الري ومنع التسريب وحقن ترايكودرما حيوية بعد تجفيف جزئي.' },
  { id: 'aphids', kind: 'insect', name_ar: 'المنّ والذبابة البيضاء', risk: 58, trigger_ar: 'وجود حشائش حدّية (نجيل/حلفا) تستضيف الآفة', scout_ar: 'مصائد صفراء لاصقة وفحص القمم النامية أسبوعياً.', prev_ar: 'إزالة الحشائش المحيطة بالحدود واستخدام زيوت معدنية صيفية/صابون بوتاسي.' },
  { id: 'leaf_miner', kind: 'insect', name_ar: 'صانعات الأنفاق', risk: 44, trigger_ar: 'نموات خضرية غضة في الربيع والخريف', scout_ar: 'رصد الخطوط الفضية الملتوية على الأوراق الصغيرة.', prev_ar: 'موازنة الأزوت وتجنب الإفراط في التسميد الخضري.' },
];

export default function RisksView({ locale, farm, telemetry, weather, weatherLoading, onRefreshWeather }) {
  const ar = locale === 'ar';
  const [pestFilter, setPestFilter] = useState('all');
  const [checked, setChecked] = useState({});

  const daily = weather?.daily || telemetry?.climate_risk?.forecast_14d || [];
  const cur = weather?.current;
  const liveAlerts = weather?.alerts || [];
  const maxWind7 = daily.slice(0, 7).length ? Math.max(...daily.slice(0, 7).map((d) => Number(d.wind_kmh || 0))) : 16;
  const maxGust7 = daily.slice(0, 7).length ? Math.max(...daily.slice(0, 7).map((d) => Number(d.gusts_kmh || d.wind_kmh || 0))) : 24;
  const totalRain7 = daily.slice(0, 7).reduce((s, d) => s + Number(d.rain_mm || 0), 0);
  const maxTemp7 = daily.slice(0, 7).length ? Math.max(...daily.slice(0, 7).map((d) => Number(d.temp_max_c || 24))) : 24;
  const minTemp7 = daily.slice(0, 7).length ? Math.min(...daily.slice(0, 7).map((d) => Number(d.temp_min_c || 12))) : 12;
  const ec = Number(farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);

  const disasters = [
    {
      id: 'dust_wind',
      Icon: Wind,
      title_ar: 'النّوات والعواصف الهوائية والرياح',
      title_en: 'Nawas, Dust & High-Wind Storms',
      score: Math.min(95, Math.max(25, Math.round(maxGust7 * 1.35))),
      horizon_ar: ar ? `أقصى هبّات 7 أيام: ${Math.round(maxGust7)} كم/س` : `7d max gusts: ${Math.round(maxGust7)} km/h`,
      triggers_ar: ar ? `سرعة الرياح المتوقعة تصل إلى ${Math.round(maxWind7)} كم/س والهبّات ${Math.round(maxGust7)} كم/س على إحداثيات الأرض.` : `Forecast peak winds ${Math.round(maxWind7)} km/h (gusts ${Math.round(maxGust7)} km/h).`,
      protocol_ar: [
        'إيقاف أي رش ورقي أو مبيدات قبل العاصفة بـ 24 ساعة لتجنب الانجراف.',
        'رية وقائية خفيفة مساءً لتثبيت سطح التربة الرملية وتقليل الإجهاد.',
        'تثبيت دعامات الشتلات وفحص مصدات الرياح في الاتجاه الشمالي الغربي.',
      ],
      cultivars_ar: 'زيتون بيكوال، جوجوبا، نخيل برحي',
    },
    {
      id: 'flood_logging',
      Icon: CloudRain,
      title_ar: 'السيول والأمطار الغزيرة وتغدق المنخفضات',
      title_en: 'Flash Flood & Heavy Rain Risk',
      score: Math.min(95, Math.max(18, Math.round(18 + totalRain7 * 3.2))),
      horizon_ar: ar ? `إجمالي أمطار 7 أيام: ${totalRain7.toFixed(1)} مم` : `7d rain total: ${totalRain7.toFixed(1)} mm`,
      triggers_ar: ar ? `متوقع هطول إجمالي ${totalRain7.toFixed(1)} مم خلال الأسبوع القادم — راقب المنخفضات ومجاري السيول.` : `Total ${totalRain7.toFixed(1)} mm rain expected in next 7 days.`,
      protocol_ar: [
        'فتح وتطهير مصارف سطحية جانبية حول البقع المنخفضة قبل أي نوة مطرية.',
        'فحص ضغط ووصلات شبكة التنقيط لمنع تجمع المياه المزمن.',
        'تخفيف الري 48 ساعة بعد الأمطار التي تتجاوز 5 مم.',
      ],
      cultivars_ar: 'أشجار على مصاطب مرتفعة وصرف محسّن',
    },
    {
      id: 'heatwave',
      Icon: ThermometerSun,
      title_ar: 'موجات الحر ورياح الخماسين والبخر (ET₀)',
      title_en: 'Heatwaves & ET₀ Spike',
      score: Math.min(95, Math.max(22, Math.round((maxTemp7 - 16) * 3.2))),
      horizon_ar: ar ? `أعلى حرارة متوقعة: ${maxTemp7.toFixed(1)}°م` : `Peak temp: ${maxTemp7.toFixed(1)}°C`,
      triggers_ar: ar ? `ذروة الحرارة ${maxTemp7.toFixed(1)}°م خلال 7 أيام — كل ارتفاع فوق 35°م يرفع فقد الماء سريعاً.` : `Peak ${maxTemp7.toFixed(1)}°C forecast in the next 7 days.`,
      protocol_ar: [
        'تقديم موعد الري إلى ساعات الفجر الأولى وتجنب الري وقت الظهيرة.',
        'تغطية حلقات الأشجار بالملش العضوي لتخفيض حرارة التربة 4–6 درجات.',
        'رش سيليكات البوتاسيوم أو الكاولين قبل الموجة لرفع تحمل الإجهاد الحراري.',
      ],
      cultivars_ar: 'نخيل، جوجوبا، رمان منفلوطي',
    },
    {
      id: 'frost',
      Icon: Snowflake,
      title_ar: 'الصقيع الليلي وموجات البرد',
      title_en: 'Winter Night Frost Alert',
      score: Math.min(95, Math.max(15, Math.round(minTemp7 <= 2 ? 90 : minTemp7 <= 6 ? 62 : Math.max(18, 46 - minTemp7 * 2)))),
      horizon_ar: ar ? `أدنى حرارة ليلية: ${minTemp7.toFixed(1)}°م` : `Min night temp: ${minTemp7.toFixed(1)}°C`,
      triggers_ar: ar ? `الصغرى تنخفض إلى ${minTemp7.toFixed(1)}°م — احذر من الصقيع إذا هبطت تحت 4°م بالمناطق المكشوفة.` : `Night low reaches ${minTemp7.toFixed(1)}°C.`,
      protocol_ar: [
        'تفعيل رية دافئة خفيفة مساء الليالي الأشد برودة لرفع الكتلة الحرارية حول الجذور.',
        'تأجيل التسميد الأزوتي السريع في قلب البرد لتجنب النموات الغضة الحساسة.',
        'استخدام الأحماض الأمينية والطحالب البحرية لتقوية مقاومة الأنسجة.',
      ],
      cultivars_ar: 'قمح، شعير، زيتون، بنجر سكر',
    },
    {
      id: 'salinity_drought',
      Icon: Droplets,
      title_ar: 'تملّح الجذور وإجهاد الجفاف التراكمي',
      title_en: 'Root-Zone Salinity & Drought Spike',
      score: Math.min(96, Math.max(30, Math.round(ec * 22))),
      horizon_ar: `EC ${ec} dS/m`,
      triggers_ar: ar ? `ملوحة البئر (${ec} dS/m) ترفع تراكم الأملاح حول النقاطات خاصة مع الرياح الجافة.` : `Well EC (${ec} dS/m) elevates salt accumulation risk.`,
      protocol_ar: [
        'تطبيق معامل غسيل 15%–20% إضافي فوق احتياج الري لطرد الأملاح خارج منطقة الجذور.',
        'حقن هيوميك وفولفيك أسيد شهرياً وتقسيم الري لنبضتين قصيرتين فجراً ومساءً.',
        'استبدال اليوريا/الكلوريد بسلفات البوتاسيوم وسلفات النشادر.',
      ],
      cultivars_ar: 'شعير جيزة 137، بنجر سكر، نخيل مجدول، جوجوبا',
    },
  ];

  const overallScore = Math.round(disasters.reduce((s, d) => s + d.score, 0) / disasters.length);
  const filteredPests = pestFilter === 'all' ? PEST_RADAR : PEST_RADAR.filter((p) => p.kind === pestFilter);
  const toggle = (key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-4">
      {/* Live Open-Meteo Weather Hero scoped to EXACT Parcel Coordinates */}
      <div className="madar-panel rounded-2xl p-4 space-y-4 border border-sky-500/35">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <ShieldAlert size={20} className="text-amber-400" />
                {ar ? 'الطقس المباشر ومنظومة الإنذار المبكر' : 'Live Weather & Extreme Hazard Early Warning'}
              </h2>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${weather?.live ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-amber-500/15 border-amber-400/40 text-amber-300'}`}>
                ● {weather?.live ? (ar ? 'طقس حي مباشر (Open-Meteo)' : 'Live Open-Meteo API') : (ar ? 'توقعات موسمية مخزّنة' : 'Seasonal Fallback')}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              <span>{ar ? farm?.name_ar : farm?.name}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <MapPin size={12} />
                <bdi dir="ltr" className="font-mono tabular-nums">{formatCoords(farm?.center_lat, farm?.center_lng, 6)}</bdi>
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshWeather}
              disabled={weatherLoading}
              className="flex items-center gap-1.5 bg-madar-navy hover:bg-madar-card border border-madar-border text-sky-300 text-xs px-3 py-2 rounded-xl disabled:opacity-50"
            >
              <RefreshCw size={13} className={weatherLoading ? 'animate-spin' : ''} />
              {ar ? 'تحديث الطقس' : 'Refresh'}
            </button>
            <div className="bg-madar-navy border border-amber-500/40 rounded-xl px-3 py-1.5 text-center">
              <div className="text-[10px] text-slate-400">{ar ? 'مؤشر المخاطر' : 'Risk'}</div>
              <b className="text-base text-amber-400 font-black">{overallScore}/100</b>
            </div>
          </div>
        </div>

        {/* Live Current Conditions KPIs */}
        {cur && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
            <div className="bg-madar-navy/90 border border-madar-border rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">{ar ? 'الحرارة الآن' : 'Temp Now'}</div>
              <b dir="ltr" className="text-lg font-black text-white">{cur.temp_c}°C</b>
              <div className="text-[10px] text-sky-300 truncate">{ar ? cur.desc?.ar : cur.desc?.en}</div>
            </div>
            <div className="bg-madar-navy/90 border border-madar-border rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">{ar ? 'الرطوبة النسبية' : 'Humidity'}</div>
              <b dir="ltr" className="text-lg font-black text-sky-300">{cur.humidity_pct}%</b>
              <div className="text-[10px] text-slate-400">{ar ? `الإحساس ${cur.apparent_c}°` : `Feels ${cur.apparent_c}°`}</div>
            </div>
            <div className="bg-madar-navy/90 border border-madar-border rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">{ar ? 'سرعة الرياح' : 'Wind Speed'}</div>
              <b dir="ltr" className="text-lg font-black text-emerald-300">{cur.wind_kmh} <span className="text-[10px] font-normal">km/h</span></b>
              <div className="text-[10px] text-slate-400">{ar ? 'مستمرة الآن' : 'Sustained'}</div>
            </div>
            <div className="bg-madar-navy/90 border border-madar-border rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">{ar ? 'هبّات الرياح' : 'Wind Gusts'}</div>
              <b dir="ltr" className={`text-lg font-black ${cur.wind_gusts_kmh >= 38 ? 'text-amber-400' : 'text-white'}`}>{cur.wind_gusts_kmh} <span className="text-[10px] font-normal">km/h</span></b>
              <div className="text-[10px] text-slate-400">{cur.wind_gusts_kmh >= 38 ? (ar ? 'نشطة' : 'Strong') : (ar ? 'مستقرة' : 'Calm')}</div>
            </div>
            <div className="bg-madar-navy/90 border border-madar-border rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">{ar ? 'الأمطار الحالية' : 'Rain Now'}</div>
              <b dir="ltr" className="text-lg font-black text-sky-400">{cur.rain_mm} <span className="text-[10px] font-normal">mm</span></b>
              <div className="text-[10px] text-slate-400">{ar ? `أسبوعياً ${totalRain7.toFixed(1)} مم` : `7d: ${totalRain7.toFixed(1)} mm`}</div>
            </div>
            <div className="bg-madar-navy/90 border border-madar-border rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1"><Gauge size={11} />{ar ? 'الضغط الجوي' : 'Pressure'}</div>
              <b dir="ltr" className="text-lg font-black text-slate-100">{cur.pressure_hpa} <span className="text-[10px] font-normal">hPa</span></b>
              <div className="text-[10px] text-slate-400">{cur.pressure_hpa < 1005 ? (ar ? 'منخفض جوي!' : 'Low!') : (ar ? 'مستقر' : 'Normal')}</div>
            </div>
          </div>
        )}

        {/* Active Extreme Weather Alerts (Nawas, Cyclones, Flash Floods, Heatwaves, Frost) */}
        {liveAlerts.length > 0 ? (
          <div className="space-y-2">
            {liveAlerts.map((al) => (
              <div key={al.id} className={`rounded-xl p-3 border flex items-start gap-2.5 text-xs ${al.severity === 'high' ? 'bg-rose-500/15 border-rose-500/45 text-rose-100' : 'bg-amber-500/12 border-amber-500/40 text-amber-100'}`}>
                <AlertTriangle size={17} className={`shrink-0 mt-0.5 ${al.severity === 'high' ? 'text-rose-400' : 'text-amber-400'}`} />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold flex flex-wrap items-center gap-2">
                    <span>{ar ? al.title_ar : al.title_en}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-950/50">{al.score}%</span>
                  </div>
                  <p className="text-[11px] opacity-90">{al.detail_ar}</p>
                  <p className="text-[11px] font-semibold text-emerald-300">{ar ? 'الإجراء الموصى به:' : 'Action:'} {al.action_ar}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 rounded-xl px-3 py-2">
            {ar ? '✅ لا توجد نوات أو أعاصير أو سيول حرجة متوقعة على إحداثيات مزرعتك خلال الأيام السبعة القادمة.' : '✅ No severe storms, floods, or extreme hazards detected in the 7-day forecast.'}
          </div>
        )}
      </div>

      {/* 5 Dynamic Risk Cards + Geographic Profile */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {disasters.map((d) => {
          const Icon = d.Icon;
          return (
            <div key={d.id} className="madar-panel rounded-2xl p-4 space-y-3 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-madar-navy border border-madar-border flex items-center justify-center text-amber-400 shrink-0">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{ar ? d.title_ar : d.title_en}</div>
                    <div className="text-[10px] text-sky-300">{d.horizon_ar}</div>
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-black px-2.5 py-1 rounded-full ${d.score >= 70 ? 'bg-rose-500/20 text-rose-300' : d.score >= 48 ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {d.score}%
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{d.triggers_ar}</p>
              <div className="space-y-1.5 flex-1">
                {d.protocol_ar.map((step, i) => {
                  const key = `${d.id}-${i}`;
                  const done = Boolean(checked[key]);
                  return (
                    <button
                      key={key}
                      type="button"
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

        <div className="madar-panel rounded-2xl p-4 space-y-3 border border-sky-500/35">
          <div className="flex items-center gap-2 font-bold text-sm text-sky-300">
            <Mountain size={18} />
            <span>{ar ? 'المخاطر الجغرافية والطوبوغرافية للقطعة' : 'Geographic & Topographic Profile'}</span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5">
              <b className="text-orange-300 block">{ar ? '• تجمع مياه بالمنخفضات:' : '• Drainage Depression:'}</b>
              <span className="text-slate-300 text-[11px]">{ar ? 'البقع المنخفضة تشجّع نمو الحلفا والسعد وتراكم الأملاح بعد الأمطار أو تسريب النقاطات.' : 'Low pockets collect moisture, weeds, and salt.'}</span>
            </div>
            <div className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5">
              <b className="text-amber-300 block">{ar ? '• تربة جيرية قلوية:' : '• Calcareous Ridge:'}</b>
              <span className="text-slate-300 text-[11px]">{ar ? 'نسبة كربونات كالسيوم عالية تثبت الفوسفور والحديد دون كبريت وFe-EDDHA.' : 'High active lime locks P and Fe.'}</span>
            </div>
            <div className="bg-madar-navy/70 border border-madar-border rounded-xl p-2.5">
              <b className="text-rose-300 block">{ar ? '• انجراف رمال وغسل سريع:' : '• Coarse Sand Drift:'}</b>
              <span className="text-slate-300 text-[11px]">{ar ? 'التربة الرملية الخشنة تفقد الماء والسماد سريعاً — يُوصى بمصدات رياح وكومبوست.' : 'Coarse sand drains fast — add windbreaks & compost.'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live 14-Day Weather & Spray Safety Grid */}
      <section className="madar-panel rounded-2xl p-4 space-y-3">
        <div className="text-sm font-bold text-white flex items-center gap-2">
          <CloudRain size={17} className="text-sky-400" />
          {ar ? 'توقعات الـ 14 يوماً القادمة (حرارة، رياح، رطوبة، أمطار، أمان الرش)' : '14-Day Live Forecast & Spray Safety'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-center text-[11px]">
          {daily.map((d) => (
            <div key={d.date} className={`rounded-xl p-2.5 border ${d.spray_safe ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100' : 'bg-rose-500/10 border-rose-500/35 text-rose-100'}`}>
              <div className="text-[10px] text-slate-300 font-semibold" dir="ltr">{d.date.slice(5)}</div>
              <div className="font-black text-sm mt-0.5" dir="ltr">{d.temp_max_c}° <span className="text-[10px] font-normal text-slate-400">/ {d.temp_min_c}°</span></div>
              <div className="text-[10px] text-slate-300 mt-0.5" dir="ltr">💨 {d.wind_kmh} · 💧 {d.humidity_max_pct ?? 55}%</div>
              <div className="text-[10px] text-sky-300" dir="ltr">🌧 {d.rain_mm}mm · ET₀ {d.et0_mm}</div>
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
            <span>{ar ? 'رادار الآفات والأمراض المبكر (مرتبط بالحرارة والرطوبة)' : 'Early Pest & Disease Radar'}</span>
          </div>
          <div className="flex gap-1.5 text-xs">
            {[
              { id: 'all', label: ar ? 'الكل' : 'All' },
              { id: 'insect', label: ar ? 'حشرية' : 'Insect' },
              { id: 'fungal', label: ar ? 'فطرية' : 'Fungal' },
            ].map((f) => (
              <button key={f.id} type="button" onClick={() => setPestFilter(f.id)} className={`px-3 py-1 rounded-full border transition ${pestFilter === f.id ? 'bg-emerald-600 border-emerald-400 text-white' : 'border-madar-border text-slate-300 hover:text-white'}`}>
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
