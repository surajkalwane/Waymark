import type { ExtractedImageLink } from '../types/bookmark';
import { validateAndPrepareUrl } from './urlUtils';

export const SUPPORTED_IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);
export const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB raw upload cap before resize
export const MAX_ENCODED_IMAGE_BYTES = 4_200_000;

export interface PreparedImageScan {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  base64Data: string;
  previewDataUrl: string;
  fileName: string;
  width?: number;
  height?: number;
}

export interface AnnotatedExtractedImageLink extends ExtractedImageLink {
  normalizedUrl: string;
  alreadySaved: boolean;
}

export function isSupportedImageFile(file: { type?: string; name?: string }): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) {
    // Allow common raster formats (including heic/bmp/avif which canvas converts to jpeg)
    return mime !== 'image/svg+xml';
  }
  const ext = (file.name || '').split('.').pop()?.toLowerCase() || '';
  return SUPPORTED_IMAGE_EXTENSIONS.has(ext);
}

export function parseDataUrlImage(dataUrl: string): {
  mimeType: string;
  base64Data: string;
} | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2].replace(/\s+/g, '');
  if (!base64Data) return null;
  return { mimeType, base64Data };
}

export function mergeExtractedLinksWithLibrary(
  links: ExtractedImageLink[],
  existingNormalizedUrls?: Set<string>
): AnnotatedExtractedImageLink[] {
  const seen = new Set<string>();
  const out: AnnotatedExtractedImageLink[] = [];

  for (const link of links) {
    const checked = validateAndPrepareUrl(link.url);
    if (!checked.valid) continue;
    if (seen.has(checked.normalizedUrl)) continue;
    seen.add(checked.normalizedUrl);

    out.push({
      ...link,
      url: checked.url,
      domain: checked.domain,
      normalizedUrl: checked.normalizedUrl,
      alreadySaved: Boolean(existingNormalizedUrls?.has(checked.normalizedUrl)),
    });
  }

  return out;
}

export function extractClipboardImageFile(clipboardData: DataTransfer | null): File | null {
  if (!clipboardData) return null;

  if (clipboardData.files && clipboardData.files.length > 0) {
    for (let i = 0; i < clipboardData.files.length; i += 1) {
      const file = clipboardData.files[i];
      if (file && isSupportedImageFile(file)) {
        return file;
      }
    }
  }

  if (clipboardData.items) {
    for (let i = 0; i < clipboardData.items.length; i += 1) {
      const item = clipboardData.items[i];
      if (item.kind === 'file' && item.type.startsWith('image/') && item.type !== 'image/svg+xml') {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }

  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file.'));
    img.src = src;
  });
}

/**
 * Validates, resizes (preserving crisp text legibility up to 1600px), and encodes
 * any photo or screenshot into a fast upload payload for multimodal link extraction.
 */
export async function prepareImageForExtraction(file: File): Promise<PreparedImageScan> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Please choose a PNG, JPEG, WebP, or GIF screenshot or photo.');
  }
  if (file.size <= 0) {
    throw new Error('The selected image file is empty.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('This image is larger than 20 MB. Try cropping or using a smaller photo.');
  }

  const fileName = file.name || `screenshot-${Date.now()}.png`;
  const rawDataUrl = await readFileAsDataUrl(file);
  const parsedRaw = parseDataUrlImage(rawDataUrl);

  // If it's a small standard raster image (< 850 KB), keep original pixels for maximum URL text OCR fidelity
  const allowedOriginalMimes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  if (
    parsedRaw &&
    allowedOriginalMimes.has(parsedRaw.mimeType) &&
    file.size <= 850 * 1024
  ) {
    try {
      const img = await loadImageElement(rawDataUrl);
      if (Math.max(img.naturalWidth, img.naturalHeight) <= 1800) {
        return {
          mimeType: parsedRaw.mimeType as PreparedImageScan['mimeType'],
          base64Data: parsedRaw.base64Data,
          previewDataUrl: rawDataUrl,
          fileName,
          width: img.naturalWidth,
          height: img.naturalHeight,
        };
      }
    } catch {
      // Fallback below
    }
  }

  try {
    const img = await loadImageElement(rawDataUrl);
    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Prefer PNG for sharp UI text if small enough, otherwise JPEG 0.88
    let encodedUrl = canvas.toDataURL('image/png');
    let parsed = parseDataUrlImage(encodedUrl);
    if (!parsed || parsed.base64Data.length * 0.75 > 1_800_000) {
      encodedUrl = canvas.toDataURL('image/jpeg', 0.88);
      parsed = parseDataUrlImage(encodedUrl);
    }

    if (!parsed || parsed.base64Data.length * 0.75 > MAX_ENCODED_IMAGE_BYTES) {
      encodedUrl = canvas.toDataURL('image/jpeg', 0.72);
      parsed = parseDataUrlImage(encodedUrl);
    }

    if (!parsed || parsed.base64Data.length * 0.75 > MAX_ENCODED_IMAGE_BYTES) {
      throw new Error('Image remains too large after compression. Try cropping to the relevant area.');
    }

    return {
      mimeType: parsed.mimeType as PreparedImageScan['mimeType'],
      base64Data: parsed.base64Data,
      previewDataUrl: encodedUrl,
      fileName,
      width,
      height,
    };
  } catch (err) {
    if (
      parsedRaw &&
      allowedOriginalMimes.has(parsedRaw.mimeType) &&
      parsedRaw.base64Data.length * 0.75 <= MAX_ENCODED_IMAGE_BYTES
    ) {
      return {
        mimeType: parsedRaw.mimeType as PreparedImageScan['mimeType'],
        base64Data: parsedRaw.base64Data,
        previewDataUrl: rawDataUrl,
        fileName,
      };
    }
    throw err instanceof Error
      ? err
      : new Error('Could not process this image. Please try another screenshot.');
  }
}
