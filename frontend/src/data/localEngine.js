// Client-side agronomic & demo engine for GitHub Pages static mode and graceful offline fallback.
// Mirrors infra/postgres/init/002_seed.sql and docs/agronomy-kb/ exactly.

export const SINAI_FARM = {
  id: '22222222-2222-4222-8222-222222222201',
  slug: 'sinai-26-feddan',
  name: 'Sinai 26-Feddan Reclamation Farm',
  name_ar: 'مزرعة سيناء التجريبية — 26 فدان استصلاح',
  region: 'North / Central Sinai',
  status: 'virgin_reclamation',
  area_feddans: 26,
  geometry_geojson: {
    type: 'Polygon',
    coordinates: [[
      [32.51, 30.8],
      [32.513462, 30.8],
      [32.513462, 30.802977],
      [32.51, 30.802977],
      [32.51, 30.8],
    ]],
  },
  center_lat: 30.801488,
  center_lng: 32.511731,
  planting_date: '2026-03-15',
  target_crop: 'olive',
  irrigation_system: 'drip',
  crop_history: [
    { year: 2025, crop: 'peanut', outcome_ar: 'فشل جزئي في القطاع ب بسبب ملوحة المياه وارتفاع القلوية' },
    { year: 2026, crop: 'olive', outcome_ar: 'بقاء متقطع للزيتون (62%) مع تفاوت شديد في قوام التربة وانتشار الحلفا والعاقول' },
  ],
  well_info: {
    has_well: true,
    depth_m: 115,
    lab_tested: false,
    estimated_ec_ds_m: 3.4,
    estimated_ph: 8.1,
    sodium_meq_l: 7.2,
    chloride_meq_l: 6.1,
    bicarbonate_meq_l: 3.8,
    boron_ppm: 0.65,
  },
  is_demo: true,
};

export const SINAI_ZONES = [
  {
    code: 'A',
    label: 'Zone A — Patchy Olive Survival',
    label_ar: 'القطاع أ — زيتون بنمو متقطع',
    area_feddans: 7.5,
    color_hex: '#22c55e',
    geometry_geojson: {
      type: 'Polygon',
      coordinates: [[
        [32.51, 30.801488], [32.511997, 30.801488], [32.511997, 30.802977], [32.51, 30.802977], [32.51, 30.801488],
      ]],
    },
    soil_profile: { sand_pct: 68, silt_pct: 18, clay_pct: 14, texture_ar: 'رملي طميي', texture_en: 'Sandy Loam', ph: 7.9, ec_ds_m: 2.1, soc_g_kg: 4.2, lime_pct: 9 },
    health_metrics: { ndvi: 0.36, ndmi: 0.01, evi: 0.28, survival_pct: 74, moisture_pct: 18.5 },
    issues_ar: ['بقاء جيد للزيتون (74%) لكن بقع رملية تسبب تفاوت النمو', 'انخفاض المادة العضوية يتطلب كومبوست وهيوميك'],
    issues_en: ['Good olive survival (74%) with patchy sandy pockets', 'Low organic matter requires compost and humic acid'],
  },
  {
    code: 'B',
    label: 'Zone B — Failed Peanut Zone',
    label_ar: 'القطاع ب — منطقة فشل الفول السوداني',
    area_feddans: 5.5,
    color_hex: '#ef4444',
    geometry_geojson: {
      type: 'Polygon',
      coordinates: [[
        [32.511997, 30.801488], [32.513462, 30.801488], [32.513462, 30.802977], [32.511997, 30.802977], [32.511997, 30.801488],
      ]],
    },
    soil_profile: { sand_pct: 87, silt_pct: 8, clay_pct: 5, texture_ar: 'رملي خشن سريع الصرف', texture_en: 'Coarse Sand', ph: 8.2, ec_ds_m: 3.8, soc_g_kg: 2.1, lime_pct: 11 },
    health_metrics: { ndvi: 0.14, ndmi: -0.18, evi: 0.1, survival_pct: 31, moisture_pct: 9.4 },
    issues_ar: ['فشل محصول الفول السوداني بسبب ملوحة المياه (>2.2) وقلوية التربة', 'نقص حاد في الكالسيوم والحديد والاحتفاظ بالماء'],
    issues_en: ['Peanut failure from water salinity (>2.2) and alkaline pH', 'Severe calcium, iron, and water-holding deficit'],
  },
  {
    code: 'C',
    label: 'Zone C — Invasive Desert Weeds',
    label_ar: 'القطاع ج — بؤرة حشائش صحراوية غازية',
    area_feddans: 6.5,
    color_hex: '#f97316',
    geometry_geojson: {
      type: 'Polygon',
      coordinates: [[
        [32.51, 30.8], [32.511731, 30.8], [32.511731, 30.801488], [32.51, 30.801488], [32.51, 30.8],
      ]],
    },
    soil_profile: { sand_pct: 61, silt_pct: 23, clay_pct: 16, texture_ar: 'طميي رملي منخفض', texture_en: 'Loamy Sand (Low)', ph: 8.0, ec_ds_m: 2.9, soc_g_kg: 5.1, lime_pct: 13 },
    health_metrics: { ndvi: 0.29, ndmi: -0.04, evi: 0.22, survival_pct: 55, moisture_pct: 16.1 },
    issues_ar: ['انتشار كثيف للحلفا والعاقول والسعد ينافس الشتلات على الماء', 'تجمع رطوبة موضعي يشير لاحتمال تسريب شبكة أو انخفاض'],
    issues_en: ['Heavy halfa grass, camelthorn, and nutsedge', 'Localized seepage pocket suggests drip leak or depression'],
  },
  {
    code: 'D',
    label: 'Zone D — Calcareous Alkaline Ridge',
    label_ar: 'القطاع د — مرتفع جيري عالي القلوية',
    area_feddans: 6.5,
    color_hex: '#eab308',
    geometry_geojson: {
      type: 'Polygon',
      coordinates: [[
        [32.511731, 30.8], [32.513462, 30.8], [32.513462, 30.801488], [32.511731, 30.801488], [32.511731, 30.8],
      ]],
    },
    soil_profile: { sand_pct: 72, silt_pct: 15, clay_pct: 13, texture_ar: 'رملي جيري', texture_en: 'Calcareous Sandy', ph: 8.5, ec_ds_m: 3.4, soc_g_kg: 2.6, lime_pct: 24 },
    health_metrics: { ndvi: 0.17, ndmi: -0.14, evi: 0.13, survival_pct: 46, moisture_pct: 11.8 },
    issues_ar: ['نسبة جير نشط مرتفعة (24%) تثبت الفوسفور والحديد', 'يُنصح بكبريت زراعي + حديد مخلّب Fe-EDDHA أو جوجوبا/نخيل'],
    issues_en: ['High active lime (24%) locks P and Fe', 'Needs sulfur + Fe-EDDHA or shifting to jojoba/date palm'],
  },
];

