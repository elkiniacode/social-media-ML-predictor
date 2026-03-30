'use client';

import { GradeBadge } from './grade-badge';
import type { Grade } from '@/types';

interface ConfidenceBarProps {
  grade: Grade;
  confidence_pct: number;
  predicted_views: number;
  ci_low: number;
  ci_high: number;
  videos_used: number;
  model_phase: 1 | 2;
}

const GRADE_COLOR: Record<Grade, string> = {
  A: 'bg-green-500',
  B: 'bg-yellow-500',
  C: 'bg-orange-500',
  D: 'bg-red-500',
};

function formatViews(rawN: number): string {
  const n = Math.round(rawN);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function ConfidenceBar({
  grade,
  confidence_pct,
  predicted_views,
  ci_low,
  ci_high,
  videos_used,
  model_phase,
}: ConfidenceBarProps) {
  return (
    <div className="space-y-4 rounded-xl border p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">Prediction</span>
        <GradeBadge grade={grade} />
      </div>

      <div className="text-center">
        <p className="text-4xl font-bold">{formatViews(predicted_views)}</p>
        <p className="text-sm text-muted-foreground mt-1">
          estimated views &nbsp;·&nbsp; CI: {formatViews(ci_low)} – {formatViews(ci_high)}
        </p>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Confidence</span>
          <span>{confidence_pct.toFixed(0)}%</span>
        </div>
        <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${GRADE_COLOR[grade]}`}
            style={{ width: `${Math.min(100, confidence_pct)}%` }}
          />
        </div>
      </div>

      <p className="text-xs text-muted-foreground text-center border-t pt-3">
        Model v{model_phase === 1 ? '1 (Ridge Regression)' : '2 (Gradient Boosting)'} &nbsp;·&nbsp;
        Trained on {videos_used} videos
        {videos_used < 30 && (
          <span className="ml-1 text-yellow-600 font-medium">
            — predictions improve as more data is added
          </span>
        )}
      </p>
    </div>
  );
}
