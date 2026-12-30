import { toPng } from 'html-to-image';
import type { PreviousRankingData } from '../types';

export interface ExportRow {
  position: number;
  label: string;
  fileName: string;
}

function triggerDownload(url: string, filename: string, revokeAfter = false) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (revokeAfter) {
    URL.revokeObjectURL(url);
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportResultsAsCsv(rows: ExportRow[], baseName: string) {
  const header = ['Position', 'Name', 'File Name'].map(escapeCsvCell).join(',');
  const lines = rows.map((row) =>
    [row.position, row.label, row.fileName].map(escapeCsvCell).join(','),
  );

  // Prefix UTF-8 BOM so Excel displays accents/CJK characters cleanly
  const csvContent = `\uFEFF${[header, ...lines].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${baseName}.csv`, true);
}

export function exportResultsAsJson(
  rows: ExportRow[],
  baseName: string,
  totalItems: number,
  title: string,
) {
  const payload = {
    project: title,
    exportedAt: new Date().toISOString(),
    totalItems,
    exportedCount: rows.length,
    results: rows,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${baseName}.json`, true);
}

export async function exportResultsAsPng(
  element: HTMLElement,
  baseName: string,
  backgroundColor = '#050514',
): Promise<void> {
  // Never enable cacheBust here because appending ?query breaks blob: image URLs
  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor,
    cacheBust: false,
  });

  triggerDownload(dataUrl, `${baseName}.png`);
}

export function formatResultsAsText(
  rows: ExportRow[],
  title: string,
  format: 'plain' | 'markdown',
): string {
  if (format === 'markdown') {
    const lines = rows.map((row) => `${row.position}. **${row.label}**`);
    return `### ${title}\n${lines.join('\n')}`;
  }
  const lines = rows.map((row) => `#${row.position} ${row.label}`);
  return `${title}\n${lines.join('\n')}`;
}

export async function copyResultsAsText(
  rows: ExportRow[],
  title: string,
  format: 'plain' | 'markdown',
): Promise<void> {
  const text = formatResultsAsText(rows, title, format);
  await navigator.clipboard.writeText(text);
}

export function parsePreviousResultsJson(rawText: string, sourceName: string): PreviousRankingData {
  const parsed: unknown = JSON.parse(rawText);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid JSON structure.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.results)) {
    throw new Error('JSON file is missing a "results" array.');
  }

  const byFileName = new Map<string, number>();
  const byLabel = new Map<string, number>();

  for (const entry of obj.results) {
    if (typeof entry !== 'object' || entry === null) continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.position !== 'number') continue;

    if (typeof row.fileName === 'string' && row.fileName.trim()) {
      byFileName.set(row.fileName.trim().toLowerCase(), row.position);
    }
    if (typeof row.label === 'string' && row.label.trim()) {
      byLabel.set(row.label.trim().toLowerCase(), row.position);
    }
  }

  if (byFileName.size === 0 && byLabel.size === 0) {
    throw new Error('No ranked entries found in this JSON file.');
  }

  return { sourceName, byFileName, byLabel };
}
