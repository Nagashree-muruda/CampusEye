import { CheckCircle2, Clock, Wrench } from 'lucide-react';
import type { ComplaintSeverity, ComplaintStatus, PriorityLabel } from '../types';
import { getSeverityAccent, getStatusAccent } from '../utils/formatters';

export function StatusLabel({ status }: { status: ComplaintStatus }) {
  const Icon =
    status === 'Resolved' ? CheckCircle2 : status === 'In Progress' ? Wrench : Clock;
  const classes = getStatusAccent(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}

export function SeverityLabel({
  severity,
  score,
}: {
  severity: ComplaintSeverity | PriorityLabel;
  score?: number;
}) {
  const classes = getSeverityAccent(severity);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums ${classes}`}
    >
      {severity}
      {typeof score === 'number' ? <span className="font-mono">({score}/100)</span> : null}
    </span>
  );
}