export const PORTFOLIO_FARMS = [
  { id: SINAI_FARM.id, name: SINAI_FARM.name, name_ar: SINAI_FARM.name_ar, region: 'North Sinai', area_feddans: 26, target_crop: 'olive', status: 'virgin_reclamation', tier: 'Starter', cycle_months: 12, annual_price_egp: 23000, reseller_share_pct: 0.2, commission_egp: 4600 },
  { id: '22222222-2222-4222-8222-222222222202', name: 'Nubariya Citrus Block', name_ar: 'مزرعة النوبارية — موالح 48 فدان', region: 'Nubariya', area_feddans: 48, target_crop: 'citrus', status: 'active_farm', tier: 'Starter', cycle_months: 12, annual_price_egp: 34000, reseller_share_pct: 0.2, commission_egp: 6800 },
  { id: '22222222-2222-4222-8222-222222222203', name: 'Wadi El Natrun Dates', name_ar: 'مزرعة وادي النطرون — نخيل وزيتون 120 فدان', region: 'Wadi El Natrun', area_feddans: 120, target_crop: 'date_palm', status: 'active_farm', tier: 'Commercial', cycle_months: 12, annual_price_egp: 108000, reseller_share_pct: 0.22, commission_egp: 23760 },
];

export const CROPS = [
  { id: 'olive', name_ar: 'زيتون (بيكوال / منزانيلو)', name_en: 'Olive (Picual)', cycle_months: 12, opt_ec: 2.0, max_ec: 4.5, kc: 0.65, season_m3: 2600, drought: 'high', N: 65, P2O5: 28, K2O: 75, baseScore: 86, notes_ar: 'ممتاز لاستصلاح سيناء ومقاوم للملوحة والجفاف.', notes_en: 'Strong desert reclamation staple with salinity resilience.' },
  { id: 'date_palm', name_ar: 'نخيل بلح (برحي / مجدول)', name_en: 'Date Palm (Medjool)', cycle_months: 12, opt_ec: 3.0, max_ec: 6.0, kc: 0.9, season_m3: 4800, drought: 'very_high', N: 85, P2O5: 35, K2O: 110, baseScore: 91, notes_ar: 'الأكثر تحملاً للملوحة والحرارة العالية في سيناء.', notes_en: 'Top heat and salinity tolerance for Sinai reclamation.' },
  { id: 'jojoba', name_ar: 'جوجوبا (استصلاح صحراوي)', name_en: 'Jojoba', cycle_months: 12, opt_ec: 3.5, max_ec: 7.5, kc: 0.45, season_m3: 1500, drought: 'very_high', N: 35, P2O5: 18, K2O: 35, baseScore: 93, notes_ar: 'مثالي للقطاع د الجيري والقطاعات عالية الملوحة بأقل مياه.', notes_en: 'Ideal low-water option for calcareous/saline ridges.' },
  { id: 'barley', name_ar: 'شعير', name_en: 'Barley', cycle_months: 6, opt_ec: 3.5, max_ec: 6.5, kc: 1.1, season_m3: 1850, drought: 'very_high', N: 50, P2O5: 24, K2O: 20, baseScore: 88, notes_ar: 'أفضل محصول تأسيسي للسنة الأولى لخفض المخاطر.', notes_en: 'Best low-risk Year-1 starter grain.' },
  { id: 'pomegranate', name_ar: 'رمان (وندر فل)', name_en: 'Pomegranate', cycle_months: 12, opt_ec: 2.2, max_ec: 4.2, kc: 0.75, season_m3: 3200, drought: 'high', N: 60, P2O5: 28, K2O: 80, baseScore: 82, notes_ar: 'ناجح جداً في سيناء مع انتظام التنقيط.', notes_en: 'Strong Sinai performer with steady drip irrigation.' },
  { id: 'sugar_beet', name_ar: 'بنجر السكر', name_en: 'Sugar Beet', cycle_months: 6, opt_ec: 3.0, max_ec: 5.5, kc: 1.15, season_m3: 2650, drought: 'high', N: 70, P2O5: 35, K2O: 55, baseScore: 80, notes_ar: 'يتحمل ملوحة متوسطة وعائده ممتاز.', notes_en: 'Good cash crop for moderately saline water.' },
  { id: 'wheat', name_ar: 'قمح (خبز / مكرونة)', name_en: 'Wheat', cycle_months: 6, opt_ec: 2.0, max_ec: 4.2, kc: 1.15, season_m3: 2200, drought: 'moderate', N: 75, P2O5: 30, K2O: 24, baseScore: 73, notes_ar: 'يتطلب مكافحة مبكرة للزمير البري وتجزئة الأزوت.', notes_en: 'Needs early wild oat control and split nitrogen.' },
  { id: 'sesame', name_ar: 'سمسم', name_en: 'Sesame', cycle_months: 4, opt_ec: 1.8, max_ec: 3.2, kc: 0.95, season_m3: 1900, drought: 'high', N: 45, P2O5: 25, K2O: 30, baseScore: 71, notes_ar: 'دورة صيفية سريعة (4 شهور) ومنخفضة التكلفة.', notes_en: 'Fast 4-month summer oilseed.' },
  { id: 'peanut', name_ar: 'فول سوداني', name_en: 'Peanut (Groundnut)', cycle_months: 6, opt_ec: 1.2, max_ec: 2.2, kc: 1.15, season_m3: 3100, drought: 'moderate', N: 22, P2O5: 42, K2O: 48, baseScore: 34, notes_ar: 'حساس جداً للملوحة فوق 2.2 — يحتاج تكييف تربة ومياه.', notes_en: 'Very sensitive above EC 2.2 — needs conditioning.' },
  { id: 'potato', name_ar: 'بطاطس', name_en: 'Potato', cycle_months: 4, opt_ec: 1.0, max_ec: 1.8, kc: 1.15, season_m3: 2400, drought: 'low', N: 85, P2O5: 45, K2O: 115, baseScore: 28, notes_ar: 'دورة 4 شهور سريعة لكنها تتطلب ماء عذب.', notes_en: 'Fast 4-month cycle requiring low-EC water.' },
  { id: 'citrus', name_ar: 'موالح (فالنسيا)', name_en: 'Citrus', cycle_months: 12, opt_ec: 1.0, max_ec: 1.7, kc: 0.7, season_m3: 4100, drought: 'low', N: 80, P2O5: 30, K2O: 90, baseScore: 26, notes_ar: 'حساس جداً للكلوريد والبورون وملوحة البئر.', notes_en: 'Very sensitive to chloride, boron, and salinity.' },
  { id: 'tomato', name_ar: 'طماطم', name_en: 'Tomato', cycle_months: 4, opt_ec: 1.3, max_ec: 2.4, kc: 1.15, season_m3: 2800, drought: 'low', N: 90, P2O5: 45, K2O: 120, baseScore: 46, notes_ar: 'تحتاج كالسيوم منتظم وماء منخفض الملوحة.', notes_en: 'Requires regular calcium and low-EC water.' },
];

