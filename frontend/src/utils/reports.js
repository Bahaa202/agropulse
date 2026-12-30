// High-efficiency client-side Import (PDF via pdfjs-dist, Word .docx via mammoth, legacy .doc, JSON, TXT, CSV)
// + Deep Agronomic Analysis + Export (PDF print, Word .doc RTL, UTF-8 .txt) for Madar (مدار)
import { parseCoordinatesInput } from './coordinates';

function normalizeDigits(text) {
  const map = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '٫': '.', '،': ',' };
  return String(text || '').replace(/[٠-٩٫،]/g, (ch) => map[ch] || ch);
}

function cleanExtractedText(raw) {
  return String(raw || '')
    .replace(/\u0000/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function flattenJsonToEntries(obj, prefix = '', out = []) {
  if (obj === null || obj === undefined) return out;
  if (Array.isArray(obj)) {
    obj.slice(0, 60).forEach((item, idx) => flattenJsonToEntries(item, prefix ? `${prefix}[${idx}]` : `[${idx}]`, out));
    return out;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      if (v !== null && typeof v === 'object') flattenJsonToEntries(v, next, out);
      else out.push([next, v]);
    }
    return out;
  }
  out.push([prefix || 'value', obj]);
  return out;
}

function extractMetricsFromJson(obj) {
  const entries = flattenJsonToEntries(obj);
  const metrics = {};
  const textLines = [];
  let lat = null;
  let lng = null;

  for (const [path, val] of entries) {
    textLines.push(`${path}: ${val}`);
    const key = path.split('.').pop().toLowerCase();
    const num = typeof val === 'number' ? val : Number(normalizeDigits(String(val)).match(/-?\d+(?:\.\d+)?/)?.[0]);
    if (!Number.isFinite(num)) continue;

    if ((key === 'ec' || key === 'ec_ds_m' || key === 'water_ec' || key === 'soil_ec' || key === 'salinity' || key.includes('ec_')) && num > 0) {
      let ec = num;
      if (ec > 25 && (key.includes('us') || key.includes('micro') || ec > 100)) ec = Number((ec / 1000).toFixed(2));
      if (ec > 0 && ec <= 30 && metrics.ec_ds_m === undefined) metrics.ec_ds_m = ec;
    } else if ((key === 'ph' || key === 'water_ph' || key === 'soil_ph' || key.endsWith('_ph')) && num >= 3 && num <= 12 && metrics.ph === undefined) {
      metrics.ph = num;
    } else if ((key === 'tds' || key === 'tds_ppm') && num >= 20 && num <= 40000 && metrics.tds_ppm === undefined) {
      metrics.tds_ppm = Math.round(num);
    } else if ((key === 'sand' || key === 'sand_pct') && num >= 0 && num <= 100 && metrics.sand_pct === undefined) {
      metrics.sand_pct = num;
    } else if ((key === 'silt' || key === 'silt_pct') && num >= 0 && num <= 100 && metrics.silt_pct === undefined) {
      metrics.silt_pct = num;
    } else if ((key === 'clay' || key === 'clay_pct') && num >= 0 && num <= 100 && metrics.clay_pct === undefined) {
      metrics.clay_pct = num;
    } else if ((key === 'lime' || key === 'lime_pct' || key === 'caco3' || key === 'caco3_pct') && num >= 0 && num <= 80 && metrics.lime_pct === undefined) {
      metrics.lime_pct = num;
    } else if ((key === 'om' || key === 'om_pct' || key === 'organic_matter' || key === 'organic_matter_pct' || key === 'soc' || key === 'soc_g_kg') && num >= 0 && num <= 50 && metrics.organic_matter_pct === undefined) {
      metrics.organic_matter_pct = num;
    } else if ((key === 'sar') && num >= 0 && num <= 80 && metrics.sar === undefined) {
      metrics.sar = num;
    } else if ((key === 'na' || key === 'sodium' || key === 'sodium_meq_l') && num >= 0 && num <= 500 && metrics.sodium_meq_l === undefined) {
      metrics.sodium_meq_l = num;
    } else if ((key === 'cl' || key === 'chloride' || key === 'chloride_meq_l') && num >= 0 && num <= 500 && metrics.chloride_meq_l === undefined) {
      metrics.chloride_meq_l = num;
    } else if ((key === 'b' || key === 'boron' || key === 'boron_ppm') && num >= 0 && num <= 20 && metrics.boron_ppm === undefined) {
      metrics.boron_ppm = num;
    } else if ((key === 'n' || key === 'nitrogen' || key === 'nitrogen_ppm') && num >= 0 && num <= 2000 && metrics.nitrogen_ppm === undefined) {
      metrics.nitrogen_ppm = num;
    } else if ((key === 'p' || key === 'p2o5' || key === 'phosphorus' || key === 'phosphorus_ppm') && num >= 0 && num <= 1000 && metrics.phosphorus_ppm === undefined) {
      metrics.phosphorus_ppm = num;
    } else if ((key === 'k' || key === 'k2o' || key === 'potassium' || key === 'potassium_ppm') && num >= 0 && num <= 3000 && metrics.potassium_ppm === undefined) {
      metrics.potassium_ppm = num;
    } else if ((key === 'fe' || key === 'iron' || key === 'iron_ppm') && num >= 0 && num <= 200 && metrics.iron_ppm === undefined) {
      metrics.iron_ppm = num;
    } else if ((key === 'area' || key === 'area_feddans' || key === 'feddans') && num >= 0.5 && num <= 50000 && metrics.area_feddans === undefined) {
      metrics.area_feddans = num;
    } else if ((key === 'lat' || key === 'latitude' || key === 'center_lat') && num >= -90 && num <= 90) {
      lat = num;
    } else if ((key === 'lng' || key === 'lon' || key === 'longitude' || key === 'center_lng') && num >= -180 && num <= 180) {
      lng = num;
    }
  }

  return {
    metrics,
    text: textLines.join('\n'),
    coords: lat !== null && lng !== null ? parseCoordinatesInput(`${lat}, ${lng}`) : null,
  };
}

async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  const pdf = await loadingTask.promise;
  const maxPages = Math.min(pdf.numPages, 30);
  const pageTexts = [];

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let line = '';
    let lastY = null;
    const lines = [];
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 6 && line.trim()) {
        lines.push(line.trim());
        line = '';
      }
      line += (line ? ' ' : '') + item.str;
      if (item.hasEOL) {
        if (line.trim()) lines.push(line.trim());
        line = '';
      }
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    if (lines.length) pageTexts.push(lines.join('\n'));
  }

  return {
    text: cleanExtractedText(pageTexts.join('\n\n')),
    pageCount: pdf.numPages,
    parsedPages: maxPages,
    parser: 'pdfjs-dist',
  };
}

