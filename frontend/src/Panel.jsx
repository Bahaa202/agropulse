import { useState } from 'react';
import Results from './Results';
import Trend from './Trend';

const iso = (d) => d.toISOString().slice(0, 10);

export default function Panel({
  plots, selectedId, onSelect, onDelete,
  drawing, draftCount, onStartDraw, onUndo, onFinish, onCancel,
  analyses, onRun, error,
}) {
  const [start, setStart] = useState(iso(new Date(Date.now() - 90 * 864e5)));
  const [end, setEnd] = useState(iso(new Date()));
  const selected = plots.find((p) => p.id === selectedId);
  const kindOf = (a) => a.params?.kind ?? 'snapshot';
  const snapshot = analyses.find((a) => kindOf(a) === 'snapshot');
  const trend = analyses.find((a) => kindOf(a) === 'timeseries');
  const runTrend = () =>
    onRun({
      start: iso(new Date(Date.now() - 364 * 864e5)),
      end: iso(new Date()),
      kind: 'timeseries',
      max_cloud: 40,
    });

  return (
    <aside className="panel">
      <h1>AgroPulse AI</h1>
      {error && <div className="card err">{error}</div>}

      <h2>Plots</h2>
      {!drawing ? (
        <button onClick={onStartDraw}>+ Draw new plot</button>
      ) : (
        <div className="card">
          <div>Click the map to add corners ({draftCount} points)</div>
          <div className="row">
            <button onClick={onUndo} disabled={!draftCount}>Undo</button>
            <button onClick={onFinish} disabled={draftCount < 3}>Finish</button>
            <button onClick={onCancel} className="ghost">Cancel</button>
          </div>
        </div>
      )}

      <ul className="plots">
        {plots.map((p) => (
          <li key={p.id} className={p.id === selectedId ? 'active' : ''} onClick={() => onSelect(p.id)}>
            <span>{p.name} <small>{p.area_ha} ha</small></span>
            <button className="ghost" onClick={(e) => { e.stopPropagation(); onDelete(p.id); }}>x</button>
          </li>
        ))}
      </ul>

      {selected && (
        <>
          <h2>Analysis: {selected.name}</h2>
          <div className="row">
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <button onClick={() => onRun({ start, end })}>Run analysis</button>
          <Results analysis={snapshot} />
          <h2>Monthly monitoring</h2>
          <button onClick={runTrend}>Run 12-month trend</button>
          <Trend analysis={trend} />
          
        </>
      )}
    </aside>
  );
}