export const WEEDS = [
  { id: 'halfa_grass', name_ar: 'الحلفا (Imperata cylindrica)', name_en: 'Halfa / Cogongrass', severity: 'high', id_ar: 'أوراق قائمة حادة ذات عرق أبيض وريزومات عميقة تخترق الرمل.', mech_ar: 'حرث عميق متكرر صيفاً مع جمع الريزومات يدوياً خارج الأرض.', cult_ar: 'تظليل بالزراعة التحميلية ومنع ترطيب البقع الخالية.', chem_ar: 'رش موضعي جهازي (مجموعة جلايفوسات/كليثوديم) بواقي انجراف حول الأشجار.' },
  { id: 'nutsedge', name_ar: 'السعد (Cyperus rotundus)', name_en: 'Purple Nutsedge', severity: 'high', id_ar: 'ساق مثلثة وأوراق لامعة تنمو سريعاً من درنات متصلة.', mech_ar: 'تشميس شمسي بالبلاستيك الشفاف 4–6 أسابيع صيفاً.', cult_ar: 'تقييد رطوبة التنقيط حول الجذور واستخدام ملش أسود.', chem_ar: 'هالوسلفورون ميثيل/بنتازون للتحكم الانتقائي حسب تسجيل المحصول.' },
  { id: 'camelthorn', name_ar: 'العاقول الصحراوي (Alhagi)', name_en: 'Camelthorn', severity: 'medium', id_ar: 'شجيرة شوكية عميقة الجذور تنتشر بالقطاعات الجيرية المالحة.', mech_ar: 'قطع متكرر تحت سطح التربة مع معاملة القاعدة مباشرة.', cult_ar: 'مؤشر حيوي لمواقع الملوحة/الرطوبة العميقة لتوجيه عينات التربة.', chem_ar: 'رش موضعي محمي بعيداً عن جذور الشتلات.' },
  { id: 'bermuda_grass', name_ar: 'النجيل البلدي (Cynodon)', name_en: 'Bermuda Grass', severity: 'medium', id_ar: 'مدادات زاحفة تشكل حصيرة تخنق الشتلات الصغيرة.', mech_ar: 'عزيق سطحي وتجفيف المجموع الجذري حول حلقات الزيتون.', cult_ar: 'تغطية بالقش/الكومبوست 8–10 سم حول الأشجار.', chem_ar: 'مبيد رفيع الأوراق اختياري (مجموعة كليثوديم أو فلوازيفوب).' },
  { id: 'wild_oat', name_ar: 'الزمير البري (Avena fatua)', name_en: 'Wild Oat', severity: 'medium', id_ar: 'يشبه القمح لكنه أطول وله سفا ملتوية وبذور تتساقط مبكراً.', mech_ar: 'إنبات كاذب برية خفيفة قبل الزراعة ثم عزيق.', cult_ar: 'دورة برسيم مصري — الحش المتكرر يمنع تكوين البذور.', chem_ar: 'كلودينافوب أو بينوكسادين بعد الإنبات (3–5 أوراق).' },
  { id: 'purslane', name_ar: 'الرجلة البرية (Portulaca)', name_en: 'Common Purslane', severity: 'low', id_ar: 'أوراق لحمية سميكة تعيد التجذير إن تُركت على تربة رطبة.', mech_ar: 'عزيق مبكر جداً وإزالة النباتات قبل الإزهار.', cult_ar: 'منع ترطيب المسافات بين خطوط التنقيط.', chem_ar: 'مبيدات ما قبل الإنبات الاختيارية للمحصول الصيفي.' },
];

export const SUPPLIERS = [
  { id: '33333333-3333-4333-8333-333333333301', name_ar: 'شركة الدلتا للمخصبات والمعالجات', region: 'العاشر من رمضان / الإسماعيلية', commission_rate: 0.055, delivery_days: '2-3 أيام' },
  { id: '33333333-3333-4333-8333-333333333302', name_ar: 'سيناء جرين لمستلزمات الاستصلاح', region: 'الإسماعيلية / العريش', commission_rate: 0.065, delivery_days: '1-2 يوم' },
  { id: '33333333-3333-4333-8333-333333333303', name_ar: 'معامل النيل للعناصر المخلّبة والهيوميك', region: 'مدينة السادات / النوبارية', commission_rate: 0.075, delivery_days: '2-4 أيام' },
];

