'use client';

import { UnavailableState } from './PortfolioStates';

export default function PortfolioError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <UnavailableState onRetry={reset} />;
}
