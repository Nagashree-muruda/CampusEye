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
  similarReportCount: number,
  upvoteCount = 0
): PriorityBreakdown {
  const safeSimilarCount = Math.max(0, Math.floor(similarReportCount));
  const safeUpvoteCount = Math.max(0, Math.floor(upvoteCount));
  const severityPoints = SEVERITY_POINTS[severity];
  const duplicatePoints = Math.min(20, safeSimilarCount * 5);
  const upvotePoints = Math.min(25, safeUpvoteCount * 5);
  const score = Math.min(100, severityPoints + duplicatePoints + upvotePoints);
  const label = getPriorityLabel(score);

  const parts: string[] = [`Base severity "${severity}" (+${severityPoints})`];
  if (safeSimilarCount > 0) {
    parts.push(
      `${safeSimilarCount} similar report${safeSimilarCount === 1 ? '' : 's'} (+${duplicatePoints}, max +20)`
    );
  } else {
    parts.push('0 similar reports (+0)');
  }
  if (safeUpvoteCount > 0) {
    parts.push(
      `${safeUpvoteCount} Me Too upvote${safeUpvoteCount === 1 ? '' : 's'} (+${upvotePoints}, max +25)`
    );
  }

  return {
    score,
    label,
    severityPoints,
    duplicatePoints,
    upvotePoints,
    similarReportCount: safeSimilarCount,
    upvoteCount: safeUpvoteCount,
    explanation: `${parts.join(' + ')} = ${score}/100 (${label}).`,
  };
}