async function extractDocxText(arrayBuffer) {
  const mod = await import('mammoth');
  const mammoth = mod.default || mod;
  const result = await mammoth.extractRawText({ arrayBuffer });
  return {
    text: cleanExtractedText(result.value || ''),
    parser: 'mammoth',
  };
}

function extractLegacyDocText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (/<html|<body|<table/i.test(utf8)) {
    const stripped = utf8
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<\/(tr|p|div|h[1-6]|li|br)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&');
    return { text: cleanExtractedText(stripped), parser: 'word-html-doc' };
  }
  const utf16 = new TextDecoder('utf-16le', { fatal: false }).decode(bytes);
  const utf16Matches = utf16.match(/[\u0600-\u06FFa-zA-Z0-9.,:%°/\-()\s]{10,}/g) || [];
  const utf16Text = utf16Matches
    .map((s) => s.trim())
    .filter((s) => /[A-Za-z\u0600-\u06FF]{3,}/.test(s) && !/^(Root Entry|WordDocument|CompObj|SummaryInformation)/i.test(s))
    .join('\n');
  if (utf16Text.length >= 60) return { text: cleanExtractedText(utf16Text), parser: 'legacy-doc-utf16' };

  const asciiMatches = utf8.match(/[\u0600-\u06FFa-zA-Z0-9.,:%°/\-()\s]{10,}/g) || [];
  return { text: cleanExtractedText(asciiMatches.join('\n')), parser: 'legacy-doc-utf8' };
}

function isZipBuffer(arrayBuffer) {
  const b = new Uint8Array(arrayBuffer.slice(0, 4));
  return b[0] === 0x50 && b[1] === 0x4b;
}

function isPdfBuffer(arrayBuffer) {
  const b = new Uint8Array(arrayBuffer.slice(0, 5));
  return String.fromCharCode(...b) === '%PDF-';
}

