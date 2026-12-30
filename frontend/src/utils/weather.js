// Live weather & extreme climate hazard detection via Open-Meteo (free, CORS-friendly, no API key required)
// Scoped to exact parcel coordinates (lat, lng) with 15-minute memory cache and seasonal offline fallback.

const CACHE = new Map();
const TTL_MS = 15 * 60 * 1000;

export function describeWmoCode(code) {
  const c = Number(code);
  if (c === 0) return { ar: 'صافي ومشمس', en: 'Clear sky', icon: 'sun', severity: 'low' };
  if (c === 1 || c === 2) return { ar: 'غائم جزئياً', en: 'Partly cloudy', icon: 'partly', severity: 'low' };
  if (c === 3) return { ar: 'غائم كلياً', en: 'Overcast', icon: 'cloud', severity: 'low' };
  if (c === 45 || c === 48) return { ar: 'ضباب / شبورة مائية', en: 'Fog / Mist', icon: 'fog', severity: 'moderate' };
  if ([51, 53, 55, 56, 57].includes(c)) return { ar: 'رذاذ خفيف', en: 'Drizzle', icon: 'rain', severity: 'low' };
  if ([61, 63, 80, 81].includes(c)) return { ar: 'أمطار متوسطة', en: 'Rain showers', icon: 'rain', severity: 'moderate' };
  if ([65, 66, 67, 82].includes(c)) return { ar: 'أمطار غزيرة / خطر سيول', en: 'Heavy rain / Flash flood risk', icon: 'storm', severity: 'high' };
  if ([71, 73, 75, 77, 85, 86].includes(c)) return { ar: 'ثلوج / صقيع حاد', en: 'Snow / Severe freeze', icon: 'snow', severity: 'high' };
  if ([95, 96, 99].includes(c)) return { ar: 'عاصفة رعدية / اضطراب جوي شديد', en: 'Thunderstorm / Severe cyclone alert', icon: 'storm', severity: 'high' };
  return { ar: 'طقس معتدل', en: 'Moderate conditions', icon: 'partly', severity: 'low' };
}

