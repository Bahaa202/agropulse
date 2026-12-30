-- GeoAgri Pro (Madar) — Idempotent Seed Data
-- Includes Sinai 26-Feddan Reclamation Farm (field validation Dec 2026),
-- 4 role demo accounts (demo login uses /auth/demo-login), B2B2C portfolio,
-- Egyptian suppliers & discounted products, visits, and lab reports.

-- Deterministic scrypt hash for demo accounts (password: "madar2026")
-- Note: auth-farm-service demo-login endpoint also issues tokens cleanly without exposing passwords.
INSERT INTO users (id, email, name, password_hash, role, org_name, locale) VALUES
  ('11111111-1111-4111-8111-111111111101', 'farmer@madar.eg', 'أحمد سالم — مستثمر سيناء', 'demo:salt:placeholder', 'farmer', 'مزرعة واحة سيناء 26 فدان', 'ar'),
  ('11111111-1111-4111-8111-111111111102', 'partner@madar.eg', 'د. طارق المنصوري — استشاري زراعي', 'demo:salt:placeholder', 'partner', 'مكتب النيل للاستشارات وإدارة المزارع', 'ar'),
  ('11111111-1111-4111-8111-111111111103', 'supplier@madar.eg', 'م. كريم فتحي — شريك التوريد', 'demo:salt:placeholder', 'supplier', 'شركة الدلتا للمخصبات والمعالجات', 'ar'),
  ('11111111-1111-4111-8111-111111111104', 'admin@madar.eg', 'مدير منصة مدار', 'demo:salt:placeholder', 'admin', 'GeoAgri Pro (Madar)', 'ar')
ON CONFLICT (email) DO NOTHING;

-- Exact 26.00 feddan (109,230 m²) parcel in Sinai desert reclamation corridor (~30.8015 N, 32.5117 E)
INSERT INTO farms (
  id, slug, owner_id, partner_id, name, name_ar, region, status, area_feddans,
  geometry_geojson, center_lat, center_lng, planting_date, crop_history,
  target_crop, irrigation_system, well_info, latest_telemetry, is_demo
) VALUES (
  '22222222-2222-4222-8222-222222222201',
  'sinai-26-feddan',
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-111111111102',
  'Sinai 26-Feddan Reclamation Farm',
  'مزرعة سيناء التجريبية — 26 فدان استصلاح',
  'North / Central Sinai',
  'virgin_reclamation',
  26.00,
  '{
    "type": "Polygon",
    "coordinates": [[
      [32.510000, 30.800000],
      [32.513462, 30.800000],
      [32.513462, 30.802977],
      [32.510000, 30.802977],
      [32.510000, 30.800000]
    ]]
  }'::jsonb,
  30.801488,
  32.511731,
  '2026-03-15',
  '[{"year": 2025, "crop": "peanut", "outcome_ar": "فشل جزئي في القطاع الشمالي الشرقي بسبب ملوحة المياه وارتفاع القلوية"}, {"year": 2026, "crop": "olive", "outcome_ar": "بقاء متقطع للزيتون (62%) مع تفاوت شديد في قوام التربة وانتشار الحلفا والعاقول"}]'::jsonb,
  'olive',
  'drip',
  '{"has_well": true, "depth_m": 115, "lab_tested": false, "estimated_ec_ds_m": 3.4, "estimated_ph": 8.1, "status_ar": "بئر جوفي غير محلل معملياً — يُوصى بسحب عينة فورية", "status_en": "Unanalyzed groundwater well — urgent lab sample recommended"}'::jsonb,
  '{
    "telemetry_mode": "demo_cached",
    "scene_date": "2026-12-22",
    "ndvi_mean": 0.24,
    "ndmi_mean": -0.09,
    "evi_mean": 0.19,
    "savi_mean": 0.22,
    "moisture_0_7_pct": 14.2,
    "moisture_7_28_pct": 19.6
  }'::jsonb,
  TRUE
) ON CONFLICT (slug) DO NOTHING;

