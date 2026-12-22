import { FIELD_LIMITS } from '../types';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export interface CompressedImageResult {
  dataUrl: string;
  byteSize: number;
  originalSize: number;
  width: number;
  height: number;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('The selected file could not be decoded as a valid image.'));
    };
    img.src = objectUrl;
  });
}

function renderJpegAtScale(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): { dataUrl: string; byteSize: number; width: number; height: number } {
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable for image compression.');
  }

  // Paint a clean white background so transparent PNG/WEBP converts cleanly to JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
    throw new Error('Failed to encode compressed JPEG image.');
  }
  const byteSize = estimateBase64Bytes(dataUrl);
  return { dataUrl, byteSize, width, height };
}

export async function compressComplaintImage(file: File): Promise<CompressedImageResult> {
  const normalizedType = file.type.toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(normalizedType) && !ALLOWED_EXTENSIONS.test(file.name)) {
    throw new Error('Unsupported file format. Only JPG, JPEG, PNG, and WEBP images are accepted.');
  }

  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }

  const img = await loadImageFromFile(file);

  const dimensionSteps = [1280, 1024, 840, 680, 540];
  const qualitySteps = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];

  type Candidate = { dataUrl: string; byteSize: number; width: number; height: number };
  let bestCandidate: Candidate | undefined;

  for (const maxDim of dimensionSteps) {
    for (const quality of qualitySteps) {
      const attempt = renderJpegAtScale(img, maxDim, quality);
      if (
        attempt.byteSize >= FIELD_LIMITS.TARGET_MIN_IMAGE_BYTES &&
        attempt.byteSize <= FIELD_LIMITS.TARGET_MAX_IMAGE_BYTES
      ) {
        return {
          dataUrl: attempt.dataUrl,
          byteSize: attempt.byteSize,
          width: attempt.width,
          height: attempt.height,
          originalSize: file.size,
        };
      }

      if (attempt.byteSize <= FIELD_LIMITS.MAX_IMAGE_BYTES) {
        if (maxDim === dimensionSteps[0] && quality === qualitySteps[0]) {
          return {
            dataUrl: attempt.dataUrl,
            byteSize: attempt.byteSize,
            width: attempt.width,
            height: attempt.height,
            originalSize: file.size,
          };
        }
        if (!bestCandidate || attempt.byteSize > bestCandidate.byteSize) {
          bestCandidate = attempt;
        }
      }
    }

    if (bestCandidate) {
      return {
        dataUrl: bestCandidate.dataUrl,
        byteSize: bestCandidate.byteSize,
        width: bestCandidate.width,
        height: bestCandidate.height,
        originalSize: file.size,
      };
    }
  }

  throw new Error(
    'Unable to compress image below the 300 KB limit. Please upload a smaller or lower-resolution photo.'
  );
}