export function detectExtremeHazards(current, daily = []) {
  const alerts = [];
  const next7 = daily.slice(0, 7);
  const maxGust = Math.max(Number(current?.wind_gusts_kmh || 0), ...next7.map((d) => Number(d.gusts_kmh || 0)));
  const maxWind = Math.max(Number(current?.wind_kmh || 0), ...next7.map((d) => Number(d.wind_kmh || 0)));
  const maxRain = Math.max(Number(current?.rain_mm || 0), ...next7.map((d) => Number(d.rain_mm || 0)));
  const totalRain7 = next7.reduce((s, d) => s + Number(d.rain_mm || 0), 0);
  const maxTemp = Math.max(Number(current?.temp_c || -99), ...next7.map((d) => Number(d.temp_max_c || -99)));
  const minTemp = Math.min(Number(current?.temp_c || 99), ...next7.map((d) => Number(d.temp_min_c || 99)));
  const minHum = Math.min(Number(current?.humidity_pct || 100), ...next7.map((d) => Number(d.humidity_min_pct ?? 100)));
  const maxHum = Math.max(Number(current?.humidity_pct || 0), ...next7.map((d) => Number(d.humidity_max_pct ?? 0)));
  const pressure = Number(current?.pressure_hpa || 1013);
  const stormDays = next7.filter((d) => [65, 82, 95, 96, 99].includes(Number(d.weather_code)));
  const windDay = next7.find((d) => Number(d.gusts_kmh || 0) >= 40 || Number(d.wind_kmh || 0) >= 30);
  const rainDay = next7.find((d) => Number(d.rain_mm || 0) >= 8);
  const hotDay = next7.find((d) => Number(d.temp_max_c || 0) >= 35);
  const frostDay = next7.find((d) => Number(d.temp_min_c ?? 99) <= 4);

  if (stormDays.length > 0 || (pressure < 1003 && maxGust >= 48)) {
    alerts.push({
      id: 'storm_cyclone',
      severity: 'high',
      score: Math.min(96, Math.round(70 + maxGust * 0.4)),
      title_ar: 'إنذار نوة / عاصفة رعدية قوية أو منخفض جوي حاد',
      title_en: 'Severe Storm / Low-Pressure Warning',
      detail_ar: `رصد انخفاض ضغط (${pressure} hPa) وهبّات رياح حتى ${Math.round(maxGust)} كم/س${stormDays[0] ? ` يوم ${stormDays[0].date}` : ''}.`,
      action_ar: 'أوقف الرش فوراً، ثبّت البيوت المحمية ودعامات الشتلات، وافتح مصارف الأمطار.',
    });
  } else if (maxGust >= 38 || maxWind >= 28) {
    alerts.push({
      id: 'nawa_wind',
      severity: maxGust >= 50 ? 'high' : 'moderate',
      score: Math.min(90, Math.round(45 + maxGust * 0.7)),
      title_ar: 'نوة / نشاط رياح وعواصف هوائية متوقعة',
      title_en: 'High Wind / Dust Storm Alert',
      detail_ar: `سرعة رياح حتى ${Math.round(maxWind)} كم/س وهبّات تصل إلى ${Math.round(maxGust)} كم/س${windDay ? ` (ذروة يوم ${windDay.date})` : ''}.`,
      action_ar: 'تجنّب الرش الورقي قبل النشاط بـ 24 ساعة ونفّذ رية تثبيت خفيفة للتربة الرملية.',
    });
  }

  if (maxRain >= 12 || totalRain7 >= 20) {
    alerts.push({
      id: 'flash_flood',
      severity: maxRain >= 20 ? 'high' : 'moderate',
      score: Math.min(95, Math.round(50 + totalRain7 * 1.4)),
      title_ar: 'تحذير سيول وأمطار غزيرة بالمنطقة',
      title_en: 'Heavy Rain & Flash Flood Risk',
      detail_ar: `أمطار متوقعة حتى ${maxRain.toFixed(1)} مم في يوم واحد (إجمالي ${totalRain7.toFixed(1)} مم خلال 7 أيام)${rainDay ? ` بدءاً من ${rainDay.date}` : ''}.`,
      action_ar: 'طهّر مجاري الصرف والمناطق المنخفضة وأوقف الري التلقائي 48 ساعة بعد الهطول.',
    });
  }

  if (maxTemp >= 37 || (maxTemp >= 34 && minHum <= 22 && maxWind >= 24)) {
    alerts.push({
      id: 'heat_khamsin',
      severity: maxTemp >= 40 ? 'high' : 'moderate',
      score: Math.min(92, Math.round(55 + (maxTemp - 33) * 5)),
      title_ar: maxTemp >= 34 && minHum <= 22 ? 'موجة حر مع رياح خماسين جافة' : 'موجة حر وإجهاد حراري مرتفع',
      title_en: 'Heatwave / Khamsin Advisory',
      detail_ar: `الحرارة العظمى تصل إلى ${maxTemp.toFixed(1)}°م مع رطوبة دنيا ${Math.round(minHum)}%${hotDay ? ` يوم ${hotDay.date}` : ''}.`,
      action_ar: 'انقل الري لساعات الفجر الأولى واستخدم سيليكات البوتاسيوم أو الملش العضوي.',
    });
  }

  if (minTemp <= 4) {
    alerts.push({
      id: 'frost_cold',
      severity: minTemp <= 1.5 ? 'high' : 'moderate',
      score: Math.min(90, Math.round(62 + (4 - minTemp) * 8)),
      title_ar: 'تحذير صقيع ليلي وموجة برد',
      title_en: 'Night Frost / Cold Wave Warning',
      detail_ar: `الحرارة الصغرى تنخفض إلى ${minTemp.toFixed(1)}°م${frostDay ? ` فجر يوم ${frostDay.date}` : ''}.`,
      action_ar: 'فعّل رية دافئة مساءً لرفع الكتلة الحرارية حول الجذور وأوقف الأزوت السريع.',
    });
  }

  if (maxHum >= 84 && maxTemp >= 14 && maxTemp <= 29) {
    alerts.push({
      id: 'fungal_humidity',
      severity: 'moderate',
      score: 60,
      title_ar: 'رطوبة جوية مرتفعة — خطر أمراض فطرية',
      title_en: 'High Humidity — Fungal Disease Risk',
      detail_ar: `تصل الرطوبة النسبية إلى ${Math.round(maxHum)}% مع حرارة معتدلة، ما ينشّط البياض الدقيقي والندوة.`,
      action_ar: 'حسّن التهوية وتابع الأوراق السفلى مبكراً وتجنب ترطيب المجموع الخضري مساءً.',
    });
  }

  return alerts.sort((a, b) => b.score - a.score);
}