export const PRODUCTS = [
  { id: 'p1', sku: 'SG-GYP-1T', supplier_id: '33333333-3333-4333-8333-333333333302', supplier_name_ar: 'سيناء جرين لمستلزمات الاستصلاح', category: 'amendment', name_ar: 'جبس زراعي نقي (طن)', name: 'Agricultural Gypsum (ton)', unit: 'ton', market_price_egp: 1650, partner_price_egp: 1380, commission_rate: 0.065, tags: ['salinity', 'calcareous', 'peanut', 'olive'] },
  { id: 'p2', sku: 'SG-SUL-50', supplier_id: '33333333-3333-4333-8333-333333333302', supplier_name_ar: 'سيناء جرين لمستلزمات الاستصلاح', category: 'amendment', name_ar: 'كبريت زراعي ميكروني 98% (50 كجم)', name: 'Elemental Sulfur 98% (50 kg)', unit: 'bag', market_price_egp: 1250, partner_price_egp: 1020, commission_rate: 0.065, tags: ['ph_high', 'calcareous', 'olive'] },
  { id: 'p3', sku: 'SG-CMP-M3', supplier_id: '33333333-3333-4333-8333-333333333302', supplier_name_ar: 'سيناء جرين لمستلزمات الاستصلاح', category: 'organic', name_ar: 'كومبوست نباتي معامل حرارياً (م³)', name: 'Heat-Treated Compost (m³)', unit: 'm3', market_price_egp: 620, partner_price_egp: 510, commission_rate: 0.065, tags: ['sand', 'organic_matter'] },
  { id: 'p4', sku: 'DF-AMS-50', supplier_id: '33333333-3333-4333-8333-333333333301', supplier_name_ar: 'شركة الدلتا للمخصبات والمعالجات', category: 'fertilizer', name_ar: 'سلفات النشادر 20.6% حامضي (50 كجم)', name: 'Ammonium Sulfate 20.6%', unit: 'bag', market_price_egp: 1150, partner_price_egp: 990, commission_rate: 0.055, tags: ['nitrogen', 'ph_high'] },
  { id: 'p5', sku: 'DF-SOP-25', supplier_id: '33333333-3333-4333-8333-333333333301', supplier_name_ar: 'شركة الدلتا للمخصبات والمعالجات', category: 'fertilizer', name_ar: 'سلفات بوتاسيوم ذوّاب 50% (25 كجم)', name: 'Potassium Sulfate SOP 50%', unit: 'bag', market_price_egp: 1480, partner_price_egp: 1290, commission_rate: 0.055, tags: ['potassium', 'salinity'] },
  { id: 'p6', sku: 'DF-PHA-25', supplier_id: '33333333-3333-4333-8333-333333333301', supplier_name_ar: 'شركة الدلتا للمخصبات والمعالجات', category: 'water_treatment', name_ar: 'حمض الفوسفوريك 85% — معالجة مياه (25 لتر)', name: 'Phosphoric Acid 85% (25 L)', unit: 'jerrycan', market_price_egp: 2100, partner_price_egp: 1780, commission_rate: 0.055, tags: ['water_ph', 'phosphorus'] },
  { id: 'p7', sku: 'NC-HUM-5', supplier_id: '33333333-3333-4333-8333-333333333303', supplier_name_ar: 'معامل النيل للعناصر المخلّبة والهيوميك', category: 'biostimulant', name_ar: 'هيوميك + فولفيك أسيد 85% (5 كجم)', name: 'Humic + Fulvic Acid 85%', unit: 'pack', market_price_egp: 1350, partner_price_egp: 1120, commission_rate: 0.075, tags: ['salinity', 'sand', 'humic'] },
  { id: 'p8', sku: 'NC-FE-1', supplier_id: '33333333-3333-4333-8333-333333333303', supplier_name_ar: 'معامل النيل للعناصر المخلّبة والهيوميك', category: 'micronutrient', name_ar: 'حديد مخلّب Fe-EDDHA 6% (1 كجم)', name: 'Chelated Iron Fe-EDDHA 6%', unit: 'pack', market_price_egp: 890, partner_price_egp: 740, commission_rate: 0.075, tags: ['iron', 'calcareous', 'ph_high'] },
  { id: 'p9', sku: 'SG-WEED-1L', supplier_id: '33333333-3333-4333-8333-333333333302', supplier_name_ar: 'سيناء جرين لمستلزمات الاستصلاح', category: 'weed_control', name_ar: 'مبيد اختياري للحشائش الرفيعة حول الأشجار (1 لتر)', name: 'Selective Graminicide (1 L)', unit: 'bottle', market_price_egp: 780, partner_price_egp: 650, commission_rate: 0.065, tags: ['weed_control', 'halfa_grass'] },
];

export function buildLocalTelemetry(farm) {
  const isSinai = farm?.slug === 'sinai-26-feddan' || (farm?.center_lng > 32.2 && farm?.center_lat > 30.5);
  const zones = isSinai ? SINAI_ZONES : [
    {
      code: 'A', label: 'Zone A — Healthy Pocket', label_ar: 'القطاع أ — تربة جيدة', area_feddans: Number((farm.area_feddans * 0.6).toFixed(1)),
      color_hex: '#22c55e', geometry_geojson: farm.geometry_geojson,
      soil_profile: { sand_pct: 58, silt_pct: 24, clay_pct: 18, texture_ar: 'رملي طميي', texture_en: 'Sandy Loam', ph: 7.7, ec_ds_m: 1.7, soc_g_kg: 5.5, lime_pct: 7 },
      health_metrics: { ndvi: 0.49, ndmi: 0.09, evi: 0.39, survival_pct: 86, moisture_pct: 22.1 },
      issues_ar: ['نمو متجانس مع احتياج تسميد بوتاسي متوازن'], issues_en: ['Uniform canopy; balanced potassium advised'],
    },
    {
      code: 'B', label: 'Zone B — Sandy Patch', label_ar: 'القطاع ب — جيب رملي ضعيف', area_feddans: Number((farm.area_feddans * 0.4).toFixed(1)),
      color_hex: '#eab308', geometry_geojson: farm.geometry_geojson,
      soil_profile: { sand_pct: 81, silt_pct: 11, clay_pct: 8, texture_ar: 'رملي خشن', texture_en: 'Coarse Sand', ph: 8.1, ec_ds_m: 2.6, soc_g_kg: 2.8, lime_pct: 12 },
      health_metrics: { ndvi: 0.25, ndmi: -0.06, evi: 0.19, survival_pct: 58, moisture_pct: 12.9 },
      issues_ar: ['فقد رطوبة سريع يحتاج كومبوست وهيوميك'], issues_en: ['Fast drainage; compost and humic acid needed'],
    },
  ];
  const today = new Date();
  const timeseries = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - (11 - i), 1);
    const wave = Math.sin((d.getMonth() - 2) / 12 * Math.PI * 2) * 0.07;
    return {
      month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      ndvi: Number(Math.max(0.09, (isSinai ? 0.24 : 0.39) + wave).toFixed(3)),
      ndmi: Number(((isSinai ? -0.09 : 0.04) - wave * 0.35).toFixed(3)),
      moisture_pct: Number(((isSinai ? 14.2 : 21.5) - wave * 35).toFixed(1)),
    };
  });
  const forecast = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() + i * 864e5);
    const tmax = Number((22.5 + Math.sin(i * 0.7) * 3.1).toFixed(1));
    const wind = Number((9 + (i * 3) % 15).toFixed(1));
    const rain = i === 5 || i === 11 ? 1.8 : 0;
    return {
      date: d.toISOString().slice(0, 10),
      temp_max_c: tmax,
      temp_min_c: Number((tmax - 11).toFixed(1)),
      rain_mm: rain,
      et0_mm: Number((3.4 + (tmax - 20) * 0.2).toFixed(1)),
      wind_kmh: wind,
      spray_safe: wind < 18 && rain < 1 && tmax < 36,
    };
  });
  return {
    telemetry_mode: 'demo_cached',
    confidence_badge: 'Satellite Estimate',
    confidence_badge_ar: 'تقدير ستالايت',
    fallback_notice_ar: 'وضع البيانات التجريبية / المخزّنة مؤقتاً (Demo / Cached Telemetry Mode)',
    fallback_notice_en: 'Demo / Cached Telemetry Mode active',
    scene: { source: 'sentinel-2-l2a (cached)', scene_id: 'S2A_MSIL2A_20261222_SINAI_DEMO', scene_date: '2026-12-22', cloud_cover: 2.1 },
    vegetation: {
      ndvi_mean: Number((zones.reduce((s, z) => s + z.health_metrics.ndvi, 0) / zones.length).toFixed(3)),
      ndmi_mean: Number((zones.reduce((s, z) => s + z.health_metrics.ndmi, 0) / zones.length).toFixed(3)),
      evi_mean: Number((zones.reduce((s, z) => s + z.health_metrics.evi, 0) / zones.length).toFixed(3)),
      savi_mean: Number((zones.reduce((s, z) => s + z.health_metrics.ndvi, 0) / zones.length * 0.89).toFixed(3)),
      crop_classification: [
        { class: 'sparse_veg', label_ar: 'غطاء نباتي متقطع (زيتون/أشجار)', pct: isSinai ? 38 : 56 },
        { class: 'bare_sand', label_ar: 'رمال عارية / إجهاد شديد', pct: isSinai ? 34 : 16 },
        { class: 'weeds', label_ar: 'بقع حشائش صحراوية غازية', pct: isSinai ? 19 : 8 },
        { class: 'crust', label_ar: 'قشرة جيرية / أملاح سطحية', pct: isSinai ? 9 : 20 },
      ],
      timeseries_12m: timeseries,
    },
    soil_moisture: {
      sm_0_7_pct: isSinai ? 14.2 : 21.5,
      sm_7_28_pct: isSinai ? 19.6 : 25.8,
      status_ar: isSinai ? 'إجهاد رطوبي سطحي — يُنصح بري نبضي قصير' : 'رطوبة سطحية متزنة',
      status_en: isSinai ? 'Surface moisture deficit — short drip pulses advised' : 'Balanced moisture',
    },
    soil_zones: zones,
    climate_risk: {
      et0_7d_avg_mm: 4.1,
      risks: [
        { type: 'salinity', label_ar: 'تراكم أملاح حول النقاطات', score: isSinai ? 78 : 42, severity: isSinai ? 'high' : 'low' },
        { type: 'water', label_ar: 'فقد رطوبة التربة الرملية', score: isSinai ? 74 : 48, severity: isSinai ? 'high' : 'moderate' },
        { type: 'heat', label_ar: 'إجهاد حراري ورياح خماسين', score: isSinai ? 68 : 52, severity: 'moderate' },
        { type: 'frost', label_ar: 'صقيع ليلي شتوي', score: 32, severity: 'low' },
      ],
      forecast_14d: forecast,
    },
  };
}

