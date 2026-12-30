// Bi-directional Agentic Command Router: turns Arabic/English chat prompts + uploaded files
// into direct UI/Map actions inside Madar (fly to coordinates, switch layer, change 3D/2D, open section, export merged PDF).

import { parseCoordinatesInput } from './coordinates.js';

export function parseAiCommands(rawText, { attachedDocs = [], selectedPoint = null, farm = null } = {}) {
  const text = String(rawText || '').trim();
  const low = text.toLowerCase();
  const actions = [];

  // 1. Detect explicit coordinate or "guide me / fly to map" request
  const explicitCoords = parseCoordinatesInput(text, { strict: true });
  const fileCoords = attachedDocs.find((d) => d?.detected_coords)?.detected_coords || null;
  const wantsNavigate = /وجهني|وديني|ودّيني|روح|اذهب|انتقل|اعرض.*خريط|وريني.*خريط|حدد.*خريط|على الخريط|موقعي|مكان الأرض|fly\s*to|take\s*me|show\s*on\s*map|navigate|locate|zoom\s*to|go\s*to\s*map/i.test(low);

  if (explicitCoords) {
    actions.push({ type: 'fly_to', target: explicitCoords, reason_ar: 'تم توجيه الخريطة إلى الإحداثيات المذكورة في رسالتك' });
  } else if (fileCoords && (wantsNavigate || attachedDocs.length > 0)) {
    actions.push({ type: 'fly_to', target: fileCoords, reason_ar: 'تم توجيه الخريطة تلقائياً إلى إحداثيات الملف المرفق' });
  } else if (wantsNavigate) {
    if (selectedPoint) {
      actions.push({
        type: 'fly_to',
        target: { center_lat: selectedPoint.lat, center_lng: selectedPoint.lng, area_feddans: farm?.area_feddans || 20, mode: 'point' },
        reason_ar: 'تم توجيه الخريطة إلى النقطة المحددة',
      });
    } else if (farm) {
      actions.push({
        type: 'fly_to',
        target: {
          center_lat: farm.center_lat,
          center_lng: farm.center_lng,
          geometry_geojson: farm.geometry_geojson,
          area_feddans: farm.area_feddans,
          mode: 'polygon',
          id: farm.id,
          name: farm.name,
          name_ar: farm.name_ar,
        },
        reason_ar: 'تم توجيه الخريطة إلى حدود المزرعة الحالية',
      });
    }
  }

  // 2. Detect map overlay / visualization layer command
  const layerMap = [
    { layer: 'moisture', label_ar: 'طبقة رطوبة التربة (NDMI)', re: /رطوب|جفاف|ndmi|moisture|water\s*layer/i },
    { layer: 'salinity', label_ar: 'طبقة ملوحة التربة (EC)', re: /طبقة.*ملوح|خريط.*ملوح|نمط.*ملوح|salinity\s*layer|ec\s*map|فعل.*ملوح|وضح.*ملوح/i },
    { layer: 'ndvi', label_ar: 'طبقة صحة النبات (NDVI)', re: /ndvi|صحة\s*النبات|خضر[ةه]|غطاء\s*نباتي|vegetation|health\s*layer/i },
    { layer: 'weather', label_ar: 'طبقة الطقس والرياح والمخاطر', re: /طبقة.*طقس|خريط.*طقس|خريط.*رياح|طبقة.*حرار|weather\s*layer|wind\s*layer/i },
    { layer: 'zones', label_ar: 'طبقة حدود القطاعات المتباينة', re: /حدود\s*القطاعات|تقسيم\s*القطاعات|أظهر\s*القطاعات|وضح\s*القطاعات|zones\s*layer/i },
    { layer: 'satellite', label_ar: 'عرض القمر الصناعي الطبيعي', re: /قمر\s*صناعي\s*طبيعي|إخفاء\s*التلوين|بدون\s*طبقات|satellite\s*only|reset\s*layer/i },
  ];
  const wantsLayer = /فعل|فعّل|شغل|شغّل|اعرض|وضح|وضّح|نمط|طبق|خريط|تلوين|activate|enable|show|switch.*layer|overlay|mode/i.test(low);
  if (wantsLayer) {
    for (const lm of layerMap) {
      if (lm.re.test(low)) {
        actions.push({ type: 'set_layer', layer: lm.layer, reason_ar: `تم تفعيل ${lm.label_ar} على الخريطة` });
        break;
      }
    }
  }

  // 3. Detect 3D / 2D / Space camera switch
  if (/3d|ثلاثي\s*الأبعاد|كرة\s*أرضية|globe/i.test(low) && /حول|حوّل|فعل|فعّل|افتح|اعرض|switch|use|show/i.test(low)) {
    actions.push({ type: 'set_view', viewMode: '3d', reason_ar: 'تم التبديل إلى الكرة الأرضية 3D' });
  } else if (/2d|مسطح|ثنائي\s*الأبعاد|flat/i.test(low) && /حول|حوّل|فعل|فعّل|افتح|اعرض|switch|use|show/i.test(low)) {
    actions.push({ type: 'set_view', viewMode: '2d', reason_ar: 'تم التبديل إلى الخريطة المسطحة 2D' });
  } else if (/من\s*الفضاء|رؤية\s*الفضاء|space\s*view|zoom\s*out/i.test(low)) {
    actions.push({ type: 'set_view', viewMode: 'space', reason_ar: 'تم الانتقال إلى منظور الفضاء الخارجي' });
  }

  // 4. Detect merged PDF report export request
  if (/pdf|بي\s*دي\s*اف|تقرير\s*مجمع|تقرير\s*شامل|تحميل.*تقرير|حمّل.*تقرير|صدر.*تقرير|اطبع|print\s*report|export\s*pdf|merged\s*report/i.test(low)) {
    actions.push({ type: 'export_pdf', reason_ar: 'تم تجهيز وفتح التقرير الشامل المجمع للتحميل/الطباعة كـ PDF' });
  }

  // 5. Detect section navigation
  const sectionMatches = [
    { tab: 'risks', label_ar: 'قسم الإنذار المبكر والطقس والمخاطر', re: /افتح.*(مخاطر|طقس|إنذار|نوة|أمطار|سيول)|قسم.*(مخاطر|طقس|نوة)|open.*(risk|weather|alert)/i },
    { tab: 'analytics', label_ar: 'قسم تحليل الأرض والتربة', re: /افتح.*(تحليل|تربة)|قسم.*(تحليل|تربة)|open.*analytics/i },
    { tab: 'crops', label_ar: 'قسم المحاصيل والتسميد', re: /افتح.*(محاصيل|تسميد)|قسم.*(محاصيل|تسميد)|open.*crops/i },
    { tab: 'water', label_ar: 'قسم المياه والحشائش', re: /افتح.*(مياه|ماء|بئر|حشائش)|قسم.*(مياه|حشائش)|open.*water/i },
    { tab: 'docs', label_ar: 'قسم الملفات والتقرير المجمع', re: /افتح.*(ملفات|تقارير)|قسم.*(ملفات|تقارير)|open.*(docs|files|reports)/i },
    { tab: 'market', label_ar: 'سوق المدخلات', re: /افتح.*(سوق|مدخلات|أسمدة)|open.*market/i },
    { tab: 'partners', label_ar: 'قسم الشركاء والتسعير', re: /افتح.*(شركاء|تسعير|أسعار)|open.*(partner|pricing)/i },
  ];
  for (const sm of sectionMatches) {
    if (sm.re.test(low)) {
      actions.push({ type: 'open_section', tab: sm.tab, reason_ar: `تم الانتقال إلى ${sm.label_ar}` });
      break;
    }
  }

  return actions;
}
