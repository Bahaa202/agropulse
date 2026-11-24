import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const STYLE = {
  version: 8,
  sources: {
    sat: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Imagery: Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
};

const EMPTY = { type: 'FeatureCollection', features: [] };
const is = (t) => ['==', ['geometry-type'], t];

export default function MapView({ plots, selectedId, onSelect, drawing, draft, onAddPoint }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const live = useRef({});
  live.current = { drawing, onSelect, onAddPoint };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: el.current,
      style: STYLE,
      center: [30.31, 30.56],
      zoom: 11,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      map.addSource('plots', { type: 'geojson', data: EMPTY });
      map.addSource('draft', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'plots-fill', type: 'fill', source: 'plots',
        paint: { 'fill-color': '#22c55e', 'fill-opacity': 0.25 } });
      map.addLayer({ id: 'plots-line', type: 'line', source: 'plots',
        paint: { 'line-color': '#22c55e', 'line-width': 2 } });
      map.addLayer({ id: 'plot-selected', type: 'line', source: 'plots',
        filter: ['==', ['get', 'id'], -1],
        paint: { 'line-color': '#facc15', 'line-width': 4 } });
      map.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', filter: is('Polygon'),
        paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.25 } });
      map.addLayer({ id: 'draft-line', type: 'line', source: 'draft', filter: is('LineString'),
        paint: { 'line-color': '#38bdf8', 'line-width': 2 } });
      map.addLayer({ id: 'draft-pts', type: 'circle', source: 'draft', filter: is('Point'),
        paint: { 'circle-radius': 5, 'circle-color': '#ffffff',
                 'circle-stroke-color': '#0284c7', 'circle-stroke-width': 2 } });
      setReady(true);
    });

    map.on('click', (e) => {
      const { drawing, onSelect, onAddPoint } = live.current;
      if (drawing) return onAddPoint([e.lngLat.lng, e.lngLat.lat]);
      const f = map.queryRenderedFeatures(e.point, { layers: ['plots-fill'] })[0];
      if (f) onSelect(f.properties.id);
    });

    mapRef.current = map;
    return () => map.remove();
  }, []);

  useEffect(() => {
    if (!ready) return;
    mapRef.current.getSource('plots').setData({
      type: 'FeatureCollection',
      features: plots.map((p) => ({
        type: 'Feature',
        properties: { id: p.id, name: p.name },
        geometry: p.geometry,
      })),
    });
  }, [plots, ready]);

  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    map.setFilter('plot-selected', ['==', ['get', 'id'], selectedId ?? -1]);
    const p = plots.find((x) => x.id === selectedId);
    if (p) {
      const b = new maplibregl.LngLatBounds();
      p.geometry.coordinates[0].forEach((c) => b.extend(c));
      map.fitBounds(b, { padding: 80, maxZoom: 16 });
    }
  }, [selectedId, ready]);

  useEffect(() => {
    if (!ready) return;
    const feats = draft.map((c) => ({
      type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c },
    }));
    if (draft.length >= 2) {
      feats.push({ type: 'Feature', properties: {},
        geometry: { type: 'LineString', coordinates: draft.length >= 3 ? [...draft, draft[0]] : draft } });
    }
    if (draft.length >= 3) {
      feats.push({ type: 'Feature', properties: {},
        geometry: { type: 'Polygon', coordinates: [[...draft, draft[0]]] } });
    }
    mapRef.current.getSource('draft').setData({ type: 'FeatureCollection', features: feats });
  }, [draft, ready]);

  useEffect(() => {
    if (ready) mapRef.current.getCanvas().style.cursor = drawing ? 'crosshair' : '';
  }, [drawing, ready]);

  return <div ref={el} style={{ width: '100%', height: '100%' }} />;
}
