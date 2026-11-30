async function j(r) {
  if (!r.ok) {
    let msg = `${r.status} ${r.statusText}`;
    try {
      const d = (await r.json()).detail;
      msg = typeof d === 'string' ? d : d?.[0]?.msg ?? msg;
    } catch {}
    throw new Error(msg);
  }
  return r.status === 204 ? null : r.json();
}

const post = (url, body) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then(j);

export const listPlots = () => fetch('/api/plots').then(j);
export const createPlot = (name, geometry) => post('/api/plots', { name, geometry });
export const deletePlot = (id) => fetch(`/api/plots/${id}`, { method: 'DELETE' }).then(j);
export const startAnalysis = (id, body) => post(`/api/plots/${id}/analyses`, body);
export const listAnalyses = (id) => fetch(`/api/plots/${id}/analyses`).then(j);
export const imageUrl = (id) => `/api/analyses/${id}/image`;
export const reportUrl = (id) => `/api/analyses/${id}/report.pdf`;
