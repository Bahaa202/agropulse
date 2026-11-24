import { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import MapView from './MapView';
import Panel from './Panel';
import './App.css';

export default function App() {
  const [plots, setPlots] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [error, setError] = useState('');

  const guard = useCallback(async (fn) => {
    try {
      setError('');
      return await fn();
    } catch (e) {
      setError(e.message);
    }
  }, []);

  const loadPlots = useCallback(() => guard(async () => setPlots(await api.listPlots())), [guard]);
  const loadAnalyses = useCallback(
    (id) => guard(async () => setAnalyses(await api.listAnalyses(id))),
    [guard],
  );

  useEffect(() => { loadPlots(); }, [loadPlots]);

  useEffect(() => {
    if (selectedId) loadAnalyses(selectedId);
    else setAnalyses([]);
  }, [selectedId, loadAnalyses]);

  useEffect(() => {
    const busy = analyses.some((a) => a.status === 'pending' || a.status === 'running');
    if (!selectedId || !busy) return;
    const t = setTimeout(() => loadAnalyses(selectedId), 4000);
    return () => clearTimeout(t);
  }, [analyses, selectedId, loadAnalyses]);

  const finish = () =>
    guard(async () => {
      const name = window.prompt('Plot name?', `Plot ${plots.length + 1}`);
      if (!name) return;
      const plot = await api.createPlot(name, {
        type: 'Polygon',
        coordinates: [[...draft, draft[0]]],
      });
      setPlots(await api.listPlots());
      setDrawing(false);
      setDraft([]);
      setSelectedId(plot.id);
    });

  const remove = (id) =>
    guard(async () => {
      if (!window.confirm('Delete this plot and its analyses?')) return;
      await api.deletePlot(id);
      if (id === selectedId) setSelectedId(null);
      setPlots(await api.listPlots());
    });

  const run = (range) =>
    guard(async () => {
      await api.startAnalysis(selectedId, range);
      await loadAnalyses(selectedId);
    });

  return (
    <div className="app">
      <Panel
        plots={plots}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onDelete={remove}
        drawing={drawing}
        draftCount={draft.length}
        onStartDraw={() => { setDrawing(true); setDraft([]); }}
        onUndo={() => setDraft((d) => d.slice(0, -1))}
        onFinish={finish}
        onCancel={() => { setDrawing(false); setDraft([]); }}
        analyses={analyses}
        onRun={run}
        error={error}
      />
      <main className="map">
        <MapView
          plots={plots}
          selectedId={selectedId}
          onSelect={setSelectedId}
          drawing={drawing}
          draft={draft}
          onAddPoint={(c) => setDraft((d) => [...d, c])}
        />
      </main>
    </div>
  );
}
