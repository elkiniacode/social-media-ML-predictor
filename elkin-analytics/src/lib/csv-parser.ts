import Papa from 'papaparse';
import { parse as dateParse, isValid, format } from 'date-fns';
import type { CsvDiffSummary, Video } from '@/types';

// TikTok changes column names between app versions and locales
const TIKTOK_COLUMN_MAP: Record<string, string> = {
  // English
  'Video views': 'views',
  'Total play time': 'total_watch_time',
  'Average watch time': 'avg_watch_s',
  'Likes': 'likes',
  'Comments': 'comments',
  'Shares': 'shares',
  'Saves': 'saves',
  'New followers': 'new_followers',
  'Video title': 'title',
  'Date posted': 'post_date',
  'Video duration': 'video_length_s',
  // Spanish
  'Visualizaciones de video': 'views',
  'Visualizaciones': 'views',
  'Tiempo total de reproducción': 'total_watch_time',
  'Tiempo promedio de visualización': 'avg_watch_s',
  'Tiempo promedio': 'avg_watch_s',
  'Me gusta': 'likes',
  'Comentarios': 'comments',
  'Compartidos': 'shares',
  'Guardados': 'saves',
  'Nuevos seguidores': 'new_followers',
  'Título del video': 'title',
  'Fecha de publicación': 'post_date',
  'Duración del video': 'video_length_s',
};

const REQUIRED_FIELDS = ['views', 'title', 'post_date'] as const;

const DATE_FORMATS = [
  'yyyy-MM-dd',
  'MM/dd/yyyy',
  'dd/MM/yyyy',
  'M/d/yyyy',
  'd/M/yyyy',
  'yyyy/MM/dd',
  'dd-MM-yyyy',
  'MM-dd-yyyy',
];

function normalizeDate(raw: string): string {
  // Strip time portion if present (e.g. "2023-10-25 14:30:00" → "2023-10-25")
  const trimmed = raw.trim().split(/[\sT]/)[0];

  for (const fmt of DATE_FORMATS) {
    const parsed = dateParse(trimmed, fmt, new Date());
    if (isValid(parsed)) {
      return format(parsed, 'yyyy-MM-dd');
    }
  }

  throw new Error(`Cannot parse date "${raw}". Expected formats: YYYY-MM-DD, MM/DD/YYYY, or DD/MM/YYYY`);
}

function mapColumns(row: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [rawCol, value] of Object.entries(row)) {
    const normalizedCol = TIKTOK_COLUMN_MAP[rawCol.trim()] ?? rawCol.trim().toLowerCase().replace(/\s+/g, '_');
    mapped[normalizedCol] = value;
  }
  return mapped;
}

function parseIntSafe(value: string): number {
  return parseInt(value.replace(/,/g, ''), 10) || 0;
}

export function parseTikTokCsv(csvText: string): { rows: Record<string, string>[]; errors: Array<{ row: number; message: string }> } {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const errors: Array<{ row: number; message: string }> = [];
  const rows: Record<string, string>[] = [];

  for (let i = 0; i < result.data.length; i++) {
    try {
      const mapped = mapColumns(result.data[i]);

      const missing = REQUIRED_FIELDS.filter((f) => !mapped[f] || mapped[f].trim() === '');
      if (missing.length > 0) {
        errors.push({ row: i + 2, message: `Missing required fields: ${missing.join(', ')}` });
        continue;
      }

      mapped.post_date = normalizeDate(mapped.post_date);

      if (mapped.views) mapped.views = String(parseIntSafe(mapped.views));
      if (mapped.likes) mapped.likes = String(parseIntSafe(mapped.likes));
      if (mapped.comments) mapped.comments = String(parseIntSafe(mapped.comments));
      if (mapped.saves) mapped.saves = String(parseIntSafe(mapped.saves));
      if (mapped.shares) mapped.shares = String(parseIntSafe(mapped.shares));
      if (mapped.new_followers) mapped.new_followers = String(parseIntSafe(mapped.new_followers));

      rows.push(mapped);
    } catch (err) {
      errors.push({ row: i + 2, message: err instanceof Error ? err.message : 'Parse error' });
    }
  }

  return { rows, errors };
}

export function computeDiff(
  parsedRows: Record<string, string>[],
  existingVideos: Pick<Video, 'video_code' | 'title' | 'platform' | 'post_date' | 'views'>[]
): CsvDiffSummary {
  const existingMap = new Map(
    existingVideos.map((v) => [`${v.title}|${v.platform}|${v.post_date}`, v])
  );

  const diff: CsvDiffSummary = { new: [], updated: [], errors: [] };

  for (const row of parsedRows) {
    const key = `${row.title}|tiktok|${row.post_date}`;
    const existing = existingMap.get(key);

    if (!existing) {
      diff.new.push({ video_code: '', title: row.title });
    } else {
      const changes: string[] = [];
      if (existing.views !== null && String(existing.views) !== row.views) {
        changes.push(`views: ${existing.views} → ${row.views}`);
      }
      if (changes.length > 0) {
        diff.updated.push({ video_code: existing.video_code, changes });
      }
    }
  }

  return diff;
}
