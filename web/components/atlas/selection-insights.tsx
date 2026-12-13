'use client';

import {metrics, normalized, type Measurement} from '@/lib/health';
import {rangeStatus, statusColor, statusLabel, type OrganStatus, type Signal} from '@/lib/organ';

type MetricRow = {
 id: string;
 name: string;
 unit: string;
 latest: number;
 delta?: number;
 low: number;
 high: number;
 status: OrganStatus;
 date: string;
 series: Measurement[];
};

const shortStatus: Record<OrganStatus, string> = {
 good: 'In band',
 watch: 'Near edge',
 attention: 'Outside',
 unknown: 'No data',
};

function Sparkline({series, low, high, color}: {series: Measurement[]; low: number; high: number; color: string}) {
 const values = series.map(s => s.value);
 const min = Math.min(...values, low);
 const max = Math.max(...values, high);
 const span = max - min || 1;
 const w = 112, h = 30, pad = 4;
 const yOf = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);
 const bandTop = yOf(high), bandHeight = Math.max(2, yOf(low) - bandTop);
 const pts = series.map((s, i) => {
  const x = series.length === 1 ? w / 2 : pad + (i / (series.length - 1)) * (w - pad * 2);
  return `${x.toFixed(1)},${yOf(s.value).toFixed(1)}`;
 });
 const last = pts[pts.length - 1].split(',');
 return (
  <svg className="mini-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
   <rect x={0} y={bandTop} width={w} height={bandHeight} fill="#5e9c8618" rx={2} />
   {series.length > 1 ? (
    <polyline fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" points={pts.join(' ')} />
   ) : (
    <line x1={pad} y1={last[1]} x2={w - pad} y2={last[1]} stroke={color} strokeWidth={1.25} strokeDasharray="3 3" />
   )}
   <circle cx={last[0]} cy={last[1]} r={2.8} fill={color} />
  </svg>
 );
}

/** Compact trend sparklines and health-insights table for the selected organ, system, or structure. */
export default function SelectionInsights({
 metricIds,
 measurements,
 signals,
 onSelectMetric,
}: {
 metricIds: string[];
 measurements: Measurement[];
 signals: Signal[];
 onSelectMetric: (metric: string) => void;
}) {
 const uniqueIds = [...new Set(metricIds)].filter(id => metrics[id]);
 const rows: MetricRow[] = [];

 for (const id of uniqueIds) {
  const def = metrics[id];
  const series = measurements
   .filter(m => m.metric === id)
   .map(normalized)
   .sort((a, b) => a.date.localeCompare(b.date));
  const latestItem = series.at(-1);
  if (!latestItem) continue;
  const sig = signals.find(s => s.metric === id);
  const low = sig?.low ?? latestItem.low ?? def.typical[0];
  const high = sig?.high ?? latestItem.high ?? def.typical[1];
  const status = sig?.status ?? rangeStatus(latestItem.value, low, high);
  const firstItem = series[0];
  const delta = series.length > 1 ? latestItem.value - firstItem.value : undefined;
  rows.push({
   id,
   name: def.name,
   unit: latestItem.unit || def.unit,
   latest: latestItem.value,
   delta,
   low,
   high,
   status,
   date: latestItem.date,
   series,
  });
 }

 if (!rows.length) {
  return <p className="fine">No report trends or lab insights for this structure yet.</p>;
 }

 return (
  <div className="selection-insights">
   <div className="insights-block">
    <span className="window-eyebrow">REPORT TRENDS</span>
    <div className="mini-trends">
     {rows.map(r => (
      <button key={r.id} className="mini-trend" onClick={() => onSelectMetric(r.id)} title={`${r.name} · ${statusLabel[r.status]}`}>
       <div className="mini-trend-head">
        <span>{r.name}</span>
        <strong>
         {Number(r.latest.toFixed(2))} <small>{r.unit}</small>
        </strong>
       </div>
       <Sparkline series={r.series} low={r.low} high={r.high} color={statusColor[r.status]} />
       <div className="mini-trend-foot">
        <span>{r.series.length} {r.series.length === 1 ? 'point' : 'pts'}</span>
        {r.delta !== undefined && (
         <em>
          {r.delta > 0 ? '+' : ''}
          {Number(r.delta.toFixed(2))}
         </em>
        )}
       </div>
      </button>
     ))}
    </div>
   </div>

   <div className="insights-block">
    <span className="window-eyebrow">HEALTH INSIGHTS</span>
    <table className="insights-table">
     <thead>
      <tr>
       <th scope="col">Metric</th>
       <th scope="col">Latest</th>
       <th scope="col">Band</th>
       <th scope="col">Status</th>
      </tr>
     </thead>
     <tbody>
      {rows.map(r => (
       <tr
        key={r.id}
        title={`${r.date || 'Report'} · Click for details`}
       >
        <td>
         <button
          type="button"
          className="insight-row-btn"
          onClick={() => onSelectMetric(r.id)}
         >
          {r.name}
         </button>
        </td>
        <td>
         {Number(r.latest.toFixed(2))} <small>{r.unit}</small>
        </td>
        <td>
         {r.low}–{r.high}
        </td>
        <td>
         <span className="insight-pill" data-status={r.status}>
          <i style={{background: statusColor[r.status]}} />
          {shortStatus[r.status]}
         </span>
        </td>
       </tr>
      ))}
     </tbody>
    </table>
   </div>
  </div>
 );
}
