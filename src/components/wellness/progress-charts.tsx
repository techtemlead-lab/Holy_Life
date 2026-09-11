import type { WellnessBloodPressurePoint, WellnessMetricPoint, WellnessTrackingSeries } from "@/lib/wellness/tracking";

type ChartPoint = { label: string; value: number };

type LineChartProps = {
  title: string;
  unit: string;
  points: ChartPoint[];
  emptyText?: string;
};

const WIDTH = 640;
const HEIGHT = 210;
const PAD_X = 34;
const PAD_Y = 26;

function dateLabel(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function pointCoordinates(points: ChartPoint[]) {
  if (!points.length) return { polyline: "", min: 0, max: 0 };
  const values = points.map((point) => point.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const usableWidth = WIDTH - PAD_X * 2;
  const usableHeight = HEIGHT - PAD_Y * 2;
  const polyline = points.map((point, index) => {
    const x = PAD_X + (points.length === 1 ? usableWidth / 2 : (index / (points.length - 1)) * usableWidth);
    const y = PAD_Y + ((max - point.value) / (max - min)) * usableHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return { polyline, min, max };
}

function LineChart({ title, unit, points, emptyText = "Not enough measurements yet." }: LineChartProps) {
  if (!points.length) {
    return (
      <article className="wellness-chart-card">
        <div className="wellness-chart-heading"><h3>{title}</h3><span>{unit}</span></div>
        <p className="muted-copy">{emptyText}</p>
      </article>
    );
  }

  const { polyline, min, max } = pointCoordinates(points);
  const first = points[0]!;
  const latest = points.at(-1)!;

  return (
    <article className="wellness-chart-card">
      <div className="wellness-chart-heading">
        <div><h3>{title}</h3><p>{first.label} → {latest.label}</p></div>
        <strong>{latest.value.toFixed(title === "BMI" ? 2 : 1)} {unit}</strong>
      </div>
      <svg aria-label={`${title} progress chart`} className="wellness-line-chart" role="img" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <line className="wellness-chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={PAD_Y} y2={PAD_Y} />
        <line className="wellness-chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={HEIGHT - PAD_Y} y2={HEIGHT - PAD_Y} />
        <polyline className="wellness-chart-line" fill="none" points={polyline} />
        {points.map((point, index) => {
          const coordinates = polyline.split(" ")[index]!.split(",").map(Number);
          return <circle className="wellness-chart-dot" cx={coordinates[0]} cy={coordinates[1]} key={`${point.label}-${index}`} r="4" />;
        })}
        <text className="wellness-chart-label" x={PAD_X} y={18}>{max.toFixed(1)}</text>
        <text className="wellness-chart-label" x={PAD_X} y={HEIGHT - 7}>{min.toFixed(1)}</text>
      </svg>
    </article>
  );
}

function BloodPressureChart({ points }: { points: WellnessBloodPressurePoint[] }) {
  if (!points.length) {
    return (
      <article className="wellness-chart-card">
        <div className="wellness-chart-heading"><h3>Blood pressure</h3><span>mmHg</span></div>
        <p className="muted-copy">No complete blood-pressure measurements yet.</p>
      </article>
    );
  }

  const merged: ChartPoint[] = points.flatMap((point) => [
    { label: dateLabel(point.recordedAt), value: point.systolic },
    { label: dateLabel(point.recordedAt), value: point.diastolic },
  ]);
  const values = merged.map((point) => point.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }
  const usableWidth = WIDTH - PAD_X * 2;
  const usableHeight = HEIGHT - PAD_Y * 2;
  const toPolyline = (pick: (point: WellnessBloodPressurePoint) => number) => points.map((point, index) => {
    const x = PAD_X + (points.length === 1 ? usableWidth / 2 : (index / (points.length - 1)) * usableWidth);
    const value = pick(point);
    const y = PAD_Y + ((max - value) / (max - min)) * usableHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  const latest = points.at(-1)!;
  return (
    <article className="wellness-chart-card">
      <div className="wellness-chart-heading">
        <div><h3>Blood pressure</h3><p>Systolic / diastolic</p></div>
        <strong>{latest.systolic}/{latest.diastolic} mmHg</strong>
      </div>
      <svg aria-label="Blood pressure progress chart" className="wellness-line-chart" role="img" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <line className="wellness-chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={PAD_Y} y2={PAD_Y} />
        <line className="wellness-chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={HEIGHT - PAD_Y} y2={HEIGHT - PAD_Y} />
        <polyline className="wellness-chart-line wellness-chart-line-secondary" fill="none" points={toPolyline((point) => point.diastolic)} />
        <polyline className="wellness-chart-line" fill="none" points={toPolyline((point) => point.systolic)} />
        <text className="wellness-chart-label" x={PAD_X} y={18}>{max.toFixed(0)}</text>
        <text className="wellness-chart-label" x={PAD_X} y={HEIGHT - 7}>{min.toFixed(0)}</text>
      </svg>
      <div className="wellness-chart-legend"><span><i className="wellness-chart-key" />Systolic</span><span><i className="wellness-chart-key secondary" />Diastolic</span></div>
    </article>
  );
}

function metricPoints(points: WellnessMetricPoint[]): ChartPoint[] {
  return points.map((point) => ({ label: dateLabel(point.recordedAt), value: point.value }));
}

export function WellnessProgressCharts({ series }: { series: WellnessTrackingSeries }) {
  return (
    <div className="wellness-chart-grid">
      <LineChart points={metricPoints(series.weight)} title="Weight" unit="kg" />
      <LineChart points={metricPoints(series.bmi)} title="BMI" unit="" />
      <BloodPressureChart points={series.bloodPressure} />
      <LineChart points={metricPoints(series.bloodGlucose)} title="Blood glucose" unit="mg/dL" />
    </div>
  );
}
