import {
  PORTFOLIO_FARMS,
  PRODUCTS,
  SINAI_FARM,
  SINAI_ZONES,
  SUPPLIERS,
  WEEDS,
  buildLocalTelemetry,
  localAiChat,
  localEvaluateWater,
  localPricing,
  localRankCrops,
  localTargetCrop,
} from './localEngine';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const FORCE_STATIC = import.meta.env.VITE_STATIC_DEMO === 'true';

let backendOnline = false;

async function req(path, options = {}) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } catch (err) {
    clearTimeout(t);
    throw err;
  }
}

export async function probeBackend() {
  if (FORCE_STATIC) {
    backendOnline = false;
    return { online: false, status: 'static_demo' };
  }
  try {
    const health = await req('/health');
    backendOnline = true;
    return { online: true, ...health };
  } catch {
    backendOnline = false;
    return { online: false, status: 'demo_fallback' };
  }
}

export function isBackendOnline() {
  return backendOnline;
}

export async function fetchSinaiDemo() {
  if (backendOnline) {
    try {
      return await req('/farms/demo/sinai-26');
    } catch {}
  }
  return {
    farm: SINAI_FARM,
    zones: SINAI_ZONES,
    visits: [
      {
        id: 'v1',
        agronomist_name: 'م. محمود الشافعي',
        client_name: 'أحمد سالم',
        visit_date: '2026-12-10T09:30:00Z',
        purpose: 'معاينة تفاوت نمو الزيتون وفشل السوداني',
        notes: 'رصد حلفا وعاقول في القطاع ج وتربة خشنة عالية الملوحة في ب، والبئر لم يُحلل بعد.',
        recommendations: 'سحب عينة مياه + كبريت وجبس + مكافحة موضعية للحلفا.',
        ndvi_snapshot: 0.24,
        ndmi_snapshot: -0.09,
        status: 'done',
      },
    ],
    lab_reports: [
      {
        id: 'l1',
        report_type: 'soil',
        file_name: 'sinai_zone_b_soil_2026.csv',
        lab_name: 'معمل SWERI (مرجعي)',
        sample_date: '2026-12-12',
        parsed_metrics: { zone: 'B', ph: 8.2, ec_ds_m: 3.8, sand_pct: 87, lime_pct: 11 },
      },
    ],
  };
}

export async function fetchTelemetry(farm) {
  if (backendOnline) {
    try {
      return await req('/geo/analyze', {
        method: 'POST',
        body: JSON.stringify({ lat: farm.center_lat, lng: farm.center_lng, slug: farm.slug, geometry_geojson: farm.geometry_geojson }),
      });
    } catch {}
  }
  return buildLocalTelemetry(farm);
}

export async function rankCrops(waterEc) {
  if (backendOnline) {
    try {
      const r = await req('/agronomy/crops/rank', { method: 'POST', body: JSON.stringify({ water_ec: waterEc }) });
      return r.crops;
    } catch {}
  }
  return localRankCrops(waterEc);
}

export async function getTargetCropPlan(cropId, areaFeddans, waterEc) {
  if (backendOnline) {
    try {
      return await req('/agronomy/target-crop', {
        method: 'POST',
        body: JSON.stringify({ crop_id: cropId, area_feddans: areaFeddans, water_ec: waterEc }),
      });
    } catch {}
  }
  return localTargetCrop(cropId, areaFeddans, waterEc);
}

export async function evaluateGroundwater(well, cropId) {
  if (backendOnline) {
    try {
      return await req('/agronomy/water/evaluate', { method: 'POST', body: JSON.stringify({ well, crop_id: cropId }) });
    } catch {}
  }
  return localEvaluateWater(well, cropId);
}

export async function getWeedsGuide(cropId) {
  if (backendOnline) {
    try {
      const r = await req('/agronomy/weeds/guide', { method: 'POST', body: JSON.stringify({ crop_id: cropId }) });
      return r.weeds;
    } catch {}
  }
  return WEEDS;
}

export async function askAiAdvisor(question, farm, telemetry, labReports, locale, documents = [], attachedDocs = []) {
  if (backendOnline) {
    try {
      return await req('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ question, locale, context: { farm, telemetry, lab_reports: labReports, documents, attached_documents: attachedDocs } }),
      });
    } catch {}
  }
  return localAiChat(question, farm, labReports?.length || 0, locale, documents, attachedDocs);
}

export async function fetchMarketplace() {
  if (backendOnline) {
    try {
      const [s, c, o, l] = await Promise.all([
        req('/marketplace/suppliers'),
        req('/marketplace/catalog'),
        req('/marketplace/orders'),
        req('/marketplace/commissions'),
      ]);
      return { suppliers: s.suppliers, products: c.products, orders: o.orders, ledger: l.ledger, summary: l.summary };
    } catch {}
  }
  return {
    suppliers: SUPPLIERS,
    products: PRODUCTS,
    orders: [
      {
        id: 'ord-1',
        order_code: 'MADR-2026-1001',
        supplier_name_ar: 'سيناء جرين لمستلزمات الاستصلاح',
        subtotal_egp: 20520,
        market_total_egp: 24900,
        savings_egp: 4380,
        commission_rate: 0.065,
        commission_egp: 1333.8,
        status: 'confirmed',
        delivery_address: 'طريق الإسماعيلية - سيناء، الكيلو 42',
      },
    ],
    ledger: SUPPLIERS.map((s, i) => ({
      supplier_name_ar: s.name_ar,
      commission_rate: s.commission_rate,
      orders_count: i === 1 ? 1 : 0,
      gross_egp: i === 1 ? 20520 : 0,
      farmer_savings_egp: i === 1 ? 4380 : 0,
      commission_egp: i === 1 ? 1333.8 : 0,
    })),
    summary: { total_commission_egp: 1333.8, total_farmer_savings_egp: 4380 },
  };
}

export async function fetchPartnerPortfolio() {
  if (backendOnline) {
    try {
      return await req('/partners/portfolio');
    } catch {}
  }
  const gross = PORTFOLIO_FARMS.reduce((s, r) => s + r.annual_price_egp, 0);
  const comm = PORTFOLIO_FARMS.reduce((s, r) => s + r.commission_egp, 0);
  return {
    portfolio: PORTFOLIO_FARMS,
    summary: {
      managed_farms: PORTFOLIO_FARMS.length,
      total_feddans: PORTFOLIO_FARMS.reduce((s, r) => s + r.area_feddans, 0),
      gross_subscription_egp: gross,
      partner_commission_egp: comm,
      avg_share_pct: Math.round((comm / gross) * 100),
    },
  };
}

export async function calculatePricing(feddans, cropId, sharePct) {
  if (backendOnline) {
    try {
      return await req('/pricing/calculate', {
        method: 'POST',
        body: JSON.stringify({ feddans, crop_id: cropId, reseller_share_pct: sharePct }),
      });
    } catch {}
  }
  return localPricing(feddans, cropId, sharePct);
}