-- Secondary portfolio farms for B2B2C partner view
INSERT INTO farms (
  id, slug, owner_id, partner_id, name, name_ar, region, status, area_feddans,
  geometry_geojson, center_lat, center_lng, planting_date, crop_history,
  target_crop, irrigation_system, well_info, is_demo
) VALUES
  (
    '22222222-2222-4222-8222-222222222202', 'nubariya-48-feddan',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111102',
    'Nubariya Citrus Block', 'مزرعة النوبارية — موالح 48 فدان', 'West Delta / Nubariya',
    'active_farm', 48.00,
    '{"type":"Polygon","coordinates":[[[30.1200,30.6500],[30.1246,30.6500],[30.1246,30.6540],[30.1200,30.6540],[30.1200,30.6500]]]}'::jsonb,
    30.6520, 30.1223, '2024-02-10', '[{"year":2025,"crop":"citrus"}]'::jsonb, 'citrus', 'drip',
    '{"has_well":true,"lab_tested":true,"ec_ds_m":1.3,"ph":7.4,"tds_ppm":832}'::jsonb, FALSE
  ),
  (
    '22222222-2222-4222-8222-222222222203', 'wadi-natrun-120-feddan',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111102',
    'Wadi El Natrun Dates & Olive', 'مزرعة وادي النطرون — نخيل وزيتون 120 فدان', 'Wadi El Natrun',
    'active_farm', 120.00,
    '{"type":"Polygon","coordinates":[[[30.3400,30.3800],[30.3472,30.3800],[30.3472,30.3863],[30.3400,30.3863],[30.3400,30.3800]]]}'::jsonb,
    30.3831, 30.3436, '2023-03-01', '[{"year":2025,"crop":"date_palm"}]'::jsonb, 'date_palm', 'drip',
    '{"has_well":true,"lab_tested":true,"ec_ds_m":2.9,"ph":7.9,"tds_ppm":1856}'::jsonb, FALSE
  )
ON CONFLICT (slug) DO NOTHING;

