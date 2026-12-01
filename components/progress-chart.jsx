import { buildWeightChart } from '@/lib/clients';

/**
 * @param {{ progress: import('@/lib/clients').ProgressEntry[] }} props
 */
export function ProgressChart({ progress }) {
  const chart = buildWeightChart(progress);
  if (chart.points.length === 0) return null;
  return (
    <svg
      role="img"
      aria-label="Weight over time"
      viewBox={`0 0 ${chart.width} ${chart.height}`}
      className="h-40 w-full text-primary"
    >
      <polyline fill="none" stroke="#1b6b45" strokeWidth="2" points={chart.line} />
      {chart.points.map((point, index) => (
        <circle key={`${point.date}-${index}`} cx={point.x} cy={point.y} r="3.5" fill="#1b6b45" />
      ))}
    </svg>
  );
}
