import { PrintDocumentButton } from "@/components/finance/print-document-button";
import { WellnessProgressCharts } from "@/components/wellness/progress-charts";
import type { WellnessTrackingSeries } from "@/lib/wellness/tracking";

type CheckInRow = {
  id: string;
  createdAt: Date;
  progressPercent: number;
  adherencePercent: number | null;
  energyScore: number | null;
  note: string | null;
  coachFeedback: string | null;
  doctorFeedback: string | null;
  recordedBy: { name: string } | null;
};

type TransformationReportProps = {
  backHref: string;
  participantName: string;
  participantContact: string;
  programName: string;
  status: string;
  progressPercent: number;
  goal: string | null;
  enrolledAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  currentMilestone: string | null;
  series: WellnessTrackingSeries;
  checkIns: CheckInRow[];
  beforeImageUrl: string | null;
  afterImageUrl: string | null;
};

function date(value: Date | null): string {
  return value ? value.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" }) : "—";
}

function latestValue(points: Array<{ value: number }>, digits = 1): string {
  const value = points.at(-1)?.value;
  return value === undefined ? "—" : value.toFixed(digits);
}

function delta(points: Array<{ value: number }>, digits = 1): string {
  if (points.length < 2) return "—";
  const first = points[0]!.value;
  const last = points.at(-1)!.value;
  const value = last - first;
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(digits)}`;
}

export function WellnessTransformationReport({
  backHref,
  participantName,
  participantContact,
  programName,
  status,
  progressPercent,
  goal,
  enrolledAt,
  startedAt,
  completedAt,
  currentMilestone,
  series,
  checkIns,
  beforeImageUrl,
  afterImageUrl,
}: TransformationReportProps) {
  const latestBp = series.bloodPressure.at(-1);
  const firstBp = series.bloodPressure[0];

  return (
    <main className="wellness-report-shell">
      <div className="wellness-report-toolbar invoice-print-toolbar">
        <a className="ui-button ui-button-quiet" href={backHref}>Back</a>
        <PrintDocumentButton label="Print / Save PDF" />
      </div>

      <article className="wellness-transformation-report">
        <header className="wellness-report-header">
          <div>
            <span className="page-eyebrow">Holy Life · Transformation report</span>
            <h1>{programName}</h1>
            <p>{participantName} · {participantContact}</p>
          </div>
          <div className="wellness-report-status">
            <span>Status</span>
            <strong>{status}</strong>
            <span>Progress</span>
            <strong>{progressPercent}%</strong>
          </div>
        </header>

        <section className="wellness-report-summary-grid">
          <div><span>Enrolled</span><strong>{date(enrolledAt)}</strong></div>
          <div><span>Started</span><strong>{date(startedAt)}</strong></div>
          <div><span>Completed</span><strong>{date(completedAt)}</strong></div>
          <div><span>Milestone</span><strong>{currentMilestone ?? "—"}</strong></div>
          <div className="wide"><span>Goal</span><strong>{goal ?? "—"}</strong></div>
        </section>

        <section className="wellness-report-kpis">
          <div><span>Latest weight</span><strong>{latestValue(series.weight)} kg</strong><small>Change {delta(series.weight)} kg</small></div>
          <div><span>Latest BMI</span><strong>{latestValue(series.bmi, 2)}</strong><small>Change {delta(series.bmi, 2)}</small></div>
          <div><span>Latest BP</span><strong>{latestBp ? `${latestBp.systolic}/${latestBp.diastolic}` : "—"}</strong><small>{firstBp && latestBp ? `From ${firstBp.systolic}/${firstBp.diastolic}` : "No comparison yet"}</small></div>
          <div><span>Latest glucose</span><strong>{latestValue(series.bloodGlucose)} mg/dL</strong><small>Change {delta(series.bloodGlucose)} mg/dL</small></div>
        </section>

        <section className="wellness-report-section">
          <h2>Health progress</h2>
          <WellnessProgressCharts series={series} />
        </section>

        <section className="wellness-report-section">
          <h2>Before / after</h2>
          <div className="wellness-transformation-pair">
            <figure>
              <figcaption>Before</figcaption>
              {beforeImageUrl ? (
                // Private authenticated route; Next Image optimization must not bypass the viewer session.
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={`${participantName} before transformation`} src={beforeImageUrl} />
              ) : <div className="wellness-transformation-empty">No before image</div>}
            </figure>
            <figure>
              <figcaption>After</figcaption>
              {afterImageUrl ? (
                // Private authenticated route; Next Image optimization must not bypass the viewer session.
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={`${participantName} after transformation`} src={afterImageUrl} />
              ) : <div className="wellness-transformation-empty">No after image</div>}
            </figure>
          </div>
        </section>

        <section className="wellness-report-section">
          <h2>Weekly progress & feedback</h2>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Progress</th><th>Progress note</th><th>Coach feedback</th><th>Doctor feedback</th></tr></thead>
              <tbody>
                {checkIns.map((checkIn) => (
                  <tr key={checkIn.id}>
                    <td><strong>{checkIn.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</strong><span>{checkIn.recordedBy?.name ?? "Holy Life team"}</span></td>
                    <td>{checkIn.progressPercent}%{checkIn.adherencePercent !== null ? <span>Adherence {checkIn.adherencePercent}%</span> : null}{checkIn.energyScore !== null ? <span>Energy {checkIn.energyScore}/5</span> : null}</td>
                    <td>{checkIn.note ?? "—"}</td>
                    <td>{checkIn.coachFeedback ?? "—"}</td>
                    <td>{checkIn.doctorFeedback ?? "—"}</td>
                  </tr>
                ))}
                {!checkIns.length ? <tr><td colSpan={5}>No weekly check-ins recorded yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="wellness-report-footer">
          <span>Holy Life · Health, Fitness & Wellness Integrated Platform</span>
          <span>Generated {new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</span>
        </footer>
      </article>
    </main>
  );
}