-- 4 Heterogeneous Management Zones inside Sinai 26-Feddan parcel
INSERT INTO farm_zones (
  farm_id, code, label, label_ar, zone_type, area_feddans, color_hex,
  geometry_geojson, soil_profile, health_metrics, issues_ar, issues_en
) VALUES
  (
    '22222222-2222-4222-8222-222222222201', 'A',
    'Zone A — Patchy Olive Survival', 'القطاع أ — زيتون بنمو متقطع',
    'patchy_olive', 7.50, '#22c55e',
    '{"type":"Polygon","coordinates":[[[32.510000,30.801488],[32.511997,30.801488],[32.511997,30.802977],[32.510000,30.802977],[32.510000,30.801488]]]}'::jsonb,
    '{"sand_pct":68,"silt_pct":18,"clay_pct":14,"texture_ar":"رملي طميي","texture_en":"Sandy Loam","ph":7.9,"ec_ds_m":2.1,"soc_g_kg":4.2,"nitrogen_g_kg":0.42,"cec_cmol_kg":8.5,"lime_pct":9}'::jsonb,
    '{"ndvi":0.36,"ndmi":0.01,"evi":0.28,"survival_pct":74,"moisture_pct":18.5}'::jsonb,
    '["بقاء جيد للزيتون (74%) لكن بقع رملية تسبب تفاوت النمو","انخفاض المادة العضوية يتطلب كومبوست وهيوميك"]'::jsonb,
    '["Moderate olive survival (74%) with patchy sandy pockets","Low organic carbon requires compost and humic acid"]'::jsonb
  ),
  (
    '22222222-2222-4222-8222-222222222201', 'B',
    'Zone B — Failed Peanut Zone', 'القطاع ب — منطقة فشل الفول السوداني',
    'failed_peanut', 5.50, '#ef4444',
    '{"type":"Polygon","coordinates":[[[32.511997,30.801488],[32.513462,30.801488],[32.513462,30.802977],[32.511997,30.802977],[32.511997,30.801488]]]}'::jsonb,
    '{"sand_pct":87,"silt_pct":8,"clay_pct":5,"texture_ar":"رملي خشن سريع الصرف","texture_en":"Coarse Sand","ph":8.2,"ec_ds_m":3.8,"soc_g_kg":2.1,"nitrogen_g_kg":0.24,"cec_cmol_kg":4.1,"lime_pct":11}'::jsonb,
    '{"ndvi":0.14,"ndmi":-0.18,"evi":0.10,"survival_pct":31,"moisture_pct":9.4}'::jsonb,
    '["فشل محصول الفول السوداني بسبب ملوحة المياه (فوق 2.2) وقلوية التربة","نقص حاد في الكالسيوم والحديد والاحتفاظ بالماء"]'::jsonb,
    '["Peanut crop failure linked to salinity above 2.2 dS/m and alkaline pH","Severe calcium, iron, and water-holding deficit"]'::jsonb
  ),
  (
    '22222222-2222-4222-8222-222222222201', 'C',
    'Zone C — Invasive Desert Weeds', 'القطاع ج — بؤرة حشائش صحراوية غازية',
    'invasive_weeds', 6.50, '#f97316',
    '{"type":"Polygon","coordinates":[[[32.510000,30.800000],[32.511731,30.800000],[32.511731,30.801488],[32.510000,30.801488],[32.510000,30.800000]]]}'::jsonb,
    '{"sand_pct":61,"silt_pct":23,"clay_pct":16,"texture_ar":"طميي رملي منخفض","texture_en":"Loamy Sand (Low)","ph":8.0,"ec_ds_m":2.9,"soc_g_kg":5.1,"nitrogen_g_kg":0.38,"cec_cmol_kg":9.4,"lime_pct":13}'::jsonb,
    '{"ndvi":0.29,"ndmi":-0.04,"evi":0.22,"survival_pct":55,"moisture_pct":16.1}'::jsonb,
    '["انتشار كثيف للحلفا والعاقول والسعد ينافس الشتلات على الماء","تجمع رطوبة موضعي يشير لاحتمال تسريب شبكة أو ميل طبوغرافي"]'::jsonb,
    '["Heavy halfa grass, camelthorn, and nutsedge competing with saplings","Localized seepage pocket indicates possible drip line leak or depression"]'::jsonb
  ),
  (
    '22222222-2222-4222-8222-222222222201', 'D',
    'Zone D — Calcareous Alkaline Ridge', 'القطاع د — مرتفع جيري عالي القلوية',
    'calcareous_ridge', 6.50, '#eab308',
    '{"type":"Polygon","coordinates":[[[32.511731,30.800000],[32.513462,30.800000],[32.513462,30.801488],[32.511731,30.801488],[32.511731,30.800000]]]}'::jsonb,
    '{"sand_pct":72,"silt_pct":15,"clay_pct":13,"texture_ar":"رملي جيري (كربونات كالسيوم عالية)","texture_en":"Calcareous Sandy","ph":8.5,"ec_ds_m":3.4,"soc_g_kg":2.6,"nitrogen_g_kg":0.29,"cec_cmol_kg":6.2,"lime_pct":24}'::jsonb,
    '{"ndvi":0.17,"ndmi":-0.14,"evi":0.13,"survival_pct":46,"moisture_pct":11.8}'::jsonb,
    '["نسبة جير نشط مرتفعة (24%) تثبّت الفوسفور والحديد وتسبب الاصفرار","يُنصح بكبريت زراعي + حديد مخلّب Fe-EDDHA أو زراعة جوجوبا/نخيل"]'::jsonb,
    '["High active lime (24%) locks phosphorus and iron causing chlorosis","Needs elemental sulfur + Fe-EDDHA or shifting to jojoba/date palm"]'::jsonb
  )
ON CONFLICT (farm_id, code) DO NOTHING;

-- Partner portfolio subscriptions (15–25% reseller rev-share)
INSERT INTO partner_subscriptions (partner_id, farm_id, tier, cycle_months, annual_price_egp, reseller_share_pct, commission_egp, status) VALUES
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222201', 'Starter', 12, 23000, 0.20, 4600, 'active'),
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222202', 'Starter', 12, 34000, 0.20, 6800, 'active'),
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', 'Commercial', 12, 108000, 0.22, 23760, 'active')
ON CONFLICT (partner_id, farm_id) DO NOTHING;

