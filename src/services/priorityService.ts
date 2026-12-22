import type {
  ComplaintSeverity,
  PriorityBreakdown,
  PriorityLabel,
} from '../types';

const SEVERITY_POINTS: Record<ComplaintSeverity, number> = {
  Low: 10,
  Medium: 30,
  High: 60,
  Critical: 80,
};

export function getPriorityLabel(score: number): PriorityLabel {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

export function calculatePriorityScore(
  severity: ComplaintSeverity,
  similarReportCount: number
): PriorityBreakdown {
  const safeSimilarCount = Math.max(0, Math.floor(similarReportCount));
  const severityPoints = SEVERITY_POINTS[severity];
  const duplicatePoints = Math.min(20, safeSimilarCount * 5);
  const score = Math.min(100, severityPoints + duplicatePoints);
  const label = getPriorityLabel(score);

  const explanation =
    safeSimilarCount > 0
      ? `Base severity "${severity}" (+${severityPoints}) plus ${safeSimilarCount} similar report${
          safeSimilarCount === 1 ? '' : 's'
        } (+${duplicatePoints}, capped at +20) = ${score}/100 (${label}).`
      : `Base severity "${severity}" (+${severityPoints}) with 0 similar reports (+0) = ${score}/100 (${label}).`;

  return {
    score,
    label,
    severityPoints,
    duplicatePoints,
    similarReportCount: safeSimilarCount,
    explanation,
  };
}
