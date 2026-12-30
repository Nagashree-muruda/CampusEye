import {
  FIELD_LIMITS,
  type ComplaintCategory,
  type ComplaintSummary,
  type DuplicateMatch,
} from '../types';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where',
  'while', 'of', 'at', 'by', 'for', 'with', 'about', 'against', 'between',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to',
  'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again',
  'further', 'once', 'here', 'there', 'all', 'any', 'both', 'each', 'few',
  'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
  'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just', 'don',
  'should', 'now', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have',
  'has', 'had', 'having', 'do', 'does', 'did', 'doing', 'this', 'that', 'these',
  'those', 'it', 'its', 'near', 'around', 'please', 'fix', 'issue', 'problem',
  'campus', 'area', 'since', 'days', 'day', 'causing', 'very', 'much',
]);

function normalizeToken(token: string): string {
  let word = token.toLowerCase().trim();
  if (word.length > 4 && word.endsWith('ing')) {
    word = word.slice(0, -3);
  } else if (word.length > 3 && word.endsWith('ed')) {
    word = word.slice(0, -2);
  } else if (word.length > 3 && word.endsWith('es')) {
    word = word.slice(0, -2);
  } else if (word.length > 3 && word.endsWith('s')) {
    word = word.slice(0, -1);
  }
  return word;
}

export function tokenizeText(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token))
    .map(normalizeToken)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));

  return cleaned;
}

function normalizeLocation(loc: string): string {
  return loc
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildTermFrequency(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  const total = tokens.length || 1;
  for (const [term, count] of tf.entries()) {
    tf.set(term, count / total);
  }
  return tf;
}

function computeCosineSimilarity(
  vecA: Map<string, number>,
  vecB: Map<string, number>
): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const [term, valA] of vecA.entries()) {
    magA += valA * valA;
    const valB = vecB.get(term);
    if (valB !== undefined) {
      dot += valA * valB;
    }
  }

  for (const valB of vecB.values()) {
    magB += valB * valB;
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  return dot / denom;
}

export interface DuplicateCandidateInput {
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
}

export function detectDuplicateComplaints(
  candidate: DuplicateCandidateInput,
  existingSummaries: ComplaintSummary[],
  thresholdPercent: number = FIELD_LIMITS.DEFAULT_DUPLICATE_THRESHOLD
): DuplicateMatch[] {
  if (!existingSummaries.length) return [];

  // Repeat title & location tokens slightly to reflect higher structural salience
  const buildTokens = (title: string, description: string, location: string) =>
    tokenizeText(`${title} ${title} ${description} ${location}`);

  const candidateTokens = buildTokens(
    candidate.title,
    candidate.description,
    candidate.location
  );
  if (candidateTokens.length === 0) return [];

  // Prioritize same-category and same-location records first during inspection
  const candidateLocNorm = normalizeLocation(candidate.location);
  const corpusTokens: string[][] = [
    candidateTokens,
    ...existingSummaries.map((item) =>
      buildTokens(item.title, item.description, item.location)
    ),
  ];

  // Compute IDF across corpus
  const docCount = corpusTokens.length;
  const docFreq = new Map<string, number>();
  for (const tokens of corpusTokens) {
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const toTfIdfVector = (tokens: string[]): Map<string, number> => {
    const tf = buildTermFrequency(tokens);
    const vec = new Map<string, number>();
    for (const [term, tfVal] of tf.entries()) {
      const df = docFreq.get(term) ?? 1;
      const idf = Math.log((docCount + 1) / (df + 1)) + 1;
      vec.set(term, tfVal * idf);
    }
    return vec;
  };

  const candidateVec = toTfIdfVector(candidateTokens);

  const scored: DuplicateMatch[] = [];
  for (let i = 0; i < existingSummaries.length; i++) {
    const item = existingSummaries[i];
    const itemTokens = corpusTokens[i + 1];
    if (itemTokens.length === 0) continue;

    const itemVec = toTfIdfVector(itemTokens);
    const baseCosine = computeCosineSimilarity(candidateVec, itemVec);

    const itemLocNorm = normalizeLocation(item.location);
    const sameCategory = item.category === candidate.category;
    const sameLocation =
      candidateLocNorm.length > 0 &&
      itemLocNorm.length > 0 &&
      (itemLocNorm === candidateLocNorm ||
        itemLocNorm.includes(candidateLocNorm) ||
        candidateLocNorm.includes(itemLocNorm));

    // Contextual boost only when meaningful textual overlap exists
    let adjustedScore = baseCosine;
    if (baseCosine >= 0.25 && sameCategory && sameLocation) {
      adjustedScore = Math.min(1, baseCosine + 0.22);
    } else if (baseCosine >= 0.35 && (sameCategory || sameLocation)) {
      adjustedScore = Math.min(1, baseCosine + 0.1);
    }

    const similarityPercent = Math.round(adjustedScore * 100);
    if (similarityPercent >= thresholdPercent) {
      scored.push({
        complaintId: item.complaintId,
        docId: item.id,
        similarity: similarityPercent,
        status: item.status,
        location: item.location,
        title: item.title,
        upvoteCount: item.upvoteCount ?? 0,
      });
    }
  }

  return scored
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, FIELD_LIMITS.MAX_DUPLICATE_MATCHES);
}