-- Field visit logs
INSERT INTO field_visits (farm_id, agronomist_name, client_name, visit_date, purpose, notes, recommendations, ndvi_snapshot, ndmi_snapshot, status)
SELECT '22222222-2222-4222-8222-222222222201', 'م. محمود الشافعي', 'أحمد سالم', '2026-12-10T09:30:00Z',
       'معاينة ميدانية لتفاوت نمو الزيتون وفشل السوداني',
       'تم رصد بقع حلفا وعاقول كثيفة في القطاع ج، وتربة خشنة عالية الملوحة في القطاع ب، ولم يتم تحليل البئر بعد.',
       'سحب عينة مياه من البئر فوراً + برنامج كبريت وجبس في القطاعين ب ود + مكافحة موضعية للحلفا قبل الشتاء.',
       0.240, -0.090, 'done'
WHERE NOT EXISTS (SELECT 1 FROM field_visits WHERE farm_id = '22222222-2222-4222-8222-222222222201');

INSERT INTO lab_reports (farm_id, report_type, file_name, lab_name, sample_date, parsed_metrics, notes)
SELECT '22222222-2222-4222-8222-222222222201', 'soil', 'sinai_zone_b_soil_2026.csv', 'معمل بحوث الأراضي والمياه (SWERI) - تقدير أولي', '2026-12-12',
       '{"zone":"B","ph":8.2,"ec_ds_m":3.8,"sand_pct":87,"clay_pct":5,"silt_pct":8,"lime_pct":11,"nitrogen_ppm":18,"phosphorus_ppm":6,"potassium_ppm":95,"iron_ppm":2.1,"organic_matter_pct":0.36}'::jsonb,
       'قراءة معملية مرجعية للقطاع ب (نقص حاد في الحديد والفوسفور والمادة العضوية)'
WHERE NOT EXISTS (SELECT 1 FROM lab_reports WHERE farm_id = '22222222-2222-4222-8222-222222222201');

