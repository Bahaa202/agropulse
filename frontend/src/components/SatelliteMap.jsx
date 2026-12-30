import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { computeBoundsLngLat, round6 } from '../utils/coordinates';

const SAT_STYLE = {
  version: 8,
  sky: {
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 8, 0.25],
    'sky-color': '#010814',
    'sky-horizon-blend': 0.65,
    'horizon-color': '#22a3ff',
    'horizon-fog-blend': 0.55,
    'fog-color': '#072244',
  },
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Imagery: Esri, Maxar, Earthstar Geographics',
    },
    borders: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 14,
    },
  },
  layers: [
    {
      id: 'esri-sat',
      type: 'raster',
      source: 'esri',
      paint: { 'raster-fade-duration': 150 },
    },
    {
      id: 'world-borders',
      type: 'raster',
      source: 'borders',
      maxzoom: 14,
      paint: { 'raster-opacity': 0.72 },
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
  pickMode = false,
  onPickCoords,
  inspectedPoint = null, // { lat, lng, inside }
  onInspectPoint,
  mapLayer = 'zones', // 'satellite' | 'zones' | 'ndvi' | 'moisture' | 'salinity' | 'weather'
  viewMode = '3d', // '3d' globe or '2d' flat
  autoSpin = false, // OFF by default so user ALWAYS has 100% control!
  onAutoSpinChange,
  cameraCommand, // { type: 'space' | 'parcel', ts: number }
  jumpTarget, // { center_lat, center_lng, geometry_geojson, mode, ts }
  onZoomStateChange,
  onLiveCoords,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const spinFrameRef = useRef(null);
  const spinActiveRef = useRef(false);
  const lastLiveEmitRef = useRef(0);
  const [ready, setReady] = useState(false);

  const liveRef = useRef({
    drawing,
    pickMode,
    onAddPoint,
    onSelectZone,
    onPickCoords,
    onInspectPoint,
    onAutoSpinChange,
    onLiveCoords,
    viewMode,
    farm,
  });
  liveRef.current = {
    drawing,
    pickMode,
    onAddPoint,
    onSelectZone,
    onPickCoords,
    onInspectPoint,
    onAutoSpinChange,
    onLiveCoords,
    viewMode,
    farm,
  };

  const stopAutoSpin = () => {
    spinActiveRef.current = false;
    if (spinFrameRef.current) {
      cancelAnimationFrame(spinFrameRef.current);
      spinFrameRef.current = null;
    }
    liveRef.current.onAutoSpinChange?.(false);
  };

  // Mount MapLibre GL v5 ONCE with 100% manual touch & mouse control
  useEffect(() => {
    const initLat = Number(farm?.center_lat) || 30.801488;
    const initLng = Number(farm?.center_lng) || 32.511731;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: SAT_STYLE,
      center: [initLng, initLat],
      zoom: viewMode === '3d' ? 2.0 : 15.6,
      pitch: viewMode === '3d' ? 10 : 0,
      bearing: 0,
      antialias: true,
      maxPitch: 70,
      minZoom: 1.0,
      maxZoom: 20,
      interactive: true,
      dragPan: true,
      dragRotate: true,
      scrollZoom: true,
      boxZoom: true,
      doubleClickZoom: true,
      touchZoomRotate: true,
      touchPitch: true,
      keyboard: true,
      cooperativeGestures: false,
      renderWorldCopies: false,
      attributionControl: false,
    });

    try {
      map.touchZoomRotate.enable();
      map.touchZoomRotate.enableRotation();
      map.dragRotate.enable();
      map.dragPan.enable();
      map.scrollZoom.enable();
      map.touchPitch.enable();
    } catch {}

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true, showZoom: true }),
      'top-left',
    );
    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }),
      'bottom-left',
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right',
    );

    const emitLive = (lat, lng, source) => {
      const now = performance.now();
      if (now - lastLiveEmitRef.current < 45) return;
      lastLiveEmitRef.current = now;
      liveRef.current.onLiveCoords?.({
        lat: round6(lat),
        lng: round6(lng),
        zoom: Number(map.getZoom().toFixed(2)),
        source,
      });
    };

    // IMMEDIATELY cancel any spin on ANY user gesture (mouse, touch, wheel, drag, zoom, pitch, rotate)
    const cancelSpinOnUser = (e) => {
      if (spinActiveRef.current) stopAutoSpin();
      // Only stop animations when a real user event arrives
      if (e && e.originalEvent && map.isMoving()) {
        // MapLibre automatically cancels flyTo on user drag/wheel/touch, never call stop() unnecessarily
      }
    };
    ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'dragstart', 'rotatestart', 'pitchstart', 'zoomstart'].forEach((evt) => {
      map.on(evt, cancelSpinOnUser);
    });
    map.on('movestart', (e) => {
      if (e?.originalEvent && spinActiveRef.current) stopAutoSpin();
    });

    map.on('move', () => {
      const c = map.getCenter();
      emitLive(c.lat, c.lng, 'center');
    });
    map.on('mousemove', (e) => {
      emitLive(e.lngLat.lat, e.lngLat.lng, 'cursor');
    });
    map.on('zoomend', () => {
      onZoomStateChange?.(map.getZoom());
    });

    map.on('style.load', () => {
      try {
        map.setProjection({ type: liveRef.current.viewMode === '3d' ? 'globe' : 'mercator' });
      } catch {}
    });

    map.on('load', () => {
      map.addSource('farm', { type: 'geojson', data: EMPTY });
      map.addSource('zones', { type: 'geojson', data: EMPTY });
      map.addSource('draft', { type: 'geojson', data: EMPTY });
      map.addSource('inspect', { type: 'geojson', data: EMPTY });

      map.addLayer({ id: 'zones-fill', type: 'fill', source: 'zones', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.42 } });
      map.addLayer({ id: 'zones-line', type: 'line', source: 'zones', paint: { 'line-color': ['get', 'color'], 'line-width': 2 } });
      map.addLayer({ id: 'zones-active', type: 'line', source: 'zones', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#ffffff', 'line-width': 3.5 } });
      map.addLayer({ id: 'farm-outline', type: 'line', source: 'farm', paint: { 'line-color': '#4ade80', 'line-width': 3, 'line-dasharray': [2, 1.2] } });
      map.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.25 } });
      map.addLayer({ id: 'draft-line', type: 'line', source: 'draft', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#38bdf8', 'line-width': 2.5 } });
      map.addLayer({ id: 'draft-pts', type: 'circle', source: 'draft', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#0284c7', 'circle-stroke-width': 2 } });
      map.addLayer({ id: 'inspect-ring', type: 'circle', source: 'inspect', paint: { 'circle-radius': 13, 'circle-color': ['get', 'color'], 'circle-opacity': 0.28, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 2.5 } });
      map.addLayer({ id: 'inspect-core', type: 'circle', source: 'inspect', paint: { 'circle-radius': 4.5, 'circle-color': '#ffffff' } });

      // Precision draggable target pin for exact 6-decimal coordinate lock
      const el = document.createElement('div');
      el.className = 'madar-pin-handle';
      el.title = 'اسحب لتعديل الإحداثيات بدقة / Drag to fine-tune coordinates';
      const marker = new maplibregl.Marker({ element: el, draggable: true, anchor: 'center' })
        .setLngLat([initLng, initLat])
        .addTo(map);
      marker.on('dragstart', () => stopAutoSpin());
      marker.on('dragend', () => {
        const ll = marker.getLngLat();
        liveRef.current.onPickCoords?.(round6(ll.lat), round6(ll.lng));
      });
      markerRef.current = marker;

      setReady(true);
      onZoomStateChange?.(map.getZoom());
      emitLive(initLat, initLng, 'center');
    });

    map.on('click', (e) => {
      const {
        drawing: isDraw,
        pickMode: isPick,
        onAddPoint: addPt,
        onSelectZone: selZone,
        onPickCoords: pickCb,
        onInspectPoint: inspectCb,
      } = liveRef.current;
      const lat = round6(e.lngLat.lat);
      const lng = round6(e.lngLat.lng);
      if (isDraw && addPt) {
        addPt([lng, lat]);
        return;
      }
      if (isPick && pickCb) {
        pickCb(lat, lng);
        return;
      }
      if (map.getLayer('zones-fill')) {
        const hits = map.queryRenderedFeatures(e.point, { layers: ['zones-fill'] });
        if (hits[0] && selZone) selZone(hits[0].properties.code);
      }
      inspectCb?.(lat, lng);
    });

    // ResizeObserver guarantees click/pin coordinates NEVER drift after layout or phone rotation
    const ro = new ResizeObserver(() => {
      if (mapRef.current) mapRef.current.resize();
    });
    ro.observe(containerRef.current);

    mapRef.current = map;
    return () => {
      ro.disconnect();
      spinActiveRef.current = false;
      if (spinFrameRef.current) cancelAnimationFrame(spinFrameRef.current);
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Optional user-controlled gentle orbital rotation (OFF by default!)
  useEffect(() => {
    if (!ready) return;
    if (!autoSpin) {
      spinActiveRef.current = false;
      if (spinFrameRef.current) {
        cancelAnimationFrame(spinFrameRef.current);
        spinFrameRef.current = null;
      }
      return;
    }
    const map = mapRef.current;
    if (!map) return;
    spinActiveRef.current = true;
    let lastTs = performance.now();
    const tick = (now) => {
      if (!spinActiveRef.current || map.getZoom() >= 4.2) {
        stopAutoSpin();
        return;
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const c = map.getCenter();
      map.setCenter([c.lng + 2.8 * dt, c.lat]);
      spinFrameRef.current = requestAnimationFrame(tick);
    };
    spinFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (spinFrameRef.current) {
        cancelAnimationFrame(spinFrameRef.current);
        spinFrameRef.current = null;
      }
    };
  }, [ready, autoSpin]);

  // Toggle 3D Globe vs 2D Flat Mercator WITHOUT hijacking the user's panned center!
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;
    try {
      map.setProjection({ type: viewMode === '3d' ? 'globe' : 'mercator' });
    } catch {}
    if (viewMode === '2d') {
      stopAutoSpin();
      map.easeTo({ pitch: 0, bearing: 0, duration: 450 });
    } else if (map.getZoom() > 10) {
      map.easeTo({ pitch: 44, duration: 500 });
    }
  }, [ready, viewMode]);

  // Sync parcel polygon & precision draggable pin whenever farm coordinates/geometry change
  useEffect(() => {
    if (!ready || !farm) return;
    const map = mapRef.current;
    if (!map) return;
    const farmSrc = map.getSource('farm');
    if (farmSrc && farm.geometry_geojson) {
      farmSrc.setData({
        type: 'FeatureCollection',
        features: [{ type: 'Feature', properties: { name: farm.name }, geometry: farm.geometry_geojson }],
      });
    }
    if (markerRef.current && Number.isFinite(Number(farm.center_lat)) && Number.isFinite(Number(farm.center_lng))) {
      markerRef.current.setLngLat([Number(farm.center_lng), Number(farm.center_lat)]);
    }
  }, [ready, farm?.id, farm?.center_lat, farm?.center_lng, farm?.geometry_geojson]);

  // Jump straight to EXACT target coordinates/polygon (NEVER reads stale farm state!)
  useEffect(() => {
    if (!ready || !jumpTarget?.ts) return;
    const map = mapRef.current;
    if (!map) return;
    stopAutoSpin();

    const bounds = jumpTarget.geometry_geojson ? computeBoundsLngLat(jumpTarget.geometry_geojson) : null;
    if (jumpTarget.mode === 'polygon' && bounds) {
      map.fitBounds(bounds, {
        padding: { top: 64, bottom: 88, left: 48, right: 48 },
        pitch: viewMode === '3d' ? 38 : 0,
        bearing: 0,
        maxZoom: 17.5,
        duration: 1400,
        essential: true,
      });
    } else if (Number.isFinite(Number(jumpTarget.center_lat)) && Number.isFinite(Number(jumpTarget.center_lng))) {
      map.flyTo({
        center: [Number(jumpTarget.center_lng), Number(jumpTarget.center_lat)],
        zoom: 16.4,
        pitch: viewMode === '3d' ? 44 : 0,
        bearing: 0,
        duration: 1500,
        essential: true,
      });
    }
  }, [ready, jumpTarget?.ts]);

  // Explicit camera commands (Space View vs Focus Active Plot)
  useEffect(() => {
    if (!ready || !cameraCommand?.ts) return;
    const map = mapRef.current;
    if (!map) return;
    stopAutoSpin();

    if (cameraCommand.type === 'space') {
      try { map.setProjection({ type: 'globe' }); } catch {}
      map.flyTo({
        center: [Number(farm?.center_lng) || 32.511731, 26.0],
        zoom: 2.0,
        pitch: 10,
        bearing: 0,
        duration: 1200,
        essential: true,
      });
    } else if (cameraCommand.type === 'parcel' && farm) {
      const bounds = computeBoundsLngLat(farm.geometry_geojson);
      if (bounds) {
        map.fitBounds(bounds, {
          padding: { top: 64, bottom: 88, left: 48, right: 48 },
          pitch: viewMode === '3d' ? 42 : 0,
          bearing: 0,
          maxZoom: 17.2,
          duration: 1400,
          essential: true,
        });
      } else {
        map.flyTo({
          center: [Number(farm.center_lng), Number(farm.center_lat)],
          zoom: 16.2,
          pitch: viewMode === '3d' ? 42 : 0,
          bearing: 0,
          duration: 1400,
          essential: true,
        });
      }
    }
  }, [ready, cameraCommand?.ts]);

  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    const src = map?.getSource('zones');
    if (!src) return;

    const colorForZone = (z) => {
      if (mapLayer === 'ndvi') {
        const v = Number(z.health_metrics?.ndvi ?? 0.2);
        return v >= 0.35 ? '#22c55e' : v >= 0.22 ? '#eab308' : '#ef4444';
      }
      if (mapLayer === 'moisture') {
        const m = Number(z.health_metrics?.moisture_pct ?? 14);
        return m >= 18 ? '#0284c7' : m >= 13 ? '#38bdf8' : '#f97316';
      }
      if (mapLayer === 'salinity') {
        const ec = Number(z.soil_profile?.ec_ds_m ?? 2.5);
        return ec >= 3.4 ? '#e11d48' : ec >= 2.5 ? '#f59e0b' : '#22c55e';
      }
      if (mapLayer === 'weather') return '#0ea5e9';
      return z.color_hex || '#22c55e';
    };

    const feats = (zones || []).filter((z) => z.geometry_geojson).map((z) => ({
      type: 'Feature',
      properties: { code: z.code, color: colorForZone(z), label: z.label_ar },
      geometry: z.geometry_geojson,
    }));
    src.setData({ type: 'FeatureCollection', features: feats });

    if (map.getLayer('zones-fill')) {
      const opacity = mapLayer === 'satellite' ? 0.0 : mapLayer === 'weather' ? 0.22 : 0.48;
      map.setPaintProperty('zones-fill', 'fill-opacity', opacity);
    }
    if (map.getLayer('zones-line')) {
      map.setPaintProperty('zones-line', 'line-opacity', mapLayer === 'satellite' ? 0.35 : 0.95);
    }
  }, [ready, zones, mapLayer]);

  useEffect(() => {
    if (!ready) return;
    const src = mapRef.current?.getSource('inspect');
    if (!src) return;
    if (!inspectedPoint) {
      src.setData(EMPTY);
      return;
    }
    src.setData({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { color: inspectedPoint.inside ? '#06b6d4' : '#f59e0b' },
        geometry: { type: 'Point', coordinates: [inspectedPoint.lng, inspectedPoint.lat] },
      }],
    });
  }, [ready, inspectedPoint]);

  useEffect(() => {
    if (!ready || !mapRef.current?.getLayer('zones-active')) return;
    mapRef.current.setFilter('zones-active', ['==', ['get', 'code'], selectedZone || '']);
  }, [ready, selectedZone]);

  useEffect(() => {
    if (!ready) return;
    const src = mapRef.current?.getSource('draft');
    if (!src) return;
    const pts = draftPts || [];
    const feats = pts.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }));
    if (pts.length >= 2) {
      feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.length >= 3 ? [...pts, pts[0]] : pts } });
    }
    if (pts.length >= 3) {
      feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] } });
    }
    src.setData({ type: 'FeatureCollection', features: feats });
    mapRef.current.getCanvas().style.cursor = (drawing || pickMode) ? 'crosshair' : 'grab';
  }, [ready, draftPts, drawing, pickMode]);

  return (
    <div
      className="madar-map-surface relative w-full h-full overflow-hidden rounded-2xl"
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