function buildFallbackWeather(lat, lng) {
  const isNorth = Number(lat) >= 30.2;
  const baseMax = isNorth ? 20.5 : 25.5;
  const daily = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() + i * 864e5);
    const wave = Math.sin(i * 0.65);
    const tmax = Number((baseMax + wave * 3.2).toFixed(1));
    const tmin = Number((tmax - (isNorth ? 9.5 : 12.2)).toFixed(1));
    const wind = Number((12 + (i % 5) * 4.5 + (i === 4 ? 14 : 0)).toFixed(1));
    const gusts = Number((wind * 1.42).toFixed(1));
    const rain = isNorth && (i === 4 || i === 10) ? (i === 4 ? 6.4 : 2.1) : 0;
    const hMax = Math.round(isNorth ? 74 + (i === 4 ? 12 : 0) : 48);
    const hMin = Math.round(Math.max(18, hMax - 36));
    const wcode = rain > 5 ? 63 : wind > 28 ? 3 : 1;
    return {
      date: d.toISOString().slice(0, 10),
      temp_max_c: tmax,
      temp_min_c: tmin,
      rain_mm: rain,
      wind_kmh: wind,
      gusts_kmh: gusts,
      humidity_max_pct: hMax,
      humidity_min_pct: hMin,
      et0_mm: Number((2.9 + (tmax - 18) * 0.22).toFixed(1)),
      weather_code: wcode,
      desc: describeWmoCode(wcode),
      spray_safe: gusts < 26 && wind < 18 && rain < 1 && tmax < 36,
    };
  });
  const current = {
    temp_c: daily[0].temp_max_c - 2.2,
    apparent_c: daily[0].temp_max_c - 3.0,
    humidity_pct: daily[0].humidity_max_pct - 12,
    wind_kmh: daily[0].wind_kmh,
    wind_gusts_kmh: daily[0].gusts_kmh,
    rain_mm: daily[0].rain_mm,
    pressure_hpa: 1015,
    weather_code: daily[0].weather_code,
    desc: daily[0].desc,
  };
  return {
    source: 'fallback_seasonal',
    live: false,
    lat: Number(lat),
    lng: Number(lng),
    fetched_at: new Date().toISOString(),
    current,
    daily,
    alerts: detectExtremeHazards(current, daily),
  };
}

export async function fetchLiveWeather(lat, lng, force = false) {
  const rLat = Number(Number(lat || 30.801488).toFixed(4));
  const rLng = Number(Number(lng || 32.511731).toFixed(4));
  const key = `${rLat.toFixed(2)},${rLng.toFixed(2)}`;
  const hit = CACHE.get(key);
  if (!force && hit && Date.now() - hit.ts < TTL_MS) return hit.data;

  try {
    const endpoint =
      `https://api.open-meteo.com/v1/forecast?latitude=${rLat}&longitude=${rLng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_gusts_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,relative_humidity_2m_max,relative_humidity_2m_min,et0_fao_evapotranspiration` +
      `&forecast_days=14&timezone=auto`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7500);
    const res = await fetch(endpoint, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const c = json.current || {};
    const d = json.daily || {};

    const daily = (d.time || []).map((date, i) => {
      const tmax = Number((d.temperature_2m_max?.[i] ?? 24).toFixed(1));
      const tmin = Number((d.temperature_2m_min?.[i] ?? 12).toFixed(1));
      const rain = Number((d.precipitation_sum?.[i] ?? 0).toFixed(1));
      const wind = Number((d.wind_speed_10m_max?.[i] ?? 10).toFixed(1));
      const gusts = Number((d.wind_gusts_10m_max?.[i] ?? wind * 1.35).toFixed(1));
      const hMax = Math.round(d.relative_humidity_2m_max?.[i] ?? 65);
      const hMin = Math.round(d.relative_humidity_2m_min?.[i] ?? 30);
      const et0 = Number((d.et0_fao_evapotranspiration?.[i] ?? 3.5).toFixed(1));
      const wcode = Number(d.weather_code?.[i] ?? 0);
      return {
        date,
        temp_max_c: tmax,
        temp_min_c: tmin,
        rain_mm: rain,
        wind_kmh: wind,
        gusts_kmh: gusts,
        humidity_max_pct: hMax,
        humidity_min_pct: hMin,
        et0_mm: et0,
        weather_code: wcode,
        desc: describeWmoCode(wcode),
        spray_safe: gusts < 26 && wind < 18 && rain < 1 && tmax < 36,
      };
    });

    const current = {
      temp_c: Number((c.temperature_2m ?? daily[0]?.temp_max_c ?? 22).toFixed(1)),
      apparent_c: Number((c.apparent_temperature ?? c.temperature_2m ?? 21).toFixed(1)),
      humidity_pct: Math.round(c.relative_humidity_2m ?? 50),
      wind_kmh: Number((c.wind_speed_10m ?? 10).toFixed(1)),
      wind_gusts_kmh: Number((c.wind_gusts_10m ?? c.wind_speed_10m ?? 14).toFixed(1)),
      rain_mm: Number((c.precipitation ?? 0).toFixed(1)),
      pressure_hpa: Math.round(c.surface_pressure ?? 1013),
      weather_code: Number(c.weather_code ?? 0),
      desc: describeWmoCode(c.weather_code ?? 0),
    };

    const data = {
      source: 'open-meteo-live',
      live: true,
      lat: rLat,
      lng: rLng,
      timezone: json.timezone || 'Africa/Cairo',
      fetched_at: new Date().toISOString(),
      current,
      daily,
      alerts: detectExtremeHazards(current, daily),
    };
    CACHE.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    return buildFallbackWeather(rLat, rLng);
  }
}
