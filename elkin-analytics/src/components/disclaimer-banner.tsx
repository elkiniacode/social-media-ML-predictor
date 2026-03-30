import { AlertTriangle, Info } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { WARN_BELOW_VIDEOS } from '@/lib/constants';

interface DisclaimerBannerProps {
  video_count: number;
  model_version?: string;
}

export function DisclaimerBanner({ video_count, model_version }: DisclaimerBannerProps) {
  const isLowData = video_count < WARN_BELOW_VIDEOS;

  return (
    <Alert
      className={
        isLowData
          ? 'border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-950/20 dark:text-yellow-400'
          : 'border-muted'
      }
    >
      {isLowData ? (
        <AlertTriangle className="h-4 w-4 !text-yellow-600 dark:!text-yellow-500" />
      ) : (
        <Info className="h-4 w-4" />
      )}
      <AlertDescription className="text-xs">
        {isLowData ? (
          <>
            <strong>Low data warning:</strong> Model trained on{' '}
            <strong>{video_count} videos</strong>. Predictions improve as more data is added.
            Confidence intervals will be wide.{' '}
            {model_version && <span className="opacity-70">({model_version})</span>}
          </>
        ) : (
          <>
            Model trained on <strong>{video_count} videos</strong>.{' '}
            {model_version && <span className="text-muted-foreground">({model_version})</span>}
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
