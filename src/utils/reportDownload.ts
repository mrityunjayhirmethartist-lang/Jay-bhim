import { apiUrl, formatNetworkError, parseJsonSafe } from './api';

export type SpreadsheetFormat = 'xlsx' | 'csv';

export function buildReportAuthHeaders(token: string | null | undefined): Record<string, string> {
  if (token && token !== 'cookie-session') {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

export function extractFilenameFromDisposition(
  contentDisposition: string | null,
  fallbackFilename: string
): string {
  if (contentDisposition) {
    const utfMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utfMatch?.[1]) {
      try {
        return decodeURIComponent(utfMatch[1].trim());
      } catch {
        // Ignore decode failure and try plain filename
      }
    }
    const stdMatch = contentDisposition.match(/filename="?([^";\n]+)"?/i);
    if (stdMatch?.[1]) {
      return stdMatch[1].trim();
    }
  }
  return fallbackFilename;
}

export async function downloadSpreadsheetReport(params: {
  path: string;
  token: string | null | undefined;
  fallbackFilename: string;
}): Promise<{ filename: string }> {
  const res = await fetch(apiUrl(params.path), {
    credentials: 'include',
    headers: buildReportAuthHeaders(params.token)
  });

  if (!res.ok) {
    let errorMessage = `Spreadsheet export failed (HTTP ${res.status}).`;
    try {
      const errData = await parseJsonSafe(res);
      if (errData?.error) errorMessage = errData.error;
    } catch {
      // Keep status-based fallback
    }
    throw new Error(errorMessage);
  }

  const blob = await res.blob();
  const filename = extractFilenameFromDisposition(
    res.headers.get('Content-Disposition'),
    params.fallbackFilename
  );

  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);

  return { filename };
}

export { formatNetworkError };