export function localRankCrops(waterEc = 3.4) {
  return CROPS.map((c) => {
    const ecPenalty = waterEc <= c.opt_ec ? 1 : waterEc >= c.max_ec * 1.3 ? 0.3 : Math.max(0.35, 1 - (waterEc - c.opt_ec) / (c.max_ec * 1.3 - c.opt_ec));
    const score = Math.round(Math.min(98, c.baseScore * ecPenalty));
    const cls = score >= 75 ? 'High' : score >= 50 ? 'Moderate' : score >= 25 ? 'Marginal' : 'Unsuitable';
    const cls_ar = score >= 75 ? 'ملاءمة عالية' : score >= 50 ? 'ملاءمة متوسطة' : score >= 25 ? 'ملاءمة هامشية' : 'غير مناسب دون معالجة';
    return { ...c, crop_id: c.id, score, class: cls, class_ar: cls_ar, limiting_factor: waterEc > c.opt_ec ? 'water_ec' : null };
  }).sort((a, b) => b.score - a.score);
}

export function localTargetCrop(cropId, areaFeddans = 26, waterEc = 3.4) {
  const c = CROPS.find((x) => x.id === cropId) || CROPS[0];
  const ranked = localRankCrops(waterEc);
  const current = ranked.find((x) => x.id === c.id);
  const leaching = waterEc > c.opt_ec ? 20 : 5;
  const dailyM3 = Number(((4.8 * c.kc * 4.2 * (1 + leaching / 100)) / 0.88).toFixed(1));
  return {
    crop_id: c.id,
    name_ar: c.name_ar,
    name_en: c.name_en,
    current_suitability: current,
    amendments: [
      { item_ar: 'كبريت زراعي ميكروني 98%', rate_per_feddan: '150 كجم/فدان', total_for_parcel: `${Math.round(150 * areaFeddans).toLocaleString()} كجم`, reason_ar: 'خفض قلوية التربة (pH 8.1–8.5) وتحرير الفوسفور والحديد' },
      { item_ar: 'جبس زراعي نقي', rate_per_feddan: '1.2 طن/فدان', total_for_parcel: `${(1.2 * areaFeddans).toFixed(1)} طن`, reason_ar: 'إزاحة الصوديوم وتوفير الكالسيوم للقطاعات ب ود' },
      { item_ar: 'كومبوست نباتي + هيوميك أسيد', rate_per_feddan: '15 م³ + 6 كجم هيوميك/فدان', total_for_parcel: `${Math.round(15 * areaFeddans)} م³ + ${Math.round(6 * areaFeddans)} كجم`, reason_ar: 'رفع الاحتفاظ بالماء في التربة الرملية الخشنة' },
      { item_ar: 'حديد مخلّب Fe-EDDHA 6%', rate_per_feddan: '2.0 كجم/فدان', total_for_parcel: `${(2.0 * areaFeddans).toFixed(1)} كجم`, reason_ar: 'منع الاصفرار الناتج عن الجير النشط (pH > 7.5)' },
    ],
    npk_per_feddan_kg: { N: Math.round(c.N * 1.15), P2O5: Math.round(c.P2O5 * 1.15), K2O: Math.round(c.K2O * 1.15) },
    commercial_equivalents_per_feddan: {
      ammonium_sulfate_20_6_kg: Math.round((c.N * 1.15) / 0.206),
      phosphoric_acid_85_l: Math.round((c.P2O5 * 1.15) / 0.52),
      potassium_sulfate_50_kg: Math.round((c.K2O * 1.15) / 0.5),
    },
    irrigation_schedule: {
      et0_mm_day: 4.8,
      kc_mid: c.kc,
      leaching_fraction_pct: leaching,
      daily_m3_per_feddan: dailyM3,
      total_parcel_m3_day: Number((dailyM3 * areaFeddans).toFixed(1)),
      pulses_ar: 'ريتان يومياً (نبضات قصيرة فجراً ومساءً) لمنع تركّز الأملاح وغسل الأزوت',
    },
    weekly_schedule: [
      { week: 'الأسبوع 1', stage_ar: 'تأسيس وغسيل أملاح', action_ar: 'هيوميك أسيد + حمض فوسفوريك + تفعيل معامل الغسيل' },
      { week: 'الأسبوع 2', stage_ar: 'دفع خضري أولي', action_ar: `${Math.round((c.N * 1.15) / 0.206 / 12)} كجم/ف سلفات نشادر + عناصر صغرى مخلّبة` },
      { week: 'الأسبوع 3', stage_ar: 'مقاومة ملوحة وتوازن جذري', action_ar: `${Math.round((c.K2O * 1.15) / 0.5 / 12)} كجم/ف سلفات بوتاسيوم + Fe-EDDHA` },
      { week: 'الأسبوع 4', stage_ar: 'تقييم NDVI ومراجعة', action_ar: 'فحص النقاطات وتحديث قراءة الستالايت' },
    ],
    marketplace_tags: ['salinity', 'ph_high', 'calcareous', 'sand', 'iron', 'weed_control'],
  };
}

