import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const SAT_STYLE = {
  version: 8,
  sky: {
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0.25],
    'sky-color': '#020b1a',
    'sky-horizon-blend': 0.55,
    'horizon-color': '#1d8cd8',
    'horizon-fog-blend': 0.6,
    'fog-color': '#091f3a',
  },
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: 'Imagery: Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [
    {
      id: 'esri-sat',
      type: 'raster',
      source: 'esri',
      paint: { 'raster-fade-duration': 200 },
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
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const liveRef = useRef({ drawing, onAddPoint, onSelectZone });
  liveRef.current = { drawing, onAddPoint, onSelectZone };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: SAT_STYLE,
      center: [31.5, 27.5],
      zoom: 2.35,
      pitch: viewMode === '3d' ? 18 : 0,
      antialias: true,
      maxPitch: 68,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');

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

      map.addLayer({ id: 'zones-fill', type: 'fill', source: 'zones', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.4 } });
      map.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': ['get', 'color'], 'line-width': 2 } });
      map.addLayer({ id: 'zones-active', type: 'line', source: 'zones', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#ffffff', 'line-width': 3.5 } });
      map.addLayer({ id: 'farm-outline', type: 'line', source: 'farm', paint: { 'line-color': '#4ade80', 'line-width': 3, 'line-dasharray': [2, 1.2] } });
      map.addLayer({
        id: 'pin-halo',
        type: 'circle',
        source: 'pin',
        paint: { 'circle-radius': 14, 'circle-color': '#22c55e', 'circle-opacity': 0.28, 'circle-stroke-color': '#4ade80', 'circle-stroke-width': 2 },
      });
      map.addLayer({
        id: 'pin-dot',
        type: 'circle',
        source: 'pin',
        paint: { 'circle-radius': 5, 'circle-color': '#ffffff', 'circle-stroke-color': '#16a34a', 'circle-stroke-width': 2 },
      });
      map.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.25 } });
      map.addLayer({ id: 'draft-pts', type: 'circle', source: 'draft', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#0284c7', 'circle-stroke-width': 2 } });
      setReady(true);

      // Smooth initial orbital glide toward active parcel after short beat
      if (farm) {
        setTimeout(() => {
          map.flyTo({
            center: [farm.center_lng, farm.center_lat],
            zoom: 15.2,
            pitch: viewMode === '3d' ? 42 : 0,
            bearing: viewMode === '3d' ? -14 : 0,
            duration: 2100,
            essential: true,
          });
        }, 450);
      }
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
    return () => map.remove();
  }, []);

  // Toggle 3D Globe vs 2D Flat Mercator instantaneously without reload!
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    try {
      map.setProjection({ type: viewMode === '3d' ? 'globe' : 'mercator' });
    } catch {}
    map.easeTo({
      pitch: viewMode === '3d' ? 42 : 0,
      bearing: viewMode === '3d' ? -14 : 0,
      duration: 650,
    });
  }, [ready, viewMode]);

  // Update parcel polygon + pulsing pin & smoothly fly onto new coordinates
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
    map.flyTo({
      center: [farm.center_lng, farm.center_lat],
      zoom: 15.3,
      pitch: viewMode === '3d' ? 42 : 0,
      bearing: viewMode === '3d' ? -14 : 0,
      duration: 1800,
      essential: true,
    });
  }, [ready, farm?.id, farm?.center_lat, farm?.center_lng]);

  // Explicit camera commands (orbit Earth space view vs zoom to parcel)
  useEffect(() => {
    if (!ready || !cameraCommand) return;
    const map = mapRef.current;
    if (cameraCommand.type === 'space') {
      try { map.setProjection({ type: 'globe' }); } catch {}
      map.flyTo({
        center: [farm?.center_lng || 31.5, farm?.center_lat || 26.5],
        zoom: 1.9,
        pitch: 12,
        bearing: 0,
        duration: 1500,
        essential: true,
      });
    } else if (cameraCommand.type === 'parcel' && farm) {
      map.flyTo({
        center: [farm.center_lng, farm.center_lat],
        zoom: 15.5,
        pitch: viewMode === '3d' ? 44 : 0,
        bearing: viewMode === '3d' ? -12 : 0,
        duration: 1600,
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
          'radial-gradient(1px 1px at 14% 22%, #ffffff 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 78% 15%, #bae6fd 100%, transparent), ' +
          'radial-gradient(1px 1px at 62% 78%, #ffffff 100%, transparent), ' +
          'radial-gradient(1.5px 1.5px at 26% 68%, #93c5fd 100%, transparent), ' +
          'radial-gradient(1px 1px at 88% 64%, #ffffff 100%, transparent), ' +
          'radial-gradient(1px 1px at 42% 12%, #ffffff 100%, transparent), ' +
          'radial-gradient(1px 1px at 9% 85%, #bae6fd 100%, transparent), ' +
          'radial-gradient(circle at 50% 45%, #071e3d 0%, #020814 75%)',
      }}
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
