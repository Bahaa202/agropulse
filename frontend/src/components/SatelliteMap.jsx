import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const SAT_STYLE = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: 'Imagery: Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [{ id: 'esri-sat', type: 'raster', source: 'esri' }],
};

const EMPTY = { type: 'FeatureCollection', features: [] };

export default function SatelliteMap({ farm, zones, selectedZone, onSelectZone, drawing, draftPts, onAddPoint }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const liveRef = useRef({ drawing, onAddPoint, onSelectZone });
  liveRef.current = { drawing, onAddPoint, onSelectZone };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: SAT_STYLE,
      center: [farm?.center_lng || 32.5117, farm?.center_lat || 30.8015],
      zoom: 15,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-left');

    map.on('load', () => {
      map.addSource('farm', { type: 'geojson', data: EMPTY });
      map.addSource('zones', { type: 'geojson', data: EMPTY });
      map.addSource('draft', { type: 'geojson', data: EMPTY });

      map.addLayer({ id: 'zones-fill', type: 'fill', source: 'zones', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.36 } });
      map.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': ['get', 'color'], 'line-width': 2 } });
      map.addLayer({ id: 'zones-active', type: 'line', source: 'zones', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#ffffff', 'line-width': 3.5 } });
      map.addLayer({ id: 'farm-outline', type: 'line', source: 'farm', paint: { 'line-color': '#34d399', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
      map.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.25 } });
      map.addLayer({ id: 'draft-pts', type: 'circle', source: 'draft', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#0284c7', 'circle-stroke-width': 2 } });
      setReady(true);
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

  useEffect(() => {
    if (!ready || !farm) return;
    const map = mapRef.current;
    map.getSource('farm').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: farm.name }, geometry: farm.geometry_geojson }] });
    const ring = farm.geometry_geojson?.coordinates?.[0] || [];
    if (ring.length >= 3) {
      const b = new maplibregl.LngLatBounds();
      ring.forEach((pt) => b.extend(pt));
      map.fitBounds(b, { padding: 56, maxZoom: 16.5, duration: 700 });
    }
  }, [ready, farm]);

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

  return <div ref={containerRef} className="w-full h-full rounded-xl overflow-hidden" />;
}
