import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const SAT_STYLE = {
  version: 8,
  sky: {
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 8, 0.2],
    'sky-color': '#010814',
    'sky-horizon-blend': 0.65,
    'horizon-color': '#22a3ff',
    'horizon-fog-blend': 0.6,
    'fog-color': '#072244',
  },
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: 'Imagery: Esri, Maxar, Earthstar Geographics',
    },
    borders: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
    },
  },
  layers: [
    {
      id: 'esri-sat',
      type: 'raster',
      source: 'esri',
      paint: { 'raster-fade-duration': 180 },
    },
    {
      id: 'world-borders',
      type: 'raster',
      source: 'borders',
      maxzoom: 12,
      paint: { 'raster-opacity': 0.65 },
    },
  ],
};

const EMPTY = { type: 'FeatureCollection', features: [] };

export default function SatelliteMap({
  farm,
  zones,
  selectedZone,
  onSelectZone,
  drawing,
  draftPts,
  onAddPoint,
  viewMode = '3d', // '3d' globe or '2d' flat
  cameraCommand, // { type: 'space' | 'parcel', ts: number }
  jumpSeq = 0, // incremented ONLY when user explicitly jumps/selects coordinates
  onZoomStateChange,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const spinRef = useRef(true);
  const liveRef = useRef({ drawing, onAddPoint, onSelectZone });
  liveRef.current = { drawing, onAddPoint, onSelectZone };

  useEffect(() => {
    const startCenter = [farm?.center_lng || 32.5117, farm?.center_lat || 28.0];
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: SAT_STYLE,
      center: startCenter,
      zoom: viewMode === '3d' ? 1.85 : 14.8,
      pitch: viewMode === '3d' ? 12 : 0,
      antialias: true,
      maxPitch: 68,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');

    const stopSpin = () => {
      spinRef.current = false;
    };
    map.on('pointerdown', stopSpin);
    map.on('wheel', stopSpin);
    map.on('zoomend', () => {
      onZoomStateChange?.(map.getZoom());
    });

    map.on('style.load', () => {
      try {
        map.setProjection({ type: viewMode === '3d' ? 'globe' : 'mercator' });
      } catch {}
    });

    map.on('load', () => {
      map.addSource('farm', { type: 'geojson', data: EMPTY });
      map.addSource('pin', { type: 'geojson', data: EMPTY });
      map.addSource('zones', { type: 'geojson', data: EMPTY });
      map.addSource('draft', { type: 'geojson', data: EMPTY });

      map.addLayer({ id: 'zones-fill', type: 'fill', source: 'zones', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.42 } });
      map.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': ['get', 'color'], 'line-width': 2 } });
      map.addLayer({ id: 'zones-active', type: 'line', source: 'zones', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#ffffff', 'line-width': 3.5 } });
      map.addLayer({ id: 'farm-outline', type: 'line', source: 'farm', paint: { 'line-color': '#4ade80', 'line-width': 3, 'line-dasharray': [2, 1.2] } });
      map.addLayer({
        id: 'pin-outer',
        type: 'circle',
        source: 'pin',
        paint: { 'circle-radius': 20, 'circle-color': '#22c55e', 'circle-opacity': 0.18, 'circle-stroke-color': '#4ade80', 'circle-stroke-width': 1.5 },
      });
      map.addLayer({
        id: 'pin-halo',
        type: 'circle',
        source: 'pin',
        paint: { 'circle-radius': 10, 'circle-color': '#22c55e', 'circle-opacity': 0.45, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 },
      });
      map.addLayer({
        id: 'pin-dot',
        type: 'circle',
        source: 'pin',
        paint: { 'circle-radius': 4, 'circle-color': '#ffffff' },
      });
      map.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.25 } });
      map.addLayer({ id: 'draft-pts', type: 'circle', source: 'draft', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#0284c7', 'circle-stroke-width': 2 } });

      // Gentle orbital rotation when in space view until user interacts
      let animFrame;
      const gentleSpin = () => {
        if (spinRef.current && map.getZoom() < 3.5) {
          const c = map.getCenter();
          c.lng += 0.035;
          map.setCenter(c);
          animFrame = requestAnimationFrame(gentleSpin);
        }
      };
      // Stop right around Egypt/Sinai after gentle drift? Let users watch Earth turn in space smoothly!
      if (viewMode === '3d') {
        animFrame = requestAnimationFrame(gentleSpin);
      }

      setReady(true);
      onZoomStateChange?.(map.getZoom());
      map.__stopMadarSpin = () => cancelAnimationFrame(animFrame);
    });

    map.on('click', (e) => {
      const { drawing: isDraw, onAddPoint: addPt, onSelectZone: selZone } = liveRef.current;
      if (isDraw && addPt) {
        addPt([Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))]);
        return;
      }
      const hits = map.queryRenderedFeatures(e.point, { layers: ['zones-fill'] });
      if (hits[0] && selZone) selZone(hits[0].properties.code);
    });

    mapRef.current = map;
    return () => {
      spinRef.current = false;
      map.__stopMadarSpin?.();
      map.remove();
    };
  }, []);

  // Toggle 3D Globe vs 2D Flat Mercator smoothly
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    try {
      map.setProjection({ type: viewMode === '3d' ? 'globe' : 'mercator' });
    } catch {}
    if (viewMode === '2d' && farm && map.getZoom() < 6) {
      spinRef.current = false;
      map.flyTo({ center: [farm.center_lng, farm.center_lat], zoom: 15.1, pitch: 0, bearing: 0, duration: 1200 });
    } else if (viewMode === '3d') {
      map.easeTo({ pitch: map.getZoom() > 10 ? 48 : 12, bearing: map.getZoom() > 10 ? -16 : 0, duration: 650 });
    } else {
      map.easeTo({ pitch: 0, bearing: 0, duration: 500 });
    }
  }, [ready, viewMode]);

  // Update parcel polygon & pulsing pin data whenever farm changes
  useEffect(() => {
    if (!ready || !farm) return;
    const map = mapRef.current;
    map.getSource('farm').setData({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { name: farm.name }, geometry: farm.geometry_geojson }],
    });
    map.getSource('pin').setData({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [farm.center_lng, farm.center_lat] } }],
    });
  }, [ready, farm?.id, farm?.center_lat, farm?.center_lng]);

  // Fly straight down ONLY when user explicitly jumps/searches coordinates (keeps initial 3D Earth in space visible!)
  useEffect(() => {
    if (!ready || !farm || jumpSeq === 0) return;
    spinRef.current = false;
    mapRef.current.flyTo({
      center: [farm.center_lng, farm.center_lat],
      zoom: 15.4,
      pitch: viewMode === '3d' ? 48 : 0,
      bearing: viewMode === '3d' ? -16 : 0,
      duration: 2000,
      essential: true,
    });
  }, [ready, jumpSeq]);

  // Explicit camera commands (orbit Earth space view vs dive to parcel)
  useEffect(() => {
    if (!ready || !cameraCommand) return;
    const map = mapRef.current;
    if (cameraCommand.type === 'space') {
      try { map.setProjection({ type: 'globe' }); } catch {}
      map.flyTo({
        center: [farm?.center_lng || 32.5117, 25.0],
        zoom: 1.85,
        pitch: 12,
        bearing: 0,
        duration: 1500,
        essential: true,
      });
    } else if (cameraCommand.type === 'parcel' && farm) {
      spinRef.current = false;
      map.flyTo({
        center: [farm.center_lng, farm.center_lat],
        zoom: 15.5,
        pitch: viewMode === '3d' ? 48 : 0,
        bearing: viewMode === '3d' ? -16 : 0,
        duration: 1900,
        essential: true,
      });
    }
  }, [ready, cameraCommand?.ts]);

  useEffect(() => {
    if (!ready) return;
    const feats = (zones || []).filter((z) => z.geometry_geojson).map((z) => ({
      type: 'Feature',
      properties: { code: z.code, color: z.color_hex || '#22c55e', label: z.label_ar },
      geometry: z.geometry_geojson,
    }));
    mapRef.current.getSource('zones').setData({ type: 'FeatureCollection', features: feats });
  }, [ready, zones]);

  useEffect(() => {
    if (!ready) return;
    mapRef.current.setFilter('zones-active', ['==', ['get', 'code'], selectedZone || '']);
  }, [ready, selectedZone]);

  useEffect(() => {
    if (!ready) return;
    const feats = (draftPts || []).map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }));
    if ((draftPts || []).length >= 3) {
      feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...draftPts, draftPts[0]]] } });
    }
    mapRef.current.getSource('draft').setData({ type: 'FeatureCollection', features: feats });
    mapRef.current.getCanvas().style.cursor = drawing ? 'crosshair' : '';
  }, [ready, draftPts, drawing]);

  return (
    <div
      className="relative w-full h-full overflow-hidden rounded-2xl"
      style={{
        background:
          'radial-gradient(1.5px 1.5px at 8% 14%, #ffffff 100%, transparent), ' +
          'radial-gradient(1px 1px at 18% 42%, #bae6fd 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 31% 18%, #e0f2fe 100%, transparent), ' +
          'radial-gradient(1px 1px at 44% 8%, #ffffff 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 66% 14%, #bae6fd 100%, transparent), ' +
          'radial-gradient(1px 1px at 82% 24%, #ffffff 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 93% 16%, #93c5fd 100%, transparent), ' +
          'radial-gradient(1px 1px at 12% 76%, #ffffff 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 26% 88%, #bae6fd 100%, transparent), ' +
          'radial-gradient(1px 1px at 58% 82%, #ffffff 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 78% 72%, #e0f2fe 100%, transparent), ' +
          'radial-gradient(1px 1px at 89% 84%, #ffffff 100%, transparent), ' +
          'radial-gradient(circle at 50% 48%, #0b2c59 0%, #030d1f 52%, #01040a 100%)',
      }}
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
