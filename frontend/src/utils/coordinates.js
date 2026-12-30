// Smart coordinate parser & feddan area estimator for Madar (مدار)
// Supports: "lat, lng", "lat lng", Google Maps links, and multi-vertex polygon lines.

const FEDDAN_M2 = 4200.83;

export function parseCoordinatesInput(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;

  // Google Maps @lat,lng or ?q=lat,lng
  const gmapsMatch = text.match(/[@?](?:q=)?(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/);
  if (gmapsMatch && text.includes('http')) {
    const lat = Number(gmapsMatch[1]);
    const lng = Number(gmapsMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return buildParcelFromPoint(lat, lng, 20);
    }
  }

  // Multi-line polygon coordinates
  const pairs = [];
  const regex = /(-?\d{1,2}\.\d+)[,\s;]+(-?\d{1,3}\.\d+)/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    let a = Number(m[1]);
    let b = Number(m[2]);
    if (isValidLatLng(a, b)) pairs.push([a, b]);
    else if (isValidLatLng(b, a)) pairs.push([b, a]);
  }

  if (pairs.length >= 3) {
    // Convert to GeoJSON [lng, lat]
    const ring = pairs.map(([lat, lng]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
    ring.push([...ring[0]]);
    const centerLat = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
    const centerLng = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
    const areaFeddans = Math.max(0.5, Number((polygonAreaM2(pairs) / FEDDAN_M2).toFixed(2)));
    return {
      mode: 'polygon',
      center_lat: Number(centerLat.toFixed(6)),
      center_lng: Number(centerLng.toFixed(6)),
      area_feddans: areaFeddans,
      geometry_geojson: { type: 'Polygon', coordinates: [ring] },
      points_count: pairs.length,
    };
  }

  if (pairs.length >= 1) {
    const [lat, lng] = pairs[0];
    return buildParcelFromPoint(lat, lng, 20);
  }

  return null;
}

export function isValidLatLng(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function buildParcelFromPoint(lat, lng, defaultFeddans = 20) {
  const areaM2 = Math.max(1, Number(defaultFeddans) || 20) * FEDDAN_M2;
  const sideM = Math.sqrt(areaM2);
  const dLat = (sideM / 2) / 110860;
  const dLng = (sideM / 2) / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return {
    mode: 'point',
    center_lat: Number(lat.toFixed(6)),
    center_lng: Number(lng.toFixed(6)),
    area_feddans: Number(defaultFeddans),
    geometry_geojson: {
      type: 'Polygon',
      coordinates: [[
        [Number((lng - dLng).toFixed(6)), Number((lat - dLat).toFixed(6))],
        [Number((lng + dLng).toFixed(6)), Number((lat - dLat).toFixed(6))],
        [Number((lng + dLng).toFixed(6)), Number((lat + dLat).toFixed(6))],
        [Number((lng - dLng).toFixed(6)), Number((lat + dLat).toFixed(6))],
        [Number((lng - dLng).toFixed(6)), Number((lat - dLat).toFixed(6))],
      ]],
    },
    points_count: 4,
  };
}

function polygonAreaM2(latLngPairs) {
  const avgLat = latLngPairs.reduce((s, p) => s + p[0], 0) / latLngPairs.length;
  const mPerLat = 110860;
  const mPerLng = 111320 * Math.cos((avgLat * Math.PI) / 180);
  let sum = 0;
  for (let i = 0; i < latLngPairs.length; i++) {
    const [y1, x1] = latLngPairs[i];
    const [y2, x2] = latLngPairs[(i + 1) % latLngPairs.length];
    sum += (x1 * mPerLng) * (y2 * mPerLat) - (x2 * mPerLng) * (y1 * mPerLat);
  }
  return Math.abs(sum) / 2;
}

export const QUICK_LOCATIONS = [
  {
    id: 'sinai-26-feddan',
    label_ar: 'سيناء — 26 فدان',
    label_en: 'Sinai — 26 Feddans',
    lat: 30.801488,
    lng: 32.511731,
    feddans: 26,
  },
  {
    id: 'nubariya-48',
    label_ar: 'النوبارية — 48 فدان',
    label_en: 'Nubariya — 48 Feddans',
    lat: 30.652,
    lng: 30.1223,
    feddans: 48,
  },
  {
    id: 'wadi-natrun-120',
    label_ar: 'وادي النطرون — 120 فدان',
    label_en: 'Wadi El Natrun — 120 Feddans',
    lat: 30.3831,
    lng: 30.3436,
    feddans: 120,
  },
  {
    id: 'toshka-62',
    label_ar: 'توشكى — 62 فدان',
    label_en: 'Toshka — 62 Feddans',
    lat: 22.862,
    lng: 31.495,
    feddans: 62,
  },
];