-- Partnered Egyptian Suppliers & Products (3%–8% commission)
INSERT INTO suppliers (id, slug, name, name_ar, region, verified, commission_rate, contact_json) VALUES
  ('33333333-3333-4333-8333-333333333301', 'delta-fert', 'Delta Specialty Fertilizers', 'شركة الدلتا للمخصبات والمعالجات', '10th of Ramadan / Ismailia', TRUE, 0.055, '{"phone":"+20 100 555 0101","delivery_days":"2-3"}'),
  ('33333333-3333-4333-8333-333333333302', 'sinai-green-inputs', 'Sinai Green Reclamation Supply', 'سيناء جرين لمستلزمات الاستصلاح', 'Ismailia / El Arish', TRUE, 0.065, '{"phone":"+20 100 555 0202","delivery_days":"1-2"}'),
  ('33333333-3333-4333-8333-333333333303', 'nile-chelate', 'Nile Bio & Chelate Labs', 'معامل النيل للعناصر المخلّبة والهيوميك', 'Sadat City / Nubariya', TRUE, 0.075, '{"phone":"+20 100 555 0303","delivery_days":"2-4"}')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (supplier_id, sku, category, name, name_ar, active_ingredient, unit, market_price_egp, partner_price_egp, stock_qty, tags) VALUES
  ('33333333-3333-4333-8333-333333333302', 'SG-GYP-1T', 'amendment', 'Agricultural Gypsum (High Purity)', 'جبس زراعي نقي (طن)', 'CaSO4·2H2O 90%', 'ton', 1650, 1380, 450, '["salinity","calcium","sar","peanut","olive","zone_b","zone_d"]'),
  ('33333333-3333-4333-8333-333333333302', 'SG-SUL-50', 'amendment', 'Micronized Elemental Sulfur 98% (50 kg)', 'كبريت زراعي ميكروني 98% (شيكارة 50 كجم)', 'S 98%', 'bag (50kg)', 1250, 1020, 300, '["ph_high","calcareous","sulfur","olive","zone_d"]'),
  ('33333333-3333-4333-8333-333333333302', 'SG-CMP-M3', 'organic', 'Heat-Treated Plant Compost (m³)', 'كومبوست نباتي معامل حرارياً (م³)', 'Organic Matter 35%', 'm3', 620, 510, 800, '["sand","organic_matter","cec","zone_a","zone_b"]'),
  ('33333333-3333-4333-8333-333333333301', 'DF-AMS-50', 'fertilizer', 'Ammonium Sulfate 20.6% (50 kg)', 'سلفات النشادر 20.6% حامضي (50 كجم)', 'N 20.6% + S 24%', 'bag (50kg)', 1150, 990, 600, '["nitrogen","ph_high","alkaline"]'),
  ('33333333-3333-4333-8333-333333333301', 'DF-SOP-25', 'fertilizer', 'Potassium Sulfate SOP 50% (25 kg)', 'سلفات بوتاسيوم ذوّاب 50% خالي من الكلوريد (25 كجم)', 'K2O 50% + S 18%', 'bag (25kg)', 1480, 1290, 420, '["potassium","chloride_free","salinity","olive","date_palm"]'),
  ('33333333-3333-4333-8333-333333333301', 'DF-PHA-25', 'water_treatment', 'Phosphoric Acid 85% (25 L)', 'حمض الفوسفوريك 85% — معالجة مياه وتسميد (25 لتر)', 'H3PO4 85% (52% P2O5)', 'jerrycan (25L)', 2100, 1780, 260, '["water_ph","bicarbonate","phosphorus","drip_cleaning"]'),
  ('33333333-3333-4333-8333-333333333303', 'NC-HUM-5', 'biostimulant', 'Soluble Humic + Fulvic Acid 85% (5 kg)', 'هيوميك + فولفيك أسيد ذوّاب 85% (5 كجم)', 'Humic 70% + Fulvic 15%', 'pack (5kg)', 1350, 1120, 350, '["salinity","sand","roots","humic"]'),
  ('33333333-3333-4333-8333-333333333303', 'NC-FE-1', 'micronutrient', 'Chelated Iron Fe-EDDHA 6% (1 kg)', 'حديد مخلّب Fe-EDDHA 6% للأراضي الجيرية (1 كجم)', 'Fe-EDDHA 6% (4.8% ortho)', 'pack (1kg)', 890, 740, 500, '["iron","chlorosis","calcareous","ph_high","olive","citrus"]'),
  ('33333333-3333-4333-8333-333333333303', 'NC-ZN-1', 'micronutrient', 'Chelated Zinc EDTA 14% (1 kg)', 'زنك مخلّب EDTA 14% (1 كجم)', 'Zn-EDTA 14%', 'pack (1kg)', 460, 390, 480, '["zinc","maize","olive","calcareous"]'),
  ('33333333-3333-4333-8333-333333333302', 'SG-WEED-1L', 'weed_control', 'Selective Graminicide (Clethodim class, 1 L)', 'مبيد اختياري للحشائش الرفيعة حول الأشجار (1 لتر)', 'Clethodim 12.5% EC', 'bottle (1L)', 780, 650, 190, '["weed_control","halfa_grass","bermuda_grass","zone_c"]')
ON CONFLICT (sku) DO NOTHING;

-- Sample marketplace order for commission dashboard
INSERT INTO marketplace_orders (
  order_code, farm_id, user_id, supplier_id, items_json,
  subtotal_egp, market_total_egp, savings_egp, commission_rate, commission_egp,
  delivery_address, status
) VALUES (
  'MADR-2026-1001',
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111101',
  '33333333-3333-4333-8333-333333333302',
  '[{"sku":"SG-GYP-1T","name_ar":"جبس زراعي نقي (طن)","qty":6,"unit_price":1380,"line_total":8280},{"sku":"SG-SUL-50","name_ar":"كبريت زراعي ميكروني 98%","qty":12,"unit_price":1020,"line_total":12240}]'::jsonb,
  20520, 24900, 4380, 0.065, 1333.80,
  'طريق الإسماعيلية - سيناء، الكيلو 42، مزرعة 26 فدان',
  'confirmed'
) ON CONFLICT (order_code) DO NOTHING;
