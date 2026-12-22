import type { AISuggestion } from '../types';

export type AIAnalysisResult =
  | {
      available: true;
      suggestion: AISuggestion;
    }
  | {
      available: false;
      message: string;
    };

const FALLBACK_MESSAGE =
  'AI image classification is currently unavailable. Please select the complaint category manually.';

export async function analyzeComplaintImage(params: {
  imageDataUrl: string;
  title?: string;
  location?: string;
}): Promise<AIAnalysisResult> {
  try {
    const response = await fetch('/api/analyze-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    const data = (await response.json()) as {
      available?: boolean;
      suggestion?: AISuggestion;
      message?: string;
    };

    if (!response.ok || !data.available || !data.suggestion) {
      return {
        available: false,
        message: data.message || FALLBACK_MESSAGE,
      };
    }

    return {
      available: true,
      suggestion: data.suggestion,
    };
  } catch {
    return {
      available: false,
      message: FALLBACK_MESSAGE,
    };
  }
}
