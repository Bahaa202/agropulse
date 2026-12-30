const CROP_CYCLES = {
  potato: 4,
  tomato: 4,
  maize: 4,
  sesame: 4,
  wheat: 6,
  barley: 6,
  peanut: 6,
  berseem: 6,
  sugar_beet: 6,
  onion: 6,
  olive: 12,
  date_palm: 12,
  alfalfa: 12,
  citrus: 12,
  grapes: 12,
  pomegranate: 12,
  jojoba: 12,
  fig: 12,
};

export function detectCropCycleMonths(cropId) {
  const key = String(cropId || 'olive').toLowerCase().trim();
  return CROP_CYCLES[key] || 12;
}

export function calculateSeasonalPricing(feddansRaw, cropId = 'olive', resellerSharePct = 0.20) {
  const feddans = Math.max(1, Number(feddansRaw) || 26);
  const cycleMonths = detectCropCycleMonths(cropId);
  const cycleLabelAr = cycleMonths === 4 ? 'دورة قصيرة (4 شهور)' : cycleMonths === 6 ? 'دورة موسمية (6 شهور)' : 'دورة سنوية (12 شهراً)';
  const cycleLabelEn = cycleMonths === 4 ? '4-month cycle' : cycleMonths === 6 ? '6-month seasonal cycle' : '12-month annual cycle';

  let tier;
  let minEgp;
  let maxEgp;
  let custom = false;
  let rangeLow;
  let rangeHigh;

  if (feddans <= 50) {
    tier = 'Starter';
    minEgp = 15000;
    maxEgp = 35000;
    rangeLow = 10;
    rangeHigh = 50;
  } else if (feddans <= 100) {
    tier = 'Mid-Size';
    minEgp = 50000;
    maxEgp = 75000;
    rangeLow = 50;
    rangeHigh = 100;
  } else if (feddans <= 500) {
    tier = 'Commercial';
    minEgp = 100000;
    maxEgp = 150000;
    rangeLow = 100;
    rangeHigh = 500;
  } else if (feddans <= 1000) {
    tier = 'Large';
    minEgp = 200000;
    maxEgp = 350000;
    rangeLow = 500;
    rangeHigh = 1000;
  } else {
    tier = 'Mega Enterprise';
    minEgp = 500000;
    maxEgp = 1000000;
    rangeLow = 1000;
    rangeHigh = 5000;
    custom = true;
  }

  const ratio = Math.min(1, Math.max(0, (feddans - rangeLow) / Math.max(1, rangeHigh - rangeLow)));
  const annualEgp = Math.round((minEgp + ratio * (maxEgp - minEgp)) / 500) * 500;
  const seasonalFactor = cycleMonths === 12 ? 1 : cycleMonths === 6 ? 0.62 : 0.45;
  const cyclePriceEgp = Math.round((annualEgp * seasonalFactor) / 250) * 250;
  const clampedShare = Math.min(0.25, Math.max(0.15, Number(resellerSharePct) || 0.2));

  return {
    feddans,
    crop_id: cropId,
    tier,
    custom_quote: custom,
    cycle_months: cycleMonths,
    cycle_label_ar: cycleLabelAr,
    cycle_label_en: cycleLabelEn,
    annual_band_egp: { min: minEgp, max: maxEgp },
    estimated_annual_egp: annualEgp,
    estimated_cycle_egp: cyclePriceEgp,
    per_feddan_annual_egp: Math.round(annualEgp / feddans),
    partner_reseller_share_pct: Math.round(clampedShare * 100),
    partner_commission_annual_egp: Math.round(annualEgp * clampedShare),
    currency: 'EGP',
  };
}