export function localEvaluateWater(well, cropId = 'olive') {
  const c = CROPS.find((x) => x.id === cropId) || CROPS[0];
  const lab = Boolean(well.lab_tested);
  const ec = Number(well.ec_ds_m ?? well.estimated_ec_ds_m ?? 3.4);
  const ph = Number(well.ph ?? well.estimated_ph ?? 8.1);
  const tds = Math.round(ec * 640);
  const score = ec <= c.opt_ec ? 95 : ec <= c.max_ec ? Math.round(85 - ((ec - c.opt_ec) / (c.max_ec - c.opt_ec)) * 30) : Math.max(12, Math.round(45 - (ec - c.max_ec) * 14));
  const treatments = [];
  if (!lab) treatments.push({ title_ar: 'تحليل البئر إلزامي قبل الاستثمار', actions_ar: ['اسحب عينة بعد تشغيل البئر 30 دقيقة لتحليل EC وpH والصوديوم والكلوريد والبيكربونات والبورون.', 'ارفع التقرير هنا لترقية الدقة من "تقدير ستالايت" إلى "معايرة معملية".'] });
  if (ec > c.opt_ec) treatments.push({ title_ar: 'إدارة الملوحة ومعامل الغسيل', actions_ar: [`تطبيق معامل غسيل إضافي ${Math.min(35, Math.round((ec / (c.max_ec * 2)) * 35))}% فوق احتياج الري.`, 'إضافة هيوميك وفولفيك أسيد (1–1.5 كجم/فدان شهرياً) والري بنبضات قصيرة متقاربة.'] });
  if (ph >= 7.8) treatments.push({ title_ar: 'خفض قلوية المياه ومنع انسداد النقاطات', actions_ar: ['حقن حمض فوسفوريك أو نيتريك معاير معملياً للوصول إلى pH 6.2–6.8.', 'استخدام سلفات النشادر وتنظيف الخطوط دورياً.'] });
  return {
    crop_name_ar: c.name_ar,
    crop_max_ec: c.max_ec,
    lab_tested: lab,
    confidence_badge: lab ? 'Lab-Calibrated' : 'Satellite Estimate',
    confidence_badge_ar: lab ? 'معايرة معملية' : 'تقدير أولي (غير محلل)',
    metrics: { ec_ds_m: ec, tds_ppm: tds, ph },
    compatibility_score: score,
    compatibility_ar: ec <= c.opt_ec ? 'متوافقة ممتازة' : ec <= c.max_ec ? 'متوافقة بشروط ومعامل غسيل' : 'غير متوافقة — خطر خسارة إنتاجية',
    leaching_fraction_pct: Math.min(35, Math.max(5, Math.round((ec / (c.max_ec * 2)) * 35))),
    treatments,
  };
}

export function localPricing(feddansRaw, cropId = 'olive', sharePct = 0.2) {
  const feddans = Math.max(1, Number(feddansRaw) || 26);
  const c = CROPS.find((x) => x.id === cropId) || CROPS[0];
  const cycleMonths = c.cycle_months || 12;
  let tier = 'Starter', min = 15000, max = 35000, lo = 10, hi = 50, custom = false;
  if (feddans > 1000) { tier = 'Mega Enterprise'; min = 500000; max = 1000000; lo = 1000; hi = 5000; custom = true; }
  else if (feddans > 500) { tier = 'Large'; min = 200000; max = 350000; lo = 500; hi = 1000; }
  else if (feddans > 100) { tier = 'Commercial'; min = 100000; max = 150000; lo = 100; hi = 500; }
  else if (feddans > 50) { tier = 'Mid-Size'; min = 50000; max = 75000; lo = 50; hi = 100; }
  const ratio = Math.min(1, Math.max(0, (feddans - lo) / Math.max(1, hi - lo)));
  const annual = Math.round((min + ratio * (max - min)) / 500) * 500;
  const factor = cycleMonths === 12 ? 1 : cycleMonths === 6 ? 0.62 : 0.45;
  const clamped = Math.min(0.25, Math.max(0.15, sharePct));
  return {
    feddans,
    tier,
    custom_quote: custom,
    cycle_months: cycleMonths,
    cycle_label_ar: cycleMonths === 4 ? 'دورة قصيرة (4 شهور)' : cycleMonths === 6 ? 'دورة موسمية (6 شهور)' : 'دورة سنوية (12 شهراً)',
    cycle_label_en: cycleMonths === 4 ? '4-month cycle' : cycleMonths === 6 ? '6-month seasonal cycle' : '12-month annual cycle',
    annual_band_egp: { min, max },
    estimated_annual_egp: annual,
    estimated_cycle_egp: Math.round((annual * factor) / 250) * 250,
    per_feddan_annual_egp: Math.round(annual / feddans),
    partner_reseller_share_pct: Math.round(clamped * 100),
    partner_commission_annual_egp: Math.round(annual * clamped),
  };
}

