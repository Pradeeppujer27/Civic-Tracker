import { TriageSuggestion } from '../types/civic';

export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function safeParseJson<T>(response: Response): Promise<T | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function uploadIssuePhoto(dataUrl: string): Promise<string> {
  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  });
  const payload = await safeParseJson<{ url?: string; error?: string }>(response);
  if (!response.ok || !payload?.url) {
    throw new Error(payload?.error || 'Failed to upload photo evidence.');
  }
  return payload.url;
}

export async function requestAiTriage(input: {
  title: string;
  description: string;
  address: string;
  imageDataUrl?: string;
}): Promise<TriageSuggestion> {
  const response = await fetch('/api/triage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const payload = await safeParseJson<Partial<TriageSuggestion> & { error?: string }>(response);
  if (!response.ok || !payload?.category || !payload?.severity) {
    throw new Error(payload?.error || 'Unable to run AI triage on this report.');
  }
  return payload as TriageSuggestion;
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<{ address: string; approximate: boolean }> {
  const response = await fetch(
    `/api/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
  );
  const payload = await safeParseJson<{
    address?: string;
    approximate?: boolean;
    quotaExceeded?: boolean;
    error?: string;
  }>(response);
  if (response.status === 429 || payload?.quotaExceeded) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  if (!response.ok || !payload?.address) {
    throw new Error(payload?.error || 'Unable to resolve address for location.');
  }
  return {
    address: payload.address,
    approximate: Boolean(payload.approximate),
  };
}
