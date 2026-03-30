'use client';

import { Badge } from '@/components/ui/badge';
import type { Grade } from '@/types';

const GRADE_CONFIG: Record<Grade, { label: string; className: string }> = {
  A: { label: 'Grade A', className: 'bg-green-500 text-white hover:bg-green-600' },
  B: { label: 'Grade B', className: 'bg-yellow-500 text-white hover:bg-yellow-600' },
  C: { label: 'Grade C', className: 'bg-orange-500 text-white hover:bg-orange-600' },
  D: { label: 'Grade D', className: 'bg-red-500 text-white hover:bg-red-600' },
};

export function GradeBadge({ grade }: { grade: Grade }) {
  const { label, className } = GRADE_CONFIG[grade];
  return <Badge className={className}>{label}</Badge>;
}