export function extractAgronomicMetrics(text) {
  const norm = normalizeDigits(text);
  const metrics = {};

  const numAfter = (regex) => {
    const m = norm.match(regex);
    return m ? Number(m[1]) : null;
  };

  let ec = numAfter(/(?:\bEC\b|ec_ds_m|salinity|ملوحة\s*المياه|الملوحة|التوصيل\s*الكهربائي|electrical\s*conductivity)[^\d]{0,18}(\d+(?:\.\d+)?)/i);
  if (ec !== null && ec > 0) {
    if (ec > 25 && /(?:us|µs|micro|ميكرو)/i.test(norm)) ec = Number((ec / 1000).toFixed(2));
    else if (ec > 100) ec = Number((ec / 1000).toFixed(2));
    if (ec > 0 && ec <= 30) metrics.ec_ds_m = ec;
  }

  const ph = numAfter(/(?:\bpH\b|الحموضة|الأس\s*الهيدروجيني|درجة\s*الحموضة)[^\d]{0,18}(\d+(?:\.\d+)?)/i);
  if (ph !== null && ph >= 3 && ph <= 12) metrics.ph = ph;

  const tds = numAfter(/(?:\bTDS\b|الأملاح\s*الذائبة|إجمالي\s*الأملاح)[^\d]{0,18}(\d+(?:\.\d+)?)/i);
  if (tds !== null && tds >= 20 && tds <= 40000) metrics.tds_ppm = Math.round(tds);

  const sand = numAfter(/(?:\bsand\b|sand_pct|نسبة\s*الرمل|رمل)[^\d]{0,16}(\d+(?:\.\d+)?)\s*%?/i);
  if (sand !== null && sand >= 0 && sand <= 100) metrics.sand_pct = sand;

  const silt = numAfter(/(?:\bsilt\b|silt_pct|طمى|طمي|غرين)[^\d]{0,16}(\d+(?:\.\d+)?)\s*%?/i);
  if (silt !== null && silt >= 0 && silt <= 100) metrics.silt_pct = silt;

  const clay = numAfter(/(?:\bclay\b|clay_pct|طين)[^\d]{0,16}(\d+(?:\.\d+)?)\s*%?/i);
  if (clay !== null && clay >= 0 && clay <= 100) metrics.clay_pct = clay;

  const lime = numAfter(/(?:CaCO3|lime|lime_pct|كربونات\s*الكالسيوم|الجير\s*النشط|جير)[^\d]{0,18}(\d+(?:\.\d+)?)\s*%?/i);
  if (lime !== null && lime >= 0 && lime <= 80) metrics.lime_pct = lime;

  const om = numAfter(/(?:\bOM\b|organic\s*matter|SOC|المادة\s*العضوية|كربون\s*عضوي)[^\d]{0,18}(\d+(?:\.\d+)?)/i);
  if (om !== null && om >= 0 && om <= 40) metrics.organic_matter_pct = om;

  const sar = numAfter(/(?:\bSAR\b|نسبة\s*الصوديوم\s*الممتص)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (sar !== null && sar >= 0 && sar <= 80) metrics.sar = sar;

  const na = numAfter(/(?:\bNa\b|sodium|الصوديوم|صوديوم)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (na !== null && na >= 0 && na <= 500) metrics.sodium_meq_l = na;

  const cl = numAfter(/(?:\bCl\b|chloride|الكلوريد|كلوريد)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (cl !== null && cl >= 0 && cl <= 500) metrics.chloride_meq_l = cl;

  const b = numAfter(/(?:\bboron\b|\bB\b|البورون|بورون)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (b !== null && b >= 0 && b <= 20) metrics.boron_ppm = b;

  const nVal = numAfter(/(?:\bN\b|nitrogen|النيتروجين|أزوت|نيتروجين)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (nVal !== null && nVal >= 0 && nVal <= 2000) metrics.nitrogen_ppm = nVal;

  const pVal = numAfter(/(?:\bP2O5\b|\bphosphorus\b|الفوسفور|فوسفور)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (pVal !== null && pVal >= 0 && pVal <= 1000) metrics.phosphorus_ppm = pVal;

  const kVal = numAfter(/(?:\bK2O\b|\bpotassium\b|البوتاسيوم|بوتاسيوم)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (kVal !== null && kVal >= 0 && kVal <= 3000) metrics.potassium_ppm = kVal;

  const feVal = numAfter(/(?:\bFe\b|\biron\b|الحديد|حديد)[^\d]{0,14}(\d+(?:\.\d+)?)/i);
  if (feVal !== null && feVal >= 0 && feVal <= 200) metrics.iron_ppm = feVal;

  const area = numAfter(/(?:feddans?|فدان|المساحة)[^\d]{0,12}(\d+(?:\.\d+)?)/i);
  if (area !== null && area >= 0.5 && area <= 50000) metrics.area_feddans = area;

  return metrics;
}

const CROP_KEYWORDS = [
  { id: 'olive', label_ar: 'الزيتون', re: /زيتون|olive/i },
  { id: 'date_palm', label_ar: 'النخيل', re: /نخيل|بلح|مجدول|برحي|date\s*palm/i },
  { id: 'peanut', label_ar: 'الفول السوداني', re: /سوداني|peanut|groundnut/i },
  { id: 'wheat', label_ar: 'القمح', re: /قمح|wheat/i },
  { id: 'barley', label_ar: 'الشعير', re: /شعير|barley/i },
  { id: 'jojoba', label_ar: 'الجوجوبا', re: /جوجوبا|jojoba/i },
  { id: 'citrus', label_ar: 'الموالح', re: /موالح|برتقال|يوسفي|citrus/i },
  { id: 'grapes', label_ar: 'العنب', re: /عنب|grapes/i },
  { id: 'potato', label_ar: 'البطاطس', re: /بطاطس|potato/i },
  { id: 'tomato', label_ar: 'الطماطم', re: /طماطم|tomato/i },
  { id: 'alfalfa', label_ar: 'البرسيم الحجازي', re: /حجازي|alfalfa/i },
  { id: 'pomegranate', label_ar: 'الرمان', re: /رمان|pomegranate/i },
];

const WEED_KEYWORDS = [
  { label_ar: 'الحلفا', re: /حلفا|halfa|imperata/i },
  { label_ar: 'السعد', re: /سعد|nutsedge|cyperus/i },
  { label_ar: 'الزمير البري', re: /زمير|wild\s*oat|avena/i },
  { label_ar: 'العاقول', re: /عاقول|camelthorn|alhagi/i },
  { label_ar: 'النجيل', re: /نجيل|bermuda|cynodon/i },
];

export async function parseDocumentFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const arrayBuffer = await file.arrayBuffer();
  let extractedText = '';
  let pageCount = null;
  let parser = 'text';
  let warning = null;
  let jsonMetrics = {};
  let jsonCoords = null;

  try {
    if (ext === 'json') {
      const rawJson = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(arrayBuffer));
      try {
        const obj = JSON.parse(rawJson);
        const res = extractMetricsFromJson(obj);
        jsonMetrics = res.metrics;
        jsonCoords = res.coords;
        extractedText = res.text;
        parser = 'json-structured';
      } catch {
        extractedText = cleanExtractedText(rawJson);
        parser = 'json-text';
      }
    } else if (['txt', 'csv', 'md'].includes(ext)) {
      extractedText = cleanExtractedText(new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(arrayBuffer)));
      parser = ext;
    } else if (ext === 'pdf' || isPdfBuffer(arrayBuffer)) {
      const pdfRes = await extractPdfText(arrayBuffer);
      extractedText = pdfRes.text;
      pageCount = pdfRes.pageCount;
      parser = pdfRes.parser;
      if (extractedText.length < 25) warning = 'scanned_pdf';
    } else if (ext === 'docx' || isZipBuffer(arrayBuffer)) {
      const docxRes = await extractDocxText(arrayBuffer);
      extractedText = docxRes.text;
      parser = docxRes.parser;
      if (extractedText.length < 15) warning = 'empty_docx';
    } else if (ext === 'doc') {
      const docRes = extractLegacyDocText(arrayBuffer);
      extractedText = docRes.text;
      parser = docRes.parser;
      if (extractedText.length < 20) warning = 'legacy_doc_limited';
    } else {
      extractedText = cleanExtractedText(new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(arrayBuffer)));
      parser = 'fallback-text';
    }
  } catch {
    parser = 'graceful-fallback';
    warning = 'partial_extract';
    try {
      const raw = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(arrayBuffer));
      const fallback = raw.match(/[\u0600-\u06FFa-zA-Z0-9.,:%°/\-\s]{8,}/g) || [];
      extractedText = cleanExtractedText(fallback.filter((s) => !/FlateDecode|endstream|obj/.test(s)).slice(0, 60).join(' '));
    } catch {
      extractedText = '';
    }
  }

  const normalized = normalizeDigits(extractedText);
  const textMetrics = extractAgronomicMetrics(normalized);
  const metrics = { ...textMetrics, ...jsonMetrics };
  const coords = jsonCoords || parseCoordinatesInput(normalized, { strict: true });
  const cropsMentioned = CROP_KEYWORDS.filter((c) => c.re.test(normalized)).map((c) => c.label_ar);
  const weedsMentioned = WEED_KEYWORDS.filter((w) => w.re.test(normalized)).map((w) => w.label_ar);
  const words = extractedText ? extractedText.split(/\s+/).filter(Boolean).length : 0;

  const isWater = /water|well|tds|مياه|ماء|بئر|ملوحة\s*المياه/i.test(`${file.name} ${normalized}`);
  const isSoil = /soil|sand|clay|silt|lime|تربة|رمل|طين|جير/i.test(`${file.name} ${normalized}`);

  const doc = {
    id: `doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    file_name: file.name,
    extension: ext || 'file',
    size_kb: Math.max(1, Math.round(file.size / 1024)),
    uploaded_at: new Date().toISOString(),
    parser,
    page_count: pageCount,
    word_count: words,
    warning,
    extracted_preview: extractedText.slice(0, 600),
    full_text: extractedText.slice(0, 30000),
    detected_metrics: metrics,
    detected_coords: coords,
    crops_mentioned: cropsMentioned,
    weeds_mentioned: weedsMentioned,
    report_type: isWater && !isSoil ? 'water' : isSoil ? 'soil' : 'general',
  };

  doc.analysis = buildDocumentAnalysisReport(doc);
  return doc;
}

export function buildDocumentAnalysisReport(doc, locale = 'ar') {
  const ar = locale === 'ar';
  const m = doc.detected_metrics || {};
  const findings = [];
  const actions = [];

  if (doc.warning === 'scanned_pdf') {
    findings.push(
      ar
        ? `الملف عبارة عن PDF ممسوح ضوئياً (صور بدون طبقة نصية — ${doc.page_count || 1} صفحة). تم حفظه وربطه بسجل المزرعة.`
        : `Scanned image-only PDF detected (${doc.page_count || 1} pages). Attached to farm vault.`,
    );
    actions.push(
      ar
        ? 'أدخل قيم EC وpH ونسبة الرمل يدوياً من تبويب "المياه والحشائش" لتفعيل التحليل الكمي الدقيق فوراً.'
        : 'Enter EC, pH, and Sand % manually in Water & Weeds to activate calibrated recommendations.',
    );
  } else if (doc.warning === 'legacy_doc_limited') {
    findings.push(ar ? 'ملف Word قديم بصيغة (.doc) ثنائية — تم استخلاص النص المتاح منه.' : 'Legacy binary .doc file — extracted readable text segments.');
    actions.push(ar ? 'لأفضل دقة، احفظه بصيغة .docx أو .pdf نصي.' : 'Save as .docx or text-based .pdf for maximum extraction fidelity.');
  }

  if (m.ec_ds_m !== undefined) {
    if (m.ec_ds_m > 4.5) {
      findings.push(ar ? `⚠️ ملوحة مرتفعة جداً (${m.ec_ds_m} dS/m) — خطر شديد على معظم المحاصيل التقليدية.` : `Very high salinity (${m.ec_ds_m} dS/m).`);
      actions.push(ar ? 'التوجه لمحاصيل فائقة التحمل (شعير، جوجوبا، نخيل) وتطبيق معامل غسيل 25%–30% أو خلط/تحلية RO.' : 'Prioritize barley, jojoba, or date palm with 25–30% leaching fraction.');
    } else if (m.ec_ds_m > 2.2) {
      findings.push(ar ? `ملوحة متوسطة إلى عالية (${m.ec_ds_m} dS/m) — غير مناسبة للفول السوداني أو البطاطس أو الموالح.` : `Moderate-high salinity (${m.ec_ds_m} dS/m) — unsuitable for sensitive peanut/citrus.`);
      actions.push(ar ? 'تطبيق معامل غسيل 15%–20% وإضافة هيوميك أسيد والري بنبضات قصيرة متقاربة.' : 'Apply 15–20% leaching fraction with humic acid and short drip pulses.');
    } else {
      findings.push(ar ? `✅ ملوحة جيدة (${m.ec_ds_m} dS/m) تسمح بتنوع واسع من المحاصيل.` : `Good salinity (${m.ec_ds_m} dS/m).`);
    }
  }

  if (m.ph !== undefined) {
    if (m.ph >= 7.8) {
      findings.push(ar ? `قلوية مرتفعة (pH ${m.ph}) تثبّت الحديد والفوسفور وتسبب اصفرار الأوراق.` : `Alkaline pH (${m.ph}) locks iron and phosphorus.`);
      actions.push(ar ? 'استخدام كبريت زراعي ميكروني (150 كجم/فدان) + حقن حمض فوسفوريك + حديد مخلّب Fe-EDDHA 6%.' : 'Apply elemental sulfur, phosphoric acid injection, and Fe-EDDHA 6%.');
    } else if (m.ph >= 6.2) {
      findings.push(ar ? `✅ درجة حموضة متوازنة (pH ${m.ph}).` : `Balanced pH (${m.ph}).`);
    }
  }

  if (m.sand_pct !== undefined && m.sand_pct >= 75) {
    findings.push(ar ? `تربة رملية خشنة (${m.sand_pct}% رمل) — سريعة الصرف وغسل الأسمدة.` : `Coarse sandy soil (${m.sand_pct}% sand) — rapid leaching risk.`);
    actions.push(ar ? 'إضافة 15 م³ كومبوست/فدان وتقسيم التسميد الأزوتي والبوتاسي لدفعات صغيرة متكررة.' : 'Add 15 m³ compost/feddan and split NPK into frequent small doses.');
  }

  if (m.lime_pct !== undefined && m.lime_pct >= 12) {
    findings.push(ar ? `نسبة جير/كربونات كالسيوم مرتفعة (${m.lime_pct}%) — تربة جيرية.` : `High active lime (${m.lime_pct}% CaCO3).`);
    actions.push(ar ? 'إضافة جبس وكبريت ومادة عضوية وعدم الاعتماد على سلفات الحديد العادية.' : 'Use gypsum, sulfur, compost, and chelated Fe-EDDHA.');
  }

  if (m.iron_ppm !== undefined && m.iron_ppm < 4.5) {
    findings.push(ar ? `نقص واضح في الحديد (${m.iron_ppm} ppm).` : `Iron deficiency (${m.iron_ppm} ppm).`);
  }

  if (doc.crops_mentioned?.length) {
    findings.push(ar ? `محاصيل مذكورة في الملف: ${doc.crops_mentioned.join('، ')}.` : `Crops mentioned: ${doc.crops_mentioned.join(', ')}.`);
  }
  if (doc.weeds_mentioned?.length) {
    findings.push(ar ? `حشائش مذكورة في الملف: ${doc.weeds_mentioned.join('، ')}.` : `Weeds mentioned: ${doc.weeds_mentioned.join(', ')}.`);
  }
  if (doc.detected_coords) {
    findings.push(ar ? `📍 تم اكتشاف إحداثيات داخل الملف: ${doc.detected_coords.center_lat}°N, ${doc.detected_coords.center_lng}°E.` : `Coordinates detected: ${doc.detected_coords.center_lat}, ${doc.detected_coords.center_lng}.`);
  }

  if (!findings.length && doc.word_count > 0) {
    findings.push(ar ? `تم استخراج ${doc.word_count} كلمة بنجاح${doc.page_count ? ` من ${doc.page_count} صفحة` : ''}.` : `Extracted ${doc.word_count} words cleanly.`);
  }
  if (!actions.length) {
    actions.push(ar ? 'اسأل المساعد الآن بأي سؤال مخصص عن محتوى الملف.' : 'Ask the assistant any question about this document.');
  }

  const quality = doc.warning === 'scanned_pdf'
    ? { id: 'scanned', label_ar: 'ملف ممسوح ضوئياً (صور)', label_en: 'Scanned Image PDF', color: 'amber' }
    : Object.keys(m).length > 0
    ? { id: 'calibrated', label_ar: 'تحليل كمي كامل (معايرة معملية)', label_en: 'Full Quantitative Analysis', color: 'emerald' }
    : doc.word_count > 0
    ? { id: 'text', label_ar: 'تحليل نصي كامل', label_en: 'Full Text Extracted', color: 'sky' }
    : { id: 'partial', label_ar: 'استخلاص جزئي', label_en: 'Partial Extract', color: 'amber' };

  return { quality, findings, actions };
}

export function buildReportText({ farm, telemetry, targetPlan, waterResult, locale = 'ar' }) {
  const ar = locale === 'ar';
  const zones = telemetry?.soil_zones || [];
  const well = farm?.well_info || {};
  const ec = well.ec_ds_m ?? well.estimated_ec_ds_m ?? 3.4;
  const ph = well.ph ?? well.estimated_ph ?? 8.1;
  const lines = ar
    ? [
        '==================================================',
        '  مدار | MADAR — GIS & REMOTE SENSING',
        '  نرصد .. نحلل .. نحمي محاصيلنا',
        '  تقرير ذكاء المزرعة الشامل',
        '==================================================',
        `تاريخ التقرير: ${new Date().toLocaleString('ar-EG')}`,
        `اسم المزرعة: ${farm?.name_ar || farm?.name || '-'}`,
        `المساحة: ${farm?.area_feddans || '-'} فدان`,
        `الإحداثيات: ${Number(farm?.center_lat || 0).toFixed(5)}°N, ${Number(farm?.center_lng || 0).toFixed(5)}°E`,
        `القمر الصناعي: Sentinel-2 L2A (${telemetry?.scene?.scene_date || '-'})`,
        `متوسط NDVI: ${telemetry?.vegetation?.ndvi_mean ?? '-'} | NDMI: ${telemetry?.vegetation?.ndmi_mean ?? '-'} | EVI: ${telemetry?.vegetation?.evi_mean ?? '-'}`,
        `رطوبة التربة (0-7 سم): ${telemetry?.soil_moisture?.sm_0_7_pct ?? '-'}% | (7-28 سم): ${telemetry?.soil_moisture?.sm_7_28_pct ?? '-'}%`,
        `مياه البئر: EC=${ec} dS/m | pH=${ph} | الحالة: ${well.lab_tested ? 'معايرة معملية' : 'تقدير أولي (غير محلل معملياً)'}`,
        '',
        '--- القطاعات المتباينة داخل الأرض ---',
        ...zones.map(
          (z) =>
            `• ${z.label_ar} (${z.area_feddans} فدان): رمل ${z.soil_profile?.sand_pct}% | pH ${z.soil_profile?.ph} | NDVI ${z.health_metrics?.ndvi} | بقاء ${z.health_metrics?.survival_pct}% — ${(z.issues_ar || [])[0] || ''}`,
        ),
        '',
        '--- خطة التسميد والري الموصى بها ---',
        ...(targetPlan
          ? [
              `المحصول المستهدف: ${targetPlan.name_ar}`,
              `NPK/فدان: N=${targetPlan.npk_per_feddan_kg?.N} · P2O5=${targetPlan.npk_per_feddan_kg?.P2O5} · K2O=${targetPlan.npk_per_feddan_kg?.K2O} كجم`,
              `احتياج الري اليومي (FAO-56): ${targetPlan.irrigation_schedule?.daily_m3_per_feddan} م³/فدان/يوم (معامل غسيل ${targetPlan.irrigation_schedule?.leaching_fraction_pct}%)`,
              ...(targetPlan.amendments || []).map((a) => `  - ${a.item_ar}: ${a.rate_per_feddan} (الإجمالي: ${a.total_for_parcel})`),
            ]
          : ['افتح تبويب المحاصيل لتخصيص خطة محصول محدد.']),
        '',
        '--- تقييم مياه البئر ---',
        waterResult ? `درجة التوافق: ${waterResult.compatibility_score}% (${waterResult.compatibility_ar})` : '—',
        '==================================================',
        'NASA Space Apps Global Nominee (2026) | تحقق ميداني: سيناء 26 فدان',
      ]
    : [
        '==================================================',
        '  MADAR | GIS & REMOTE SENSING',
        '  Monitor .. Analyze .. Protect Our Crops',
        '  Farm Intelligence Report',
        '==================================================',
        `Date: ${new Date().toISOString()}`,
        `Farm: ${farm?.name || '-'}`,
        `Area: ${farm?.area_feddans || '-'} feddans`,
        `Coordinates: ${Number(farm?.center_lat || 0).toFixed(5)}°N, ${Number(farm?.center_lng || 0).toFixed(5)}°E`,
        `NDVI: ${telemetry?.vegetation?.ndvi_mean ?? '-'} | NDMI: ${telemetry?.vegetation?.ndmi_mean ?? '-'} | EVI: ${telemetry?.vegetation?.evi_mean ?? '-'}`,
        `Well Water: EC=${ec} dS/m | pH=${ph} | ${well.lab_tested ? 'Lab-Calibrated' : 'Satellite Estimate'}`,
        '',
        '--- Parcel Zones ---',
        ...zones.map(
          (z) => `• ${z.label} (${z.area_feddans} fed): Sand ${z.soil_profile?.sand_pct}%, pH ${z.soil_profile?.ph}, NDVI ${z.health_metrics?.ndvi}, Survival ${z.health_metrics?.survival_pct}%`,
        ),
      ];
  return lines.join('\n');
}

export function downloadTxtReport(args) {
  const txt = buildReportText(args);
  const blob = new Blob([`\uFEFF${txt}`], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `madar-report-${args.farm?.slug || 'farm'}.txt`);
}

export function downloadWordReport(args) {
  const ar = (args.locale || 'ar') === 'ar';
  const dir = ar ? 'rtl' : 'ltr';
  const { farm, telemetry, targetPlan, waterResult } = args;
  const zones = telemetry?.soil_zones || [];
  const well = farm?.well_info || {};
  const html = `<!DOCTYPE html>
<html lang="${ar ? 'ar' : 'en'}" dir="${dir}">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #0f172a; line-height: 1.6; direction: ${dir}; }
  h1 { color: #02457a; border-bottom: 3px solid #22c55e; padding-bottom: 6px; }
  h2 { color: #065f46; margin-top: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: ${ar ? 'right' : 'left'}; font-size: 13px; }
  th { background: #0d223f; color: #ffffff; }
  .badge { background: #dcfce7; color: #166534; padding: 4px 10px; border-radius: 6px; font-weight: bold; }
</style>
</head>
<body>
  <h1>${ar ? 'مدار | MADAR — تقرير ذكاء المزرعة' : 'MADAR — Farm Intelligence Report'}</h1>
  <p><strong>${ar ? 'نرصد .. نحلل .. نحمي محاصيلنا' : 'Monitor .. Analyze .. Protect Our Crops'}</strong> · NASA Space Apps Global Nominee (2026)</p>
  <table>
    <tr><th>${ar ? 'المزرعة' : 'Farm'}</th><td>${ar ? farm?.name_ar : farm?.name}</td></tr>
    <tr><th>${ar ? 'المساحة' : 'Area'}</th><td>${farm?.area_feddans} ${ar ? 'فدان' : 'feddans'}</td></tr>
    <tr><th>${ar ? 'الإحداثيات' : 'Coordinates'}</th><td>${Number(farm?.center_lat || 0).toFixed(5)}°N, ${Number(farm?.center_lng || 0).toFixed(5)}°E</td></tr>
    <tr><th>NDVI / NDMI / EVI</th><td>${telemetry?.vegetation?.ndvi_mean ?? '-'} / ${telemetry?.vegetation?.ndmi_mean ?? '-'} / ${telemetry?.vegetation?.evi_mean ?? '-'}</td></tr>
    <tr><th>${ar ? 'مياه البئر' : 'Well Water'}</th><td>EC: ${well.ec_ds_m ?? well.estimated_ec_ds_m ?? 3.4} dS/m · pH: ${well.ph ?? well.estimated_ph ?? 8.1} (${well.lab_tested ? (ar ? 'معايرة معملية' : 'Lab-Calibrated') : (ar ? 'تقدير أولي' : 'Estimated')})</td></tr>
  </table>
  <h2>${ar ? 'تحليل القطاعات المتباينة' : 'Intra-Parcel Zones'}</h2>
  <table>
    <tr>
      <th>${ar ? 'القطاع' : 'Zone'}</th>
      <th>${ar ? 'المساحة' : 'Area'}</th>
      <th>${ar ? 'رمل %' : 'Sand %'}</th>
      <th>pH</th>
      <th>NDVI</th>
      <th>${ar ? 'البقاء %' : 'Survival %'}</th>
    </tr>
    ${zones
      .map(
        (z) =>
          `<tr><td>${ar ? z.label_ar : z.label}</td><td>${z.area_feddans}</td><td>${z.soil_profile?.sand_pct}%</td><td>${z.soil_profile?.ph}</td><td>${z.health_metrics?.ndvi}</td><td>${z.health_metrics?.survival_pct}%</td></tr>`,
      )
      .join('')}
  </table>
  ${
    targetPlan
      ? `<h2>${ar ? `خطة تعديل التربة والتسميد (${targetPlan.name_ar})` : `Soil Conditioning Plan (${targetPlan.name_en})`}</h2>
         <ul>${(targetPlan.amendments || []).map((a) => `<li><strong>${a.item_ar || a.item_en}</strong>: ${a.rate_per_feddan} — ${a.total_for_parcel}</li>`).join('')}</ul>`
      : ''
  }
  ${
    waterResult
      ? `<p class="badge">${ar ? `توافق مياه البئر: ${waterResult.compatibility_score}% — ${waterResult.compatibility_ar}` : `Water Compatibility: ${waterResult.compatibility_score}%`}</p>`
      : ''
  }
</body>
</html>`;
  const blob = new Blob([`\uFEFF${html}`], { type: 'application/msword;charset=utf-8' });
  triggerDownload(blob, `madar-report-${farm?.slug || 'farm'}.doc`);
}

export function printPdfReport() {
  window.print();
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