export function localAiChat(question, farm, labCount = 0, locale = 'ar', documents = [], attachedDocs = []) {
  const ar = locale !== 'en';
  const q = String(question || '').trim();
  const qLow = q.toLowerCase();

  // Prioritize files attached directly to THIS message, then most recently uploaded farm docs
  const activeDocs = (attachedDocs?.length ? attachedDocs : documents || []).filter(Boolean);
  const primaryDoc = activeDocs.find((d) => d.detected_metrics && Object.keys(d.detected_metrics).length > 0) || activeDocs[0] || null;
  const docMetrics = primaryDoc?.detected_metrics || {};

  // Merge REAL numbers from the uploaded file OVER defaults!
  const ec = Number(docMetrics.ec_ds_m ?? farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);
  const ph = Number(docMetrics.ph ?? farm?.well_info?.ph ?? farm?.well_info?.estimated_ph ?? 8.1);
  const sand = docMetrics.sand_pct !== undefined ? Number(docMetrics.sand_pct) : null;
  const clay = docMetrics.clay_pct !== undefined ? Number(docMetrics.clay_pct) : null;
  const lime = docMetrics.lime_pct !== undefined ? Number(docMetrics.lime_pct) : null;
  const tds = docMetrics.tds_ppm !== undefined ? Number(docMetrics.tds_ppm) : Math.round(ec * 640);
  const iron = docMetrics.iron_ppm !== undefined ? Number(docMetrics.iron_ppm) : null;
  const area = Number(docMetrics.area_feddans ?? farm?.area_feddans ?? 26);

  const hasDocMetrics = Object.keys(docMetrics).length > 0;
  const lab = hasDocMetrics || Boolean(farm?.well_info?.lab_tested) || labCount > 0;
  const badge = lab ? 'Lab-Calibrated' : 'Satellite Estimate';
  const badgeAr = lab ? 'معايرة معملية من الملف' : 'تقدير ستالايت';

  // Detect if user asks about a SPECIFIC crop
  const cropMatch = CROPS.find((c) => {
    const tokens = [c.id, c.name_en.toLowerCase(), c.name_ar.toLowerCase(), ...c.name_ar.split(/[\s()/]+/)].filter((x) => x.length >= 3);
    return tokens.some((tok) => qLow.includes(tok));
  });
  const targetCropId = cropMatch?.id || farm?.target_crop || 'olive';
  const ranked = localRankCrops(ec);
  const targetCropObj = CROPS.find((c) => c.id === targetCropId) || CROPS[0];
  const targetRanked = ranked.find((c) => c.id === targetCropId);
  const water = localEvaluateWater({ ec_ds_m: ec, ph, lab_tested: lab }, targetCropId);

  // Build dynamic amendments based strictly on ACTUAL numbers (no hardcoded assumptions!)
  const dynamicAmendments = [];
  if (ph >= 7.8) dynamicAmendments.push(ar ? `كبريت زراعي ميكروني (150 كجم/ف — إجمالي ${Math.round(150 * area).toLocaleString()} كجم) لخفض القلوية \`pH ${ph}\`` : `Elemental sulfur (150 kg/fed) for alkaline \`pH ${ph}\``);
  if (ec > 2.2 || (lime !== null && lime >= 12)) dynamicAmendments.push(ar ? `جبس زراعي نقي (1.2 طن/ف — إجمالي ${(1.2 * area).toFixed(1)} طن) لإزاحة الأملاح/الصوديوم` : `Agricultural gypsum (1.2 ton/fed) for EC ${ec} / lime`);
  if (sand !== null && sand >= 70) dynamicAmendments.push(ar ? `كومبوست متحلل (15 م³/ف — إجمالي ${Math.round(15 * area)} م³) + هيوميك أسيد لتحسين الرمل (\`${sand}%\`)` : `Compost (15 m³/fed) + humic acid for sandy soil (\`${sand}%\`)`);
  if (ph >= 7.6 || (iron !== null && iron < 4.5)) dynamicAmendments.push(ar ? `حديد مخلّب \`Fe-EDDHA 6%\` (2 كجم/ف — إجمالي ${(2 * area).toFixed(1)} كجم)${iron !== null ? ` لعلاج نقص الحديد (\`${iron} ppm\`)` : ''}` : `Chelated \`Fe-EDDHA 6%\` (2 kg/fed)`);
  if (!dynamicAmendments.length) dynamicAmendments.push(ar ? 'تسميد متوازن NPK حسب عمر النبات مع الحفاظ على رطوبة معتدلة وتجنب الإفراط في الأزوت.' : 'Balanced NPK program with steady drip moisture.');

  const sources = [];
  if (activeDocs.length) activeDocs.forEach((d) => sources.push(d.file_name));
  sources.push('docs/agronomy-kb/crops.json', 'docs/agronomy-kb/water_salinity.json');

  // Extract matching quotes from actual uploaded file(s)
  const qWords = qLow.split(/[\s،,.;:!?؟()]+/).filter((w) => w.length >= 2 && !['في', 'من', 'على', 'إلى', 'عن', 'ما', 'هل', 'هذا', 'هذه', 'ده', 'دي', 'اللي', 'و', 'أو'].includes(w));
  const docExcerpts = [];
  for (const doc of activeDocs) {
    if (!doc?.full_text) continue;
    const lines = doc.full_text.split(/\n+/).map((s) => s.trim()).filter((s) => s.length >= 6);
    const scored = lines
      .map((line) => ({
        line,
        score: qWords.reduce((acc, w) => acc + (line.toLowerCase().includes(w) ? 2 : 0), 0) + (/\bEC\b|\bpH\b|TDS|sand|رمل|جير|ملوح|crop|weed|توصي|حديد|iron|olive|peanut/i.test(line) ? 0.5 : 0),
      }))
      .sort((a, b) => b.score - a.score);
    if (scored.length) {
      docExcerpts.push({ file: doc.file_name, lines: scored.slice(0, 3).map((x) => x.line) });
    }
  }

  // Format extracted file metrics cleanly
  const metricSummaryParts = [];
  if (docMetrics.ec_ds_m !== undefined) metricSummaryParts.push(`\`EC ${docMetrics.ec_ds_m} dS/m\``);
  if (docMetrics.ph !== undefined) metricSummaryParts.push(`\`pH ${docMetrics.ph}\``);
  if (docMetrics.tds_ppm !== undefined) metricSummaryParts.push(`\`TDS ${docMetrics.tds_ppm} ppm\``);
  if (docMetrics.sand_pct !== undefined) metricSummaryParts.push(ar ? `رمل \`${docMetrics.sand_pct}%\`` : `Sand \`${docMetrics.sand_pct}%\``);
  if (docMetrics.silt_pct !== undefined) metricSummaryParts.push(ar ? `طمي \`${docMetrics.silt_pct}%\`` : `Silt \`${docMetrics.silt_pct}%\``);
  if (docMetrics.clay_pct !== undefined) metricSummaryParts.push(ar ? `طين \`${docMetrics.clay_pct}%\`` : `Clay \`${docMetrics.clay_pct}%\``);
  if (docMetrics.lime_pct !== undefined) metricSummaryParts.push(ar ? `جير \`${docMetrics.lime_pct}%\`` : `Lime \`${docMetrics.lime_pct}%\``);
  if (docMetrics.organic_matter_pct !== undefined) metricSummaryParts.push(ar ? `مادة عضوية \`${docMetrics.organic_matter_pct}%\`` : `OM \`${docMetrics.organic_matter_pct}%\``);
  if (docMetrics.iron_ppm !== undefined) metricSummaryParts.push(`\`Fe ${docMetrics.iron_ppm} ppm\``);
  if (docMetrics.nitrogen_ppm !== undefined) metricSummaryParts.push(`\`N ${docMetrics.nitrogen_ppm} ppm\``);
  if (docMetrics.phosphorus_ppm !== undefined) metricSummaryParts.push(`\`P ${docMetrics.phosphorus_ppm} ppm\``);
  if (docMetrics.potassium_ppm !== undefined) metricSummaryParts.push(`\`K ${docMetrics.potassium_ppm} ppm\``);
  if (docMetrics.area_feddans !== undefined) metricSummaryParts.push(ar ? `المساحة: ${docMetrics.area_feddans} فدان` : `Area: ${docMetrics.area_feddans} feddans`);

  const top3 = ranked.slice(0, 3);
  const verdictIcon = water.compatibility_score >= 70 ? '✅' : water.compatibility_score >= 45 ? '⚠️' : '❌';

  if (!ar) {
    const header = primaryDoc
      ? `📄 **Analysis Grounded in ${primaryDoc.file_name}** (${area} feddans)`
      : `📊 **Grounded Analysis — ${farm?.name || 'Active Parcel'}** (${area} feddans)`;
    const mBlock = metricSummaryParts.length ? `\n• **Extracted Values:** ${metricSummaryParts.join(' · ')}` : '';
    const cropLine = cropMatch
      ? `\n• **${targetCropObj.name_en} Verdict:** ${verdictIcon} ${water.compatibility_score}% compatible at EC ${ec} dS/m (max ${targetCropObj.max_ec}) — Suitability ${targetRanked?.score ?? '-'}%`
      : `\n• **Top Ranked Crops (at EC ${ec} dS/m):** ${top3.map((c) => `${c.name_en} (${c.score}%)`).join(', ')}`;
    const excerptBlock = docExcerpts.length
      ? `\n\n📝 **Matched Content from File:**\n${docExcerpts.map((e) => `• [${e.file}]: ${e.lines.join(' | ').slice(0, 260)}`).join('\n')}`
      : '';
    return {
      answer: `${header}${mBlock}${cropLine}\n• **Groundwater Check:** \`EC ${ec} dS/m\` (\`~${tds} ppm\`), \`pH ${ph}\`, Leaching Fraction \`${water.leaching_fraction_pct}%\`.\n• **Recommended Actions:**\n${dynamicAmendments.map((a) => `  - ${a}`).join('\n')}${excerptBlock}`,
      mode: 'rule_fallback',
      confidence_badge: badge,
      confidence_badge_ar: badgeAr,
      sources: [...new Set(sources)],
    };
  }

  const header = primaryDoc
    ? `📄 **تحليل مبني مباشرةً على بيانات ملف ${primaryDoc.file_name}** (${area} فدان)`
    : `📊 **تحليل مبني على بيانات ${farm?.name_ar || SINAI_FARM.name_ar}** (${area} فدان)`;

  const mBlock = metricSummaryParts.length
    ? `\n\n🔬 **القيم الفعلية المستخرجة من الملف:**\n• ${metricSummaryParts.join(' · ')}`
    : primaryDoc?.warning === 'scanned_pdf'
    ? '\n\n⚠️ **ملاحظة:** الملف PDF ممسوح ضوئياً (صور بلا نص قابل للنسخ)، لذلك لم تُستخرج أرقام مباشرة — أدخل القيم يدوياً أو ارفع نسخة نصية.'
    : '';

  const cropLine = cropMatch
    ? `\n\n🎯 **تقييم محصول «${targetCropObj.name_ar}» حسب بياناتك:**\n• ${verdictIcon} التوافق المائي: \`${water.compatibility_score}%\` (${water.compatibility_ar})\n• الحد الأقصى للمحصول: \`${targetCropObj.max_ec} dS/m\` مقارنةً بالملوحة لديك \`${ec} dS/m\`\n• درجة الملاءمة الإجمالية: \`${targetRanked?.score ?? '-'}%\` (${targetRanked?.class_ar ?? ''})`
    : `\n\n🌱 **أنسب 3 محاصيل حسب بيانات ${primaryDoc ? 'الملف' : 'المزرعة'} (\`EC ${ec} dS/m\`):**\n• ${top3.map((c) => `**${c.name_ar}** (\`${c.score}%\`)`).join(' · ')}`;

  const waterLine = `\n\n💧 **تشخيص المياه والتربة:**\n• الملوحة: \`${ec} dS/m\` (\`~${tds} ppm TDS\`) · الحموضة: \`pH ${ph}\`${sand !== null ? ` · رمل: \`${sand}%\`` : ''}${clay !== null ? ` · طين: \`${clay}%\`` : ''}${lime !== null ? ` · جير: \`${lime}%\`` : ''}\n• معامل الغسيل المطلوب فوق الري: \`${water.leaching_fraction_pct}%\` (تقسيم الري لنبضات قصيرة فجراً ومساءً)`;

  const actionBlock = `\n\n🛠️ **خطة العمل والتوصيات المخصّصة لبياناتك:**\n${dynamicAmendments.map((a) => `• ${a}`).join('\n')}`;

  const excerptBlock = docExcerpts.length
    ? `\n\n📌 **مقتطفات مباشرة من محتوى الملف مرتبطة برسالتك:**\n${docExcerpts.map((e) => `• **${e.file}**: ${e.lines.join(' | ').slice(0, 260)}`).join('\n')}`
    : '';

  const weedMentioned = primaryDoc?.weeds_mentioned || [];
  const weedLine = weedMentioned.length
    ? `\n\n🌿 **الحشائش المرصودة في الملف:** ${weedMentioned.join('، ')} — ابدأ بالعزيق الميكانيكي والرش الموضعي المحمي حول الأشجار.`
    : '';

  return {
    answer: `${header}${mBlock}${cropLine}${waterLine}${actionBlock}${weedLine}${excerptBlock}`,
    mode: 'rule_fallback',
    confidence_badge: badge,
    confidence_badge_ar: badgeAr,
    sources: [...new Set(sources)],
  };
}
