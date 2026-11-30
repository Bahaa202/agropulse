const W = 320, H = 170, L = 30, R = 8, T = 8, B = 24;
const Y0 = -0.3, Y1 = 0.9;
const NDVI = '#22c55e', NDMI = '#38bdf8';
const GRID = [0, 0.3, 0.6, 0.9];

const f = (x, d = 2) => (x == null ? '-' : Number(x).toFixed(d));

export default function Trend({ analysis }) {
  if (!analysis) return null;
  const { status, report } = analysis;
  if (status === 'pending' || status === 'running') {
    return <div className="card">Building monthly trend... (up to a few minutes)</div>;
  }
  if (status === 'failed') {
    return <div className="card err">Failed: {report?.error}</div>;
  }

  const pts = report.points;
  const gaps = report.gaps ?? [];
  const months = [...pts.map((p) => p.month), ...gaps.map((g) => g.month)].sort();
  const x = (m) =>
    L + (months.length > 1 ? months.indexOf(m) / (months.length - 1) : 0.5) * (W - L - R);
  const y = (v) => T + (1 - (v - Y0) / (Y1 - Y0)) * (H - T - B);
  const path = (key) =>
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.month).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  const step = Math.max(1, Math.ceil(months.length / 4));
  const s = report.summary;

  return (
    <div className="card">
      <svg viewBox={`0 0 ${W} ${H}`} className="trend">
        {GRID.map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke={g === 0 ? '#64748b' : '#334155'} />
            <text x={L - 4} y={y(g) + 3} textAnchor="end" fill="#94a3b8" fontSize="9">{g}</text>
          </g>
        ))}
        {months.map((m, i) =>
          i % step === 0 ? (
            <text key={m} x={x(m)} y={H - 8} textAnchor="middle" fill="#94a3b8" fontSize="9">
              {m.slice(2)}
            </text>
          ) : null,
        )}
        <path d={path('ndvi')} fill="none" stroke={NDVI} strokeWidth="2" />
        <path d={path('ndmi')} fill="none" stroke={NDMI} strokeWidth="2" />
        {pts.map((p) => (
          <g key={p.month}>
            <circle cx={x(p.month)} cy={y(p.ndvi)} r="2.5" fill={NDVI}>
              <title>{`${p.date} NDVI ${f(p.ndvi)}`}</title>
            </circle>
            <circle cx={x(p.month)} cy={y(p.ndmi)} r="2.5" fill={NDMI}>
              <title>{`${p.date} NDMI ${f(p.ndmi)}`}</title>
            </circle>
          </g>
        ))}
        {gaps.map((g) => (
          <circle key={g.month} cx={x(g.month)} cy={H - B} r="3" fill="#64748b">
            <title>{`${g.month}: ${g.reason}`}</title>
          </circle>
        ))}
      </svg>
      <div className="legend">
        <span style={{ color: NDVI }}>● NDVI</span>
        <span style={{ color: NDMI }}>● NDMI (moisture)</span>
        {gaps.length > 0 && <span style={{ color: '#94a3b8' }}>● no clear scene</span>}
      </div>
      <table>
        <tbody>
          <tr><td>Months with data</td><td>{s.months_with_data} / {months.length}</td></tr>
          <tr><td>NDVI mean</td><td>{f(s.ndvi_mean)}</td></tr>
          <tr><td>NDVI peak</td><td>{s.ndvi_peak.month} · {f(s.ndvi_peak.value)}</td></tr>
          <tr><td>NDVI low</td><td>{s.ndvi_low.month} · {f(s.ndvi_low.value)}</td></tr>
          <tr>
            <td>Water-stress months</td>
            <td>{s.ndmi_stress_months.length ? s.ndmi_stress_months.join(', ') : 'none'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
