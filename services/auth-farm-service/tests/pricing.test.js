import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSeasonalPricing, detectCropCycleMonths } from '../src/pricing.js';

test('detectCropCycleMonths handles 4m, 6m, and annual crops', () => {
  assert.equal(detectCropCycleMonths('potato'), 4);
  assert.equal(detectCropCycleMonths('wheat'), 6);
  assert.equal(detectCropCycleMonths('olive'), 12);
});

test('calculateSeasonalPricing returns exact EGP tiers', () => {
  assert.equal(calculateSeasonalPricing(26, 'olive').tier, 'Starter');
  assert.equal(calculateSeasonalPricing(75, 'wheat').tier, 'Mid-Size');
  assert.equal(calculateSeasonalPricing(250, 'citrus').tier, 'Commercial');
  assert.equal(calculateSeasonalPricing(800, 'date_palm').tier, 'Large');
  assert.equal(calculateSeasonalPricing(1500, 'olive').tier, 'Mega Enterprise');
  assert.equal(calculateSeasonalPricing(1500, 'olive').custom_quote, true);
});
