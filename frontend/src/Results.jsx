import { imageUrl, reportUrl } from './api';

const f = (x, d = 2) => (x == null ? '-' : Number(x).toFixed(d));

const LABELS = {
  ph: 'pH',
  clay_pct: 'clay',
  sand_pct: 'sand',
  temp_mean_c: 'mean temp',
  temp_max_mean_c: 'max temp',
};
const COLORS = {
  High: '#22c55e',
  Moderate: '#eab308',
  Marginal: '#f97316',
  Unsuitable: '#ef4444',
};

function Soil({ soil, error }) {
  if (!soil) {
    return (
      <div className="muted">
        Soil data unavailable{error ? `: ${error}` : ''}. Crop ranking skipped.
      </div>
    );
  }
  return (
    <>
      <h3>Soil (0-30 cm)</h3>
      <table>
        <tbody>
          <tr><td>pH</td><td>{f(soil.ph, 1)}</td></tr>
          <tr><td>Clay / Sand / Silt</td>
              <td>{f(soil.clay_pct, 0)} / {f(soil.sand_pct, 0)} / {f(soil.silt_pct, 0)} %</td></tr>
          <tr><td>Organic carbon</td><td>{f(soil.soc_g_kg, 1)} g/kg</td></tr>
          <tr><td>Nitrogen</td><td>{f(soil.nitrogen_g_kg, 2)} g/kg</td></tr>
          <tr><td>CEC</td><td>{f(soil.cec_cmol_kg, 1)} cmol/kg</td></tr>
        </tbody>
      </table>
    </>
  );
}

function Crops({ crops, treatments }) {
  if (!crops?.length) return null;
  return (
    <>
      <h3>Crop suitability</h3>
      <ul className="crops">
        {crops.map((c) => (
          <li key={c.crop}>
            <div className="crop-head">
              <span>{c.crop}</span>
              <span>{f(c.score, 0)} · {c.class}</span>
            </div>
            <div className="bar">
              <div style={{ width: `${c.score}%`, background: COLORS[c.class] }} />
            </div>
            {c.limiting_factor && (
              <small>
                Limited by {LABELS[c.limiting_factor] ?? c.limiting_factor} ({f(c.limiting_value, 1)})
              </small>
            )}
            {(treatments?.[c.crop] ?? []).length > 0 && (
              <details className="tx">
                <summary>What to do ({treatments[c.crop].length})</summary>
                {treatments[c.crop].map((t) => (
                  <div key={t.factor} className="tx-item">
                    <b>{LABELS[t.factor] ?? t.factor}</b> {t.direction} · {t.severity}
                    <ul>{t.actions.map((a) => <li key={a}>{a}</li>)}</ul>
                  </div>
                ))}
              </details>
            )}
          </li>
        ))}
      </ul>
      <div className="muted">Starter crop thresholds, pending agronomist calibration.</div>
    </>
  );
}

export default function Results({ analysis }) {
  if (!analysis) return null;
  const { status, report, id } = analysis;

  if (status === 'pending' || status === 'running') {
    return <div className="card">Analysis {status}... (about 1 minute)</div>;
  }
  if (status === 'failed') {
    return <div className="card err">Failed: {report?.error}</div>;
  }

  const { ndvi, ndmi, climate } = report;
  return (
    <div className="card">
      <div className="muted">
        Scene {report.date} · cloud {f(report.cloud_cover, 1)}%
      </div>
      <table>
        <tbody>
          <tr><td>NDVI mean</td><td>{f(ndvi.mean)}</td></tr>
          <tr><td>Sparse vegetation (NDVI &lt; 0.3)</td><td>{f(ndvi.pct_below_threshold, 1)}%</td></tr>
          <tr><td>NDMI mean</td><td>{f(ndmi.mean)}</td></tr>
          <tr><td>Water stress (NDMI &lt; 0)</td><td>{f(ndmi.pct_below_threshold, 1)}%</td></tr>
          <tr><td>Rain ({climate.days} days)</td><td>{f(climate.rain_total_mm, 1)} mm</td></tr>
          <tr><td>Temp mean / max</td><td>{f(climate.temp_mean_c, 1)} / {f(climate.temp_max_c, 1)} °C</td></tr>
          <tr><td>Humidity</td><td>{f(climate.humidity_mean_pct, 0)}%</td></tr>
        </tbody>
      </table>
      <Soil soil={report.soil} error={report.soil_error} />
      <Advice warnings={report.soil_warnings} fertility={report.soil_fertility} />
      <Crops crops={report.crops} treatments={report.treatments} />
      <a className="btn" href={reportUrl(id)}>Download PDF report</a>
      <img src={imageUrl(id)} alt="NDVI and NDMI maps" />
    </div>
  );
}

const FERT = { soc_g_kg: 'Organic carbon', nitrogen_g_kg: 'Nitrogen', cec_cmol_kg: 'CEC' };

function Advice({ warnings, fertility }) {
  if (!warnings?.length && !fertility?.length) return null;
  return (
    <>
      {warnings?.map((w) => <div key={w} className="note">{w}</div>)}
      {fertility?.map((x) => (
        <div key={x.property} className="muted">
          {FERT[x.property] ?? x.property} is {x.level} ({f(x.value, 2)}). {x.actions[0]}.
        </div>
      ))}
    </>
  );
}
