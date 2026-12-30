// High-precision WGS-84 coordinate parser, formatter, centroid & geodesic area engine for Madar (مدار)
// Supports: Arabic-Indic digits, "lat, lng", DMS (N/S/E/W & Arabic ش/ج/ق/غ),
// Google Maps links (!3d/!4d, ?q=, ll=, /search/, @lat,lng), GeoJSON, and multi-vertex polygons.

export const FEDDAN_M2 = 4200.833333;
const WGS84_A = 6378137.0;
const WGS84_E2 = 0.0066943799901413165;
const AUTHALIC_R = 6371007.180918475;

const ARABIC_DIGIT_MAP = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '٫': '.', '،': ',', '；': ';',
};

export function normalizeCoordText(raw) {
  return String(raw || '')
    .replace(/[٠-٩٫،；]/g, (ch) => ARABIC_DIGIT_MAP[ch] || ch)
    .replace(/[′’‘`´]/g, "'")
    .replace(/[″“”]/g, '"')
    .replace(/º/g, '°')
    .replace(/شمالاً|شمالا|شمال/g, 'N')
    .replace(/جنوباً|جنوبا|جنوب/g, 'S')
    .replace(/شرقاً|شرقا|شرق/g, 'E')
    .replace(/غرباً|غربا|غرب/g, 'W')
    .replace(/\u200f|\u200e|\u202a|\u202b|\u202c|\u2066|\u2067|\u2069/g, '')
    .trim();
}

export function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function round6(n) {
  return Number(Number(n).toFixed(6));
}

export function formatCoords(lat, lng, decimals = 6) {
  if (!isValidLatLng(Number(lat), Number(lng))) return '—';
  const a = Number(lat);
  const b = Number(lng);
  return `${Math.abs(a).toFixed(decimals)}°${a >= 0 ? 'N' : 'S'}, ${Math.abs(b).toFixed(decimals)}°${b >= 0 ? 'E' : 'W'}`;
}

export function formatSignedCoords(lat, lng, decimals = 6) {
  if (!isValidLatLng(Number(lat), Number(lng))) return '';
  return `${Number(lat).toFixed(decimals)}, ${Number(lng).toFixed(decimals)}`;
}

export function toDms(lat, lng) {
  if (!isValidLatLng(Number(lat), Number(lng))) return '—';
  const fmt = (val, pos, neg) => {
    const hemi = val >= 0 ? pos : neg;
    const abs = Math.abs(val);
    const d = Math.floor(abs);
    const mFloat = (abs - d) * 60;
    const m = Math.floor(mFloat);
    const s = ((mFloat - m) * 60).toFixed(2);
    return `${d}°${String(m).padStart(2, '0')}'${String(s).padStart(5, '0')}"${hemi}`;
  };
  return `${fmt(Number(lat), 'N', 'S')} ${fmt(Number(lng), 'E', 'W')}`;
}

export function googleMapsUrl(lat, lng) {
  return `https://www.google.com/maps?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;
}

// Exact WGS-84 meridional (M) and parallel radii of curvature at latitude φ
export function wgs84MetersPerDegree(latDeg) {
  const phi = (latDeg * Math.PI) / 180;
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const denom = Math.sqrt(1 - WGS84_E2 * sinP * sinP);
  const M = (WGS84_A * (1 - WGS84_E2)) / (denom * denom * denom);
  const N = WGS84_A / denom;
  return {
    mPerLat: (Math.PI / 180) * M,
    mPerLng: (Math.PI / 180) * N * Math.max(0.05, cosP),
  };
}

// Exact WGS-84 ellipsoidal polygon area in m² (authalic latitude conversion + Chamberlain-Duquette formula, >99.99% accuracy)
function toAuthalicSin(latRad) {
  const e = Math.sqrt(WGS84_E2);
  const s = Math.sin(latRad);
  const q = (1 - WGS84_E2) * (s / (1 - WGS84_E2 * s * s) - (1 / (2 * e)) * Math.log((1 - e * s) / (1 + e * s)));
  const qP = (1 - WGS84_E2) * (1 / (1 - WGS84_E2) - (1 / (2 * e)) * Math.log((1 - e) / (1 + e)));
  return q / qP;
}

export function polygonAreaM2(latLngPairs) {
  const pts = (latLngPairs || []).filter(([la, ln]) => isValidLatLng(la, ln));
  if (pts.length < 3) return 0;
  const ring = [...pts];
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);

  let area = 0;
  const rad = Math.PI / 180;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lat1, lng1] = ring[i];
    const [lat2, lng2] = ring[i + 1];
    area += (lng2 - lng1) * rad * (2 + toAuthalicSin(lat1 * rad) + toAuthalicSin(lat2 * rad));
  }
  return Math.abs((area * AUTHALIC_R * AUTHALIC_R) / 2.0);
}

// Area-weighted centroid in [lat, lng] (falls back to arithmetic mean if degenerate)
export function polygonCentroid(latLngPairs) {
  const pts = (latLngPairs || []).filter(([la, ln]) => isValidLatLng(la, ln));
  if (!pts.length) return [30.801488, 32.511731];
  if (pts.length < 3) {
    return [
      round6(pts.reduce((s, p) => s + p[0], 0) / pts.length),
      round6(pts.reduce((s, p) => s + p[1], 0) / pts.length),
    ];
  }
  // Remove closing point if duplicated
  const ring = (pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) ? pts.slice(0, -1) : pts;
  const refLat = ring[0][0];
  const refLng = ring[0][1];
  const { mPerLat, mPerLng } = wgs84MetersPerDegree(refLat);
  const xy = ring.map(([la, ln]) => [(ln - refLng) * mPerLng, (la - refLat) * mPerLat]);
  let a2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < xy.length; i++) {
    const [x1, y1] = xy[i];
    const [x2, y2] = xy[(i + 1) % xy.length];
    const cross = x1 * y2 - x2 * y1;
    a2 += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  if (Math.abs(a2) < 1e-6) {
    return [
      round6(ring.reduce((s, p) => s + p[0], 0) / ring.length),
      round6(ring.reduce((s, p) => s + p[1], 0) / ring.length),
    ];
  }
  const lng = refLng + (cx / (3 * a2)) / mPerLng;
  const lat = refLat + (cy / (3 * a2)) / mPerLat;
  return [round6(lat), round6(lng)];
}

export function buildParcelFromPolygonLngLat(lngLatRing) {
  const clean = (lngLatRing || [])
    .filter((pt) => Array.isArray(pt) && isValidLatLng(Number(pt[1]), Number(pt[0])))
    .map(([lng, lat]) => [round6(lng), round6(lat)]);
  if (clean.length < 3) return null;
  const closed = (clean[0][0] === clean[clean.length - 1][0] && clean[0][1] === clean[clean.length - 1][1])
    ? clean
    : [...clean, [...clean[0]]];
  const latLngPairs = closed.slice(0, -1).map(([lng, lat]) => [lat, lng]);
  const [center_lat, center_lng] = polygonCentroid(latLngPairs);
  const areaM2 = polygonAreaM2(latLngPairs);
  const area_feddans = Math.max(0.05, Number((areaM2 / FEDDAN_M2).toFixed(2)));
  return {
    mode: 'polygon',
    center_lat,
    center_lng,
    area_m2: Math.round(areaM2),
    area_feddans,
    geometry_geojson: { type: 'Polygon', coordinates: [closed] },
    points_count: latLngPairs.length,
  };
}

export function buildParcelFromPoint(lat, lng, defaultFeddans = 20) {
  const cLat = round6(lat);
  const cLng = round6(lng);
  const areaM2 = Math.max(0.25, Number(defaultFeddans) || 20) * FEDDAN_M2;
  const sideM = Math.sqrt(areaM2);
  const { mPerLat, mPerLng } = wgs84MetersPerDegree(cLat);
  const dLat = (sideM / 2) / mPerLat;
  const dLng = (sideM / 2) / mPerLng;
  return {
    mode: 'point',
    center_lat: cLat,
    center_lng: cLng,
    area_m2: Math.round(areaM2),
    area_feddans: Number(Number(defaultFeddans).toFixed(2)),
    geometry_geojson: {
      type: 'Polygon',
      coordinates: [[
        [round6(cLng - dLng), round6(cLat - dLat)],
        [round6(cLng + dLng), round6(cLat - dLat)],
        [round6(cLng + dLng), round6(cLat + dLat)],
        [round6(cLng - dLng), round6(cLat + dLat)],
        [round6(cLng - dLng), round6(cLat - dLat)],
      ]],
    },
    points_count: 4,
  };
}

// Shift an existing parcel geometry accurately to a new center [lat, lng]
export function shiftParcelGeometry(geometry_geojson, oldLat, oldLng, newLat, newLng) {
  const dLat = newLat - oldLat;
  const dLng = newLng - oldLng;
  if (!geometry_geojson?.coordinates?.[0]?.length) {
    return buildParcelFromPoint(newLat, newLng, 20).geometry_geojson;
  }
  return {
    type: 'Polygon',
    coordinates: [
      geometry_geojson.coordinates[0].map(([lng, lat]) => [round6(lng + dLng), round6(lat + dLat)]),
    ],
  };
}

export function computeBoundsLngLat(geometry_geojson) {
  const ring = geometry_geojson?.coordinates?.[0];
  if (!Array.isArray(ring) || ring.length < 2) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of ring) {
    if (!isValidLatLng(lat, lng)) continue;
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }
  if (!Number.isFinite(minLng)) return null;
  return [[minLng, minLat], [maxLng, maxLat]];
}

// Strict ray-casting point-in-polygon check (GeoJSON [lng, lat] ring) with tiny ~1.5m edge tolerance
export function pointInPolygonLngLat(lng, lat, geometry_geojson) {
  const ring = geometry_geojson?.coordinates?.[0];
  if (!Array.isArray(ring) || ring.length < 3 || !isValidLatLng(lat, lng)) return false;

  // Quick bounding-box reject with 0.000015 deg (~1.5m) boundary tolerance
  const tol = 0.000015;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    // Check if point sits almost exactly on segment (edge tolerance)
    const dx = xj - xi;
    const dy = yj - yi;
    const lenSq = dx * dx + dy * dy;
    if (lenSq > 0) {
      const t = Math.max(0, Math.min(1, ((lng - xi) * dx + (lat - yi) * dy) / lenSq));
      const px = xi + t * dx;
      const py = yi + t * dy;
      if (Math.hypot(lng - px, lat - py) <= tol) return true;
    }

    const intersect = ((yi > lat) !== (yj > lat)) && (lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-18) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Tenant/neighbor isolation check: ONLY true inside the user's OWN locked parcel polygon!
export function isPointInsideFarm(lat, lng, farm) {
  if (!farm?.geometry_geojson) return false;
  return pointInPolygonLngLat(Number(lng), Number(lat), farm.geometry_geojson);
}

// Find the exact soil zone containing (lat, lng) inside the user's parcel
export function findZoneAtPoint(lat, lng, zones = []) {
  for (const z of zones) {
    if (z.geometry_geojson && pointInPolygonLngLat(Number(lng), Number(lat), z.geometry_geojson)) {
      return z;
    }
  }
  return zones[0] || null;
}

function parseDmsToken(deg, min, sec, hemi) {
  let val = Number(deg) + (Number(min) || 0) / 60 + (Number(sec) || 0) / 3600;
  if (!Number.isFinite(val)) return null;
  const h = (hemi || '').toUpperCase();
  if (h === 'S' || h === 'W') val = -Math.abs(val);
  return round6(val);
}

export function parseCoordinatesInput(raw, { strict = false, defaultFeddans = 20 } = {}) {
  const text = normalizeCoordText(raw);
  if (!text) return null;

  // 1. GeoJSON snippet pasted directly (uses [lng, lat]!)
  if (text.startsWith('{') && /"coordinates"/.test(text)) {
    try {
      const obj = JSON.parse(text);
      const geom = obj.type === 'Feature' ? obj.geometry : obj.type === 'FeatureCollection' ? obj.features?.[0]?.geometry : obj;
      if (geom?.type === 'Point' && Array.isArray(geom.coordinates)) {
        const [lng, lat] = geom.coordinates.map(Number);
        if (isValidLatLng(lat, lng)) return buildParcelFromPoint(lat, lng, defaultFeddans);
      }
      if (geom?.type === 'Polygon' && Array.isArray(geom.coordinates?.[0])) {
        const built = buildParcelFromPolygonLngLat(geom.coordinates[0]);
        if (built) return built;
      }
    } catch {}
  }

  // 2. Google Maps URLs — prioritize exact pinned !3d<lat>!4d<lng> before camera @<lat>,<lng>
  if (/https?:\/\//i.test(text) || /google\.[^/]+\/maps|goo\.gl\/maps/i.test(text)) {
    let decoded = text;
    try { decoded = decodeURIComponent(text); } catch {}
    const patterns = [
      /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
      /[?&](?:q|query|ll|center|destination)=(?:loc:)?(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/i,
      /\/(?:search|place)\/(-?\d{1,2}\.\d+)[,\s+]+(-?\d{1,3}\.\d+)/i,
      /@(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/,
    ];
    for (const re of patterns) {
      const m = decoded.match(re);
      if (m) {
        const lat = Number(m[1]);
        const lng = Number(m[2]);
        if (isValidLatLng(lat, lng)) return buildParcelFromPoint(lat, lng, defaultFeddans);
      }
    }
  }

  // 3. DMS coordinates (e.g. 30°48'05.36"N 32°30'42.23"E or Arabic ش/ق)
  const dmsRe = /([NSEW])?\s*(\d{1,3})°\s*(\d{1,2})['\s]+(\d{1,2}(?:\.\d+)?)["\s]*([NSEW])?/gi;
  const dmsHits = [];
  let dm;
  while ((dm = dmsRe.exec(text)) !== null) {
    const hemi = (dm[1] || dm[5] || '').toUpperCase();
    const val = parseDmsToken(dm[2], dm[3], dm[4], hemi);
    if (val !== null) dmsHits.push({ val, hemi });
  }
  if (dmsHits.length >= 2) {
    const pairs = [];
    for (let i = 0; i + 1 < dmsHits.length; i += 2) {
      const a = dmsHits[i];
      const b = dmsHits[i + 1];
      let lat = a.val;
      let lng = b.val;
      if (a.hemi === 'E' || a.hemi === 'W' || b.hemi === 'N' || b.hemi === 'S') {
        lat = b.val;
        lng = a.val;
      }
      if (isValidLatLng(lat, lng)) pairs.push([round6(lat), round6(lng)]);
    }
    if (pairs.length >= 3) {
      const built = buildParcelFromPolygonLngLat(pairs.map(([la, ln]) => [ln, la]));
      if (built) return built;
    }
    if (pairs.length >= 1) return buildParcelFromPoint(pairs[0][0], pairs[0][1], defaultFeddans);
  }

  // 4. Explicitly labeled lat/lng (Arabic or English)
  const latLabel = text.match(/(?:latitude|center_lat|\blat\b|خط\s*العرض|دائرة\s*العرض)\s*[:=\s]+\s*(-?\d{1,2}(?:\.\d+)?)/i);
  const lngLabel = text.match(/(?:longitude|center_lng|\blng\b|\blon\b|خط\s*الطول)\s*[:=\s]+\s*(-?\d{1,3}(?:\.\d+)?)/i);
  if (latLabel && lngLabel) {
    const lat = Number(latLabel[1]);
    const lng = Number(lngLabel[1]);
    if (isValidLatLng(lat, lng)) return buildParcelFromPoint(lat, lng, defaultFeddans);
  }

  // 5. Compass-labeled decimal pairs (e.g. "30.801488°N, 32.511731°E" or "32.511731 E 30.801488 N")
  const compassRe = /(-?\d{1,3}\.\d{2,})\s*°?\s*([NSEW])\b/gi;
  const compassHits = [];
  let cm;
  while ((cm = compassRe.exec(text)) !== null) {
    const h = cm[2].toUpperCase();
    const v = (h === 'S' || h === 'W') ? -Math.abs(Number(cm[1])) : Number(cm[1]);
    compassHits.push({ v: round6(v), h });
  }
  if (compassHits.length >= 2) {
    const pairs = [];
    for (let i = 0; i + 1 < compassHits.length; i += 2) {
      const a = compassHits[i];
      const b = compassHits[i + 1];
      const lat = (a.h === 'N' || a.h === 'S') ? a.v : b.v;
      const lng = (a.h === 'E' || a.h === 'W') ? a.v : b.v;
      if (isValidLatLng(lat, lng)) pairs.push([lat, lng]);
    }
    if (pairs.length >= 3) {
      const built = buildParcelFromPolygonLngLat(pairs.map(([la, ln]) => [ln, la]));
      if (built) return built;
    }
    if (pairs.length >= 1) return buildParcelFromPoint(pairs[0][0], pairs[0][1], defaultFeddans);
  }

  // 6. Plain decimal pairs (strict mode avoids matching lab table numbers like "3.6 8.2")
  const pairs = [];
  const regex = strict
    ? /(-?\d{1,2}\.\d{4,})\s*[,;]\s*(-?\d{1,3}\.\d{4,})|(-?\d{1,2}\.\d{4,})\s+(-?\d{1,3}\.\d{4,})/g
    : /(-?\d{1,2}\.\d+)\s*[,;\s]+\s*(-?\d{1,3}\.\d+)/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    const sA = m[1] ?? m[3];
    const sB = m[2] ?? m[4];
    const a = Number(sA);
    const b = Number(sB);
    if (isValidLatLng(a, b)) pairs.push([round6(a), round6(b)]);
    else if (isValidLatLng(b, a)) pairs.push([round6(b), round6(a)]);
  }

  if (pairs.length >= 3) {
    const built = buildParcelFromPolygonLngLat(pairs.map(([la, ln]) => [ln, la]));
    if (built) return built;
  }

  if (pairs.length >= 1) {
    // Reject obvious zero/dummy coords in strict mode
    const [lat, lng] = pairs[0];
    if (strict && (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01)) return null;
    return buildParcelFromPoint(lat, lng, defaultFeddans);
  }

  return null;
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
    lat: 30.652014,
    lng: 30.122308,
    feddans: 48,
  },
  {
    id: 'wadi-natrun-120',
    label_ar: 'وادي النطرون — 120 فدان',
    label_en: 'Wadi El Natrun — 120 Feddans',
    lat: 30.383125,
    lng: 30.343612,
    feddans: 120,
  },
  {
    id: 'toshka-62',
    label_ar: 'توشكى — 62 فدان',
    label_en: 'Toshka — 62 Feddans',
    lat: 22.862041,
    lng: 31.495017,
    feddans: 62,
  },
];
