import { imageUrl } from './api';

const f = (x, d = 2) => (x == null ? '-' : Number(x).toFixed(d));

export default function Results({ analysis }) {
  if (!analysis) return null;
  const { status, report, id } = analysis;

  if (status === 'pending' || status === 'running') {
    return <div className="card">Analysis {status}... (about 30 seconds)</div>;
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
      <img src={imageUrl(id)} alt="NDVI and NDMI maps" />
    </div>
  );
}
