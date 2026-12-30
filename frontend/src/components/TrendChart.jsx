export default function TrendChart({ points = [], locale = 'ar' }) {
  if (!points.length) return null;
  const W = 440, H = 155, L = 34, R = 12, T = 12, B = 24;
  const Y0 = -0.3, Y1 = 0.7;
  const x = (i) => L + (points.length > 1 ? i / (points.length - 1) : 0.5) * (W - L - R);
  const y = (v) => T + (1 - (v - Y0) / (Y1 - Y0)) * (H - T - B);
  const path = (k) => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="font-semibold text-slate-200">{locale === 'ar' ? 'المؤشر الشهري (12 شهراً)' : '12-Month Spectral Trend'}</span>
        <div className="flex gap-3">
          <span className="text-emerald-400">● NDVI</span>
          <span className="text-sky-400">● NDMI</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ direction: 'ltr' }}>
        {[-0.2, 0, 0.2, 0.4, 0.6].map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke={g === 0 ? '#64748b' : '#1e293b'} strokeWidth="1" />
            <text x={L - 6} y={y(g) + 3} textAnchor="end" fill="#94a3b8" fontSize="9">{g}</text>
          </g>
        ))}
        <path d={path('ndvi')} fill="none" stroke="#10b981" strokeWidth="2.4" />
        <path d={path('ndmi')} fill="none" stroke="#38bdf8" strokeWidth="2.4" />
        {points.map((p, i) => (
          <g key={p.month}>
            <circle cx={x(i)} cy={y(p.ndvi)} r="3" fill="#10b981"><title>{`${p.month}: NDVI ${p.ndvi}`}</title></circle>
            <circle cx={x(i)} cy={y(p.ndmi)} r="3" fill="#38bdf8"><title>{`${p.month}: NDMI ${p.ndmi}`}</title></circle>
            {i % 2 === 0 && <text x={x(i)} y={H - 7} textAnchor="middle" fill="#94a3b8" fontSize="8.5">{p.month.slice(2)}</text>}
          </g>
        ))}
      </svg>
    </div>
  );
}
